/**
 * Pure helpers for launch console (executor) logs: formatting, paging, tail / head / grep
 * selection with context. No I/O, so they are unit-testable.
 */
import type { ExecutorLogLine } from "../api/reporting-client.js";

export function formatLogLine(line: ExecutorLogLine): string {
  return `${line.instant} ${line.message.replace(/\r?\n$/, "")}`;
}

export interface LogSelection {
  /** Line numbers are 1-based positions in the full (time-filtered) log. */
  lines: Array<{ n: number; text: string; match?: boolean }>;
  mode: "tail" | "head" | "range" | "grep";
  totalLines: number;
  /** Matches found by grep (before the maxMatches cap). */
  totalMatches?: number;
  truncated: boolean;
}

export interface SelectOptions {
  tail?: number;
  head?: number;
  offset?: number;
  limit?: number;
  grep?: string;
  ignoreCase?: boolean;
  invert?: boolean;
  context?: number;
  maxMatches?: number;
}

export class InvalidLogRegexError extends Error {}

export function compileGrep(pattern: string, ignoreCase = true): RegExp {
  if (pattern.length > 500) throw new InvalidLogRegexError("grep pattern is too long (max 500 chars)");
  try {
    return new RegExp(pattern, ignoreCase ? "i" : "");
  } catch (error) {
    throw new InvalidLogRegexError(`Invalid grep regex: ${(error as Error).message}`);
  }
}

/** Keep lines whose instant is within [since, until] (ISO strings compared lexicographically as dates). */
export function filterByTime(lines: ExecutorLogLine[], since?: string, until?: string): ExecutorLogLine[] {
  const s = since ? Date.parse(since) : undefined;
  const u = until ? Date.parse(until) : undefined;
  if (s !== undefined && Number.isNaN(s)) throw new Error(`Invalid 'since' timestamp: ${since}`);
  if (u !== undefined && Number.isNaN(u)) throw new Error(`Invalid 'until' timestamp: ${until}`);
  if (s === undefined && u === undefined) return lines;
  return lines.filter((l) => {
    const t = Date.parse(l.instant);
    if (Number.isNaN(t)) return true;
    return (s === undefined || t >= s) && (u === undefined || t <= u);
  });
}

export function selectLines(all: ExecutorLogLine[], opts: SelectOptions): LogSelection {
  const total = all.length;
  const fmt = (i: number) => ({ n: i + 1, text: formatLogLine(all[i]) });

  if (opts.grep) {
    const re = compileGrep(opts.grep, opts.ignoreCase ?? true);
    const ctx = Math.max(0, Math.min(opts.context ?? 0, 20));
    const maxMatches = Math.max(1, opts.maxMatches ?? 200);
    const matchIdx: number[] = [];
    for (let i = 0; i < total; i++) {
      const hit = re.test(all[i].message) !== (opts.invert === true);
      if (hit) matchIdx.push(i);
    }
    // Keep the LAST matches when over the cap: failures are usually at the end.
    const kept = matchIdx.length > maxMatches ? matchIdx.slice(matchIdx.length - maxMatches) : matchIdx;
    const matchSet = new Set(kept);
    const show = new Set<number>();
    for (const i of kept) {
      for (let j = Math.max(0, i - ctx); j <= Math.min(total - 1, i + ctx); j++) show.add(j);
    }
    const lines = [...show].sort((a, b) => a - b).map((i) => ({ ...fmt(i), match: matchSet.has(i) }));
    return { lines, mode: "grep", totalLines: total, totalMatches: matchIdx.length, truncated: matchIdx.length > kept.length };
  }

  if (opts.offset !== undefined) {
    const start = Math.min(Math.max(0, Math.floor(opts.offset)), total);
    const limit = Math.max(1, opts.limit ?? 500);
    const end = Math.min(total, start + limit);
    const lines = [];
    for (let i = start; i < end; i++) lines.push(fmt(i));
    return { lines, mode: "range", totalLines: total, truncated: end < total };
  }

  if (opts.head !== undefined) {
    const n = Math.min(Math.max(1, opts.head), total);
    const lines = [];
    for (let i = 0; i < n; i++) lines.push(fmt(i));
    return { lines, mode: "head", totalLines: total, truncated: n < total };
  }

  const n = Math.min(Math.max(1, opts.tail ?? 200), total);
  const lines = [];
  for (let i = total - n; i < total; i++) lines.push(fmt(i));
  return { lines, mode: "tail", totalLines: total, truncated: n < total };
}

/** Render selected lines as text, never exceeding maxBytes (keeps whole lines; the tail end wins for tail mode). */
export function renderLines(
  sel: LogSelection,
  maxBytes: number,
): { text: string; returnedLines: number; clippedByBytes: boolean } {
  const rendered = sel.lines.map((l) => `${String(l.n).padStart(6)}${l.match ? ">" : "|"} ${l.text}`);
  let bytes = 0;
  const out: string[] = [];
  const iter = sel.mode === "tail" ? [...rendered].reverse() : rendered;
  for (const r of iter) {
    const b = Buffer.byteLength(r, "utf8") + 1;
    if (bytes + b > maxBytes && out.length > 0) break;
    bytes += b;
    out.push(r);
  }
  if (sel.mode === "tail") out.reverse();
  return { text: out.join("\n"), returnedLines: out.length, clippedByBytes: out.length < rendered.length };
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface ParsedLaunchUrl {
  projectKey: string;
  launchId: number;
  /** Attempt uuid decoded from the `attemptId` query parameter (base64 of the uuid), when present. */
  attemptUuid?: string;
}

/**
 * Parse a Zebrunner launch URL such as
 * https://<workspace>.zebrunner.com/projects/DEMO/automation-launches/12345?launchView=bG9ncw%3D%3D&attemptId=<base64 uuid>
 * Only the path and query are used; the host is never contacted.
 */
export function parseLaunchUrl(raw: string): ParsedLaunchUrl {
  let u: URL;
  try {
    u = new URL(raw.trim());
  } catch {
    throw new Error("url is not a valid URL");
  }
  const m = /\/projects\/([^/]+)\/automation-launches\/(\d+)/.exec(u.pathname);
  if (!m) {
    throw new Error("url must look like https://<workspace>.zebrunner.com/projects/<KEY>/automation-launches/<launchId>");
  }
  const result: ParsedLaunchUrl = { projectKey: decodeURIComponent(m[1]), launchId: Number(m[2]) };
  const attempt = u.searchParams.get("attemptId");
  if (attempt) {
    const candidates = [attempt];
    try {
      candidates.push(Buffer.from(attempt, "base64").toString("utf8"));
    } catch {
      /* ignore */
    }
    const found = candidates.find((c) => UUID_RE.test(c));
    if (found) result.attemptUuid = found.toLowerCase();
  }
  return result;
}
