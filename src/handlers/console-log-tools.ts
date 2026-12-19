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
import { ZebrunnerReportingAuthError, ZebrunnerReportingNotFoundError } from "../types/reporting.js";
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
const PAGE_RETRIES = 3;
const RETRY_BASE_DELAY_MS = 1000;
/** Progress kept after a failed download so the retry resumes instead of starting over. */
const PARTIAL_TTL_MS = 5 * 60 * 1000;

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

interface PartialDownload {
  lines: ExecutorLogLine[];
  nextToken?: string;
  pages: number;
  at: number;
}

export class ConsoleLogToolHandlers {
  private cache = new Map<string, CachedLog>();
  private partial = new Map<string, PartialDownload>();
  /** Base delay for page retries (exponential); tests set 0. */
  retryBaseDelayMs = RETRY_BASE_DELAY_MS;

  constructor(private reportingClient: ZebrunnerReportingClient) {}

  private async resolveProjectId(input: { projectKey?: string; projectId?: number }): Promise<number> {
    if (input.projectId) return input.projectId;
    if (!input.projectKey) throw new Error("Either projectKey or projectId must be provided");
    return this.reportingClient.getProjectId(input.projectKey);
  }

  /** Fetch one page, retrying transient failures (not auth / not-found) with exponential backoff. */
  private async fetchPageWithRetry(launchUuid: string, attemptUuid: string, pageToken?: string) {
    let lastError: unknown;
    for (let attempt = 0; attempt < PAGE_RETRIES; attempt++) {
      try {
        return await this.reportingClient.getExecutorLogsPage(launchUuid, attemptUuid, {
          maxPageSize: PAGE_SIZE,
          pageToken,
        });
      } catch (error) {
        if (error instanceof ZebrunnerReportingAuthError || error instanceof ZebrunnerReportingNotFoundError) throw error;
        lastError = error;
        if (attempt < PAGE_RETRIES - 1 && this.retryBaseDelayMs > 0) {
          await new Promise((r) => setTimeout(r, this.retryBaseDelayMs * 2 ** attempt));
        }
      }
    }
    throw lastError;
  }

  /**
   * Page through the whole log stream (sequential: each page token depends on the previous page).
   * Transient page failures are retried; if a page still fails, progress is kept for `partialKey`
   * so the next call resumes from the failed page instead of re-downloading everything.
   */
  async fetchAll(
    launchUuid: string,
    attemptUuid: string,
    maxPages: number,
    partialKey?: string,
  ): Promise<{ lines: ExecutorLogLine[]; complete: boolean; pages: number; resumed?: boolean }> {
    const prior = partialKey ? this.partial.get(partialKey) : undefined;
    const resumable = prior && Date.now() - prior.at < PARTIAL_TTL_MS ? prior : undefined;
    const lines: ExecutorLogLine[] = resumable ? resumable.lines : [];
    const seenTokens = new Set<string>();
    let token: string | undefined = resumable?.nextToken;
    let pages = resumable?.pages ?? 0;
    const startPages = pages;
    while (pages - startPages < maxPages) {
      let page;
      try {
        page = await this.fetchPageWithRetry(launchUuid, attemptUuid, token);
      } catch (error) {
        if (partialKey && lines.length > 0) {
          this.partial.set(partialKey, { lines, nextToken: token, pages, at: Date.now() });
          throw new Error(
            `${error instanceof Error ? error.message : String(error)} (downloaded ${lines.length} lines in ${pages} pages before failing; calling the tool again resumes from there)`,
          );
        }
        throw error;
      }
      pages++;
      for (const item of page.items) lines.push(item);
      token = page.nextPageToken;
      if (!token || page.items.length === 0) {
        if (partialKey) this.partial.delete(partialKey);
        return { lines, complete: true, pages, resumed: !!resumable };
      }
      if (seenTokens.has(token)) return { lines, complete: false, pages, resumed: !!resumable }; // cursor loop guard
      seenTokens.add(token);
    }
    if (partialKey) this.partial.delete(partialKey);
    return { lines, complete: false, pages, resumed: !!resumable };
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
    const { lines, complete, pages } = await this.fetchAll(launchUuid, attemptUuid, opts.maxPages, key);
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
      if (input.full) {
        const ignored = (["tail", "head", "offset", "grep"] as const).filter((k) => input[k] !== undefined);
        if (ignored.length > 0) {
          meta.note = `full=true returns the entire log, so ${ignored.join(", ")} ${ignored.length > 1 ? "were" : "was"} ignored. Drop full to apply ${ignored.length > 1 ? "them" : "it"}.`;
        }
      }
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
