/**
 * Read-only MCP handler for launch console (executor) logs.
 *
 *   adv_get_launch_console_logs -> getLaunchConsoleLogs
 *
 * Data source: Reporting platform `executor-logs` API
 *   GET /api/executor-logs/v1/launches/uuid:{launchUuid}/attempts
 *   GET /api/executor-logs/v1/launches/uuid:{launchUuid}/attempts/uuid:{attemptUuid}/logs?maxPageSize&pageToken
 * The launch uuid is the launch `ciRunId`. Logs come oldest first in pages of up to 1000 lines
 * and can reach hundreds of thousands of lines, so the handler pages through the whole stream,
 * keeps it in a small in-memory cache, and returns a selection (tail / head / range / grep) or
 * saves the complete log to an allow-listed local file.
 */
import type { ExecutorLogLine, ZebrunnerReportingClient } from "../api/reporting-client.js";
import { formatBytes } from "../utils/artifacts.js";
import { ArtifactPathError } from "../utils/artifacts.js";
import { DISK_WRITES_DISABLED_MESSAGE, diskWritesAllowed } from "../utils/secure-temp.js";
import { saveToArtifactLocation } from "./artifact-tools.js";
import {
  InvalidLogRegexError,
  parseLaunchUrl,
  filterByTime,
  formatLogLine,
  renderLines,
  selectLines,
} from "../utils/console-logs.js";

type ToolResult = { content: Array<{ type: "text"; text: string }> };
const textResult = (text: string): ToolResult => ({ content: [{ type: "text" as const, text }] });

const PAGE_SIZE = 1000;
/** Hard ceiling on pages walked per request (1000 lines each) = 2M lines. */
const MAX_PAGES_HARD = 2000;
const DEFAULT_MAX_PAGES = 1000;
const DEFAULT_INLINE_BYTES = 200 * 1024;
const MAX_INLINE_BYTES = 2 * 1024 * 1024;
/** Inline ceiling when full=true (whole log in the reply). Larger logs: use saveToFile. */
const FULL_INLINE_BYTES = 8 * 1024 * 1024;
const CACHE_TTL_MS = 10 * 60 * 1000;
const CACHE_MAX_ENTRIES = 3;

export interface ConsoleLogsInput {
  projectKey?: string;
  projectId?: number;
  launchId?: number;
  /** Zebrunner launch URL; supplies projectKey, launchId and (attemptId) the attempt. */
  url?: string;
  /** Return the entire log inline (up to 8 MiB). */
  full?: boolean;
  /** 1-based attempt number (1 = first run) or "latest" (default). */
  attempt?: number | "latest";
  attemptUuid?: string;
  tail?: number;
  head?: number;
  offset?: number;
  limit?: number;
  grep?: string;
  ignoreCase?: boolean;
  invert?: boolean;
  context?: number;
  maxMatches?: number;
  since?: string;
  until?: string;
  maxBytes?: number;
  saveToFile?: boolean;
  outputPath?: string;
  /** Skip the in-memory cache and re-download. */
  refresh?: boolean;
  maxPages?: number;
}

interface CachedLog {
  lines: ExecutorLogLine[];
  fetchedAt: number;
  complete: boolean;
}

export class ConsoleLogToolHandlers {
  private cache = new Map<string, CachedLog>();

  constructor(private reportingClient: ZebrunnerReportingClient) {}

  private async resolveProjectId(input: { projectKey?: string; projectId?: number }): Promise<number> {
    if (input.projectId) return input.projectId;
    if (!input.projectKey) throw new Error("Either projectKey or projectId must be provided");
    return this.reportingClient.getProjectId(input.projectKey);
  }

  /** Page through the whole log stream (sequential: each page token depends on the previous page). */
  async fetchAll(
    launchUuid: string,
    attemptUuid: string,
    maxPages: number,
  ): Promise<{ lines: ExecutorLogLine[]; complete: boolean; pages: number }> {
    const lines: ExecutorLogLine[] = [];
    const seenTokens = new Set<string>();
    let token: string | undefined;
    let pages = 0;
    while (pages < maxPages) {
      const page = await this.reportingClient.getExecutorLogsPage(launchUuid, attemptUuid, {
        maxPageSize: PAGE_SIZE,
        pageToken: token,
      });
      pages++;
      for (const item of page.items) lines.push(item);
      token = page.nextPageToken;
      if (!token || page.items.length === 0) return { lines, complete: true, pages };
      if (seenTokens.has(token)) return { lines, complete: false, pages }; // cursor loop guard
      seenTokens.add(token);
    }
    return { lines, complete: false, pages };
  }

  private async getLog(
    launchUuid: string,
    attemptUuid: string,
    opts: { refresh?: boolean; maxPages: number },
  ): Promise<{ log: CachedLog; fromCache: boolean; pages?: number }> {
    const key = `${launchUuid}/${attemptUuid}`;
    const hit = this.cache.get(key);
    if (hit && !opts.refresh && Date.now() - hit.fetchedAt < CACHE_TTL_MS) {
      return { log: hit, fromCache: true };
    }
    const { lines, complete, pages } = await this.fetchAll(launchUuid, attemptUuid, opts.maxPages);
    const log: CachedLog = { lines, complete, fetchedAt: Date.now() };
    this.cache.delete(key);
    this.cache.set(key, log);
    while (this.cache.size > CACHE_MAX_ENTRIES) {
      const oldest = this.cache.keys().next().value;
      if (oldest === undefined) break;
      this.cache.delete(oldest);
    }
    return { log, fromCache: false, pages };
  }

  async getLaunchConsoleLogs(rawInput: ConsoleLogsInput): Promise<ToolResult> {
    try {
      const input: ConsoleLogsInput & { launchId: number } = { ...rawInput } as ConsoleLogsInput & { launchId: number };
      if (rawInput.url) {
        const parsed = parseLaunchUrl(rawInput.url);
        input.projectKey = input.projectKey ?? (input.projectId ? undefined : parsed.projectKey);
        input.launchId = input.launchId ?? parsed.launchId;
        if (!input.attemptUuid && typeof input.attempt !== "number" && parsed.attemptUuid) {
          input.attemptUuid = parsed.attemptUuid;
        }
      }
      if (!input.launchId) throw new Error("Provide launchId (or a Zebrunner launch url).");
      const projectId = await this.resolveProjectId(input);
      const launch = await this.reportingClient.getLaunch(input.launchId, projectId);
      const launchUuid = launch.ciRunId;
      if (!launchUuid) {
        throw new Error(
          `Launch ${input.launchId} has no ciRunId, so its console logs cannot be addressed (console logs exist only for launches started by a CI runner).`,
        );
      }

      const attempts = await this.reportingClient.getExecutorLogAttempts(launchUuid);
      if (attempts.length === 0) {
        return textResult(
          JSON.stringify({ status: "no_logs", launchId: input.launchId, message: "No console-log attempts are recorded for this launch." }, null, 2),
        );
      }

      let chosen = attempts[attempts.length - 1];
      let attemptNumber = attempts.length;
      if (input.attemptUuid) {
        const idx = attempts.findIndex((a) => a.attemptUuid.toLowerCase() === input.attemptUuid!.toLowerCase());
        if (idx < 0) throw new Error(`attemptUuid not found. Available: ${attempts.map((a, i) => `#${i + 1} ${a.attemptUuid}`).join(", ")}`);
        chosen = attempts[idx];
        attemptNumber = idx + 1;
      } else if (typeof input.attempt === "number") {
        if (input.attempt < 1 || input.attempt > attempts.length) {
          throw new Error(`attempt must be between 1 and ${attempts.length}`);
        }
        chosen = attempts[input.attempt - 1];
        attemptNumber = input.attempt;
      }
      if (chosen.storageRemoved) {
        return textResult(
          JSON.stringify({ status: "removed", launchId: input.launchId, attempt: attemptNumber, message: "Log storage for this attempt was removed by retention policy." }, null, 2),
        );
      }

      const maxPages = Math.min(Math.max(1, input.maxPages ?? DEFAULT_MAX_PAGES), MAX_PAGES_HARD);
      const { log, fromCache, pages } = await this.getLog(launchUuid, chosen.attemptUuid, {
        refresh: input.refresh,
        maxPages,
      });
      const all = filterByTime(log.lines, input.since, input.until);

      const meta: Record<string, unknown> = {
        status: "ok",
        launchId: input.launchId,
        attempt: attemptNumber,
        attemptsTotal: attempts.length,
        attemptUuid: chosen.attemptUuid,
        totalLines: log.lines.length,
        ...(all.length !== log.lines.length ? { linesAfterTimeFilter: all.length } : {}),
        firstInstant: log.lines[0]?.instant,
        lastInstant: log.lines[log.lines.length - 1]?.instant,
        source: fromCache ? "cache" : `downloaded (${pages} pages)`,
      };
      if (!log.complete) {
        meta.warning = `Log download stopped at ${log.lines.length} lines (maxPages=${maxPages}); raise maxPages (max ${MAX_PAGES_HARD}) to fetch the rest.`;
      }

      if (input.saveToFile || input.outputPath) {
        if (!diskWritesAllowed()) {
          return textResult(JSON.stringify({ ...meta, status: "refused", reason: "disk_writes_disabled", message: DISK_WRITES_DISABLED_MESSAGE }, null, 2));
        }
        const body = Buffer.from(all.map(formatLogLine).join("\n") + "\n", "utf8");
        const notes: string[] = [];
        try {
          const fileName = `console-log-launch-${input.launchId}-attempt-${attemptNumber}.log`;
          const path = saveToArtifactLocation(body, input.outputPath, fileName, notes);
          meta.savedTo = path;
          meta.savedBytes = body.length;
          meta.savedSize = formatBytes(body.length);
          if (notes.length) meta.notes = notes;
          meta.hint = "Process the file locally (grep/awk/less). Format: '<ISO instant> <message>' per line.";
        } catch (error) {
          if (error instanceof ArtifactPathError) {
            return textResult(JSON.stringify({ ...meta, status: "refused", reason: "path_not_allowed", message: error.message }, null, 2));
          }
          throw error;
        }
        const hasSelector = input.grep || input.tail !== undefined || input.head !== undefined || input.offset !== undefined;
        if (!hasSelector) return textResult(JSON.stringify(meta, null, 2));
      }

      const inlineCap = input.full ? FULL_INLINE_BYTES : MAX_INLINE_BYTES;
      const inlineBytes = Math.min(Math.max(1024, input.maxBytes ?? (input.full ? FULL_INLINE_BYTES : DEFAULT_INLINE_BYTES)), inlineCap);
      const sel = selectLines(all, {
        tail: input.full ? undefined : input.tail,
        head: input.full ? Math.max(1, all.length) : input.head,
        offset: input.full ? undefined : input.offset,
        limit: input.limit,
        grep: input.full ? undefined : input.grep,
        ignoreCase: input.ignoreCase,
        invert: input.invert,
        context: input.context,
        maxMatches: input.maxMatches,
      });
      const rendered = renderLines(sel, inlineBytes);
      meta.mode = input.full ? "full" : sel.mode;
      meta.returnedLines = rendered.returnedLines;
      if (sel.totalMatches !== undefined) meta.totalMatches = sel.totalMatches;
      if (sel.truncated || rendered.clippedByBytes) {
        meta.truncated = true;
        meta.hint =
          meta.hint ??
          (sel.mode === "tail"
            ? "Showing the end of the log. Use offset/limit to page forward, grep to filter, or saveToFile=true to get everything."
            : "More lines available: page with offset/limit, narrow with grep/since/until, or use saveToFile=true for the complete log.");
      }
      if (rendered.clippedByBytes) {
        meta.clippedByBytes = `maxBytes=${inlineBytes}`;
        if (input.full) meta.hint = "The log is larger than the inline limit (8 MiB). Use saveToFile=true for the complete log, or page with offset/limit.";
      }

      return textResult(`${JSON.stringify(meta, null, 2)}\n\n${rendered.text}`);
    } catch (error) {
      if (error instanceof InvalidLogRegexError) return textResult(`Error: ${error.message}`);
      return textResult(`Error getting launch console logs: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
}
