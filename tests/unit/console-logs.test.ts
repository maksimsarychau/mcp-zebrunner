import { describe, it } from "node:test";
import { strict as assert } from "node:assert";
import type { ExecutorLogLine } from "../../src/api/reporting-client.js";
import { ConsoleLogToolHandlers } from "../../src/handlers/console-log-tools.js";
import { ZebrunnerReportingAuthError } from "../../src/types/reporting.js";
import { InvalidLogRegexError, assertRegexSafe, filterByTime, parseLaunchUrl, renderLines, selectLines } from "../../src/utils/console-logs.js";

const mk = (n: number): ExecutorLogLine[] =>
  Array.from({ length: n }, (_, i) => ({
    instant: new Date(Date.UTC(2026, 11, 16, 0, 0, i)).toISOString(),
    message: i % 10 === 0 ? `ERROR boom ${i}` : `line ${i}`,
  }));

describe("selectLines", () => {
  const all = mk(100);
  it("tail returns the last N with 1-based numbers", () => {
    const s = selectLines(all, { tail: 3 });
    assert.deepEqual(s.lines.map((l) => l.n), [98, 99, 100]);
    assert.equal(s.truncated, true);
    assert.equal(s.mode, "tail");
  });
  it("defaults to tail 200 (everything when shorter)", () => {
    const s = selectLines(all, {});
    assert.equal(s.lines.length, 100);
    assert.equal(s.truncated, false);
  });
  it("head and offset/limit page forward", () => {
    assert.deepEqual(selectLines(all, { head: 2 }).lines.map((l) => l.n), [1, 2]);
    const r = selectLines(all, { offset: 10, limit: 5 });
    assert.deepEqual(r.lines.map((l) => l.n), [11, 12, 13, 14, 15]);
    assert.equal(r.truncated, true);
    assert.equal(selectLines(all, { offset: 98, limit: 50 }).truncated, false);
  });
  it("grep supports context, invert and keeps the LAST matches over the cap", () => {
    const g = selectLines(all, { grep: "error", context: 1, maxMatches: 2 });
    assert.equal(g.totalMatches, 10);
    assert.equal(g.truncated, true);
    assert.deepEqual(g.lines.filter((l) => l.match).map((l) => l.n), [81, 91]);
    assert.equal(g.lines.length, 6);
    const inv = selectLines(all, { grep: "ERROR", invert: true, maxMatches: 1000 });
    assert.equal(inv.totalMatches, 90);
  });
  it("rejects invalid or oversized regex", () => {
    assert.throws(() => selectLines(all, { grep: "(" }), InvalidLogRegexError);
    assert.throws(() => selectLines(all, { grep: "a".repeat(501) }), InvalidLogRegexError);
  });
});

describe("filterByTime / renderLines", () => {
  it("filters by instant", () => {
    const out = filterByTime(mk(100), "2026-12-16T00:00:10Z", "2026-12-16T00:00:19Z");
    assert.equal(out.length, 10);
    assert.throws(() => filterByTime(mk(2), "nope"));
  });
  it("clips by bytes keeping the end for tail", () => {
    const sel = selectLines(mk(100), { tail: 100 });
    const r = renderLines(sel, 400);
    assert.equal(r.clippedByBytes, true);
    assert.ok(r.text.includes("line 99"));
    assert.ok(!r.text.includes("ERROR boom 0\n"));
  });
});

describe("ConsoleLogToolHandlers", () => {
  function fakeClient(total: number, opts: { ciRunId?: string; loop?: boolean } = {}) {
    const lines = mk(total);
    const calls = { pages: 0 };
    const client: any = {
      getProjectId: async () => 7,
      getLaunch: async () => ({ id: 1, ciRunId: "ciRunId" in opts ? opts.ciRunId : "launch-uuid" }),
      getExecutorLogAttempts: async () => [
        { launchUuid: "launch-uuid", attemptUuid: "att-1", storageRemoved: false },
        { launchUuid: "launch-uuid", attemptUuid: "att-2", storageRemoved: false },
      ],
      getExecutorLogsPage: async (_l: string, a: string, o: { pageToken?: string }) => {
        calls.pages++;
        if (opts.loop) return { items: lines.slice(0, 1), nextPageToken: "same" };
        const start = o.pageToken ? Number(o.pageToken) : 0;
        const end = Math.min(start + 1000, lines.length);
        return { items: lines.slice(start, end), nextPageToken: end < lines.length ? String(end) : undefined, _a: a };
      },
    };
    return { client, calls };
  }
  const parse = (r: { content: Array<{ text: string }> }) => {
    const t = r.content[0].text;
    const i = t.indexOf("\n\n");
    return { meta: JSON.parse(i < 0 ? t : t.slice(0, i)), body: i < 0 ? "" : t.slice(i + 2) };
  };

  it("pages through everything, caches, and defaults to the latest attempt", async () => {
    const { client, calls } = fakeClient(2500);
    const h = new ConsoleLogToolHandlers(client);
    const a = parse(await h.getLaunchConsoleLogs({ projectKey: "P", launchId: 1, tail: 2 }));
    assert.equal(a.meta.totalLines, 2500);
    assert.equal(a.meta.attempt, 2);
    assert.equal(calls.pages, 3);
    assert.ok(a.body.includes("2500|"));
    const b = parse(await h.getLaunchConsoleLogs({ projectKey: "P", launchId: 1, grep: "boom 2490" }));
    assert.equal(b.meta.source, "cache");
    assert.equal(calls.pages, 3);
    assert.equal(b.meta.totalMatches, 1);
  });
  it("selects attempt by number and rejects bad ones", async () => {
    const { client } = fakeClient(10);
    const h = new ConsoleLogToolHandlers(client);
    assert.equal(parse(await h.getLaunchConsoleLogs({ projectId: 7, launchId: 1, attempt: 1 })).meta.attemptUuid, "att-1");
    const bad = await h.getLaunchConsoleLogs({ projectId: 7, launchId: 1, attempt: 5 });
    assert.match(bad.content[0].text, /attempt must be between 1 and 2/);
  });
  it("stops on a repeating cursor and honors maxPages", async () => {
    const loop = new ConsoleLogToolHandlers(fakeClient(5, { loop: true }).client);
    const r = parse(await loop.getLaunchConsoleLogs({ projectId: 7, launchId: 1 }));
    assert.match(r.meta.warning, /stopped/);
    const capped = new ConsoleLogToolHandlers(fakeClient(5000).client);
    const c = parse(await capped.getLaunchConsoleLogs({ projectId: 7, launchId: 1, maxPages: 2 }));
    assert.equal(c.meta.totalLines, 2000);
    assert.ok(c.meta.warning);
  });
  it("explains launches without ciRunId", async () => {
    const h = new ConsoleLogToolHandlers(fakeClient(1, { ciRunId: undefined }).client);
    const r = await h.getLaunchConsoleLogs({ projectId: 7, launchId: 1 });
    assert.match(r.content[0].text, /no ciRunId/);
  });
});

describe("parseLaunchUrl", () => {
  const att = Buffer.from("aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee").toString("base64");
  it("extracts project, launch and the base64 attempt uuid", () => {
    const u = `https://ws.zebrunner.com/projects/DEMO/automation-launches/12345?launchView=bG9ncw%3D%3D&attemptId=${encodeURIComponent(att)}`;
    assert.deepEqual(parseLaunchUrl(u), { projectKey: "DEMO", launchId: 12345, attemptUuid: "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee" });
  });
  it("works without query and accepts a plain uuid attemptId", () => {
    assert.deepEqual(parseLaunchUrl("https://ws.zebrunner.com/projects/DEMO/automation-launches/7"), { projectKey: "DEMO", launchId: 7 });
    const r = parseLaunchUrl("https://ws.zebrunner.com/projects/DEMO/automation-launches/7?attemptId=aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee");
    assert.equal(r.attemptUuid, "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee");
  });
  it("rejects non-launch URLs", () => {
    assert.throws(() => parseLaunchUrl("https://ws.zebrunner.com/projects/DEMO/test-cases"));
    assert.throws(() => parseLaunchUrl("not a url"));
  });
});

describe("ConsoleLogToolHandlers url + full", () => {
  const lines = Array.from({ length: 1500 }, (_, i) => ({ instant: "2026-12-16T00:00:00Z", message: `m${i}` }));
  const client: any = {
    getProjectId: async (k: string) => (k === "DEMO" ? 7 : 0),
    getLaunch: async (id: number) => ({ id, ciRunId: "lu" }),
    getExecutorLogAttempts: async () => [
      { launchUuid: "lu", attemptUuid: "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee", storageRemoved: false },
      { launchUuid: "lu", attemptUuid: "bbbbbbbb-bbbb-4ccc-8ddd-eeeeeeeeeeee", storageRemoved: false },
    ],
    getExecutorLogsPage: async (_l: string, _a: string, o: { pageToken?: string }) => {
      const start = o.pageToken ? Number(o.pageToken) : 0;
      const end = Math.min(start + 1000, lines.length);
      return { items: lines.slice(start, end), nextPageToken: end < lines.length ? String(end) : undefined };
    },
  };
  const att = Buffer.from("aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee").toString("base64");
  it("uses project, launch and attempt from the url", async () => {
    const h = new ConsoleLogToolHandlers(client);
    const r = await h.getLaunchConsoleLogs({ url: `https://ws.zebrunner.com/projects/DEMO/automation-launches/12345?launchView=bG9ncw%3D%3D&attemptId=${encodeURIComponent(att)}`, tail: 1 });
    const meta = JSON.parse(r.content[0].text.split("\n\n")[0]);
    assert.equal(meta.launchId, 12345);
    assert.equal(meta.attempt, 1);
  });
  it("requires launchId or url", async () => {
    const r = await new ConsoleLogToolHandlers(client).getLaunchConsoleLogs({ projectKey: "DEMO" });
    assert.match(r.content[0].text, /Provide launchId/);
  });
  it("full=true returns every line inline", async () => {
    const r = await new ConsoleLogToolHandlers(client).getLaunchConsoleLogs({ projectKey: "DEMO", launchId: 1, full: true });
    const [head, ...rest] = r.content[0].text.split("\n\n");
    const meta = JSON.parse(head);
    assert.equal(meta.mode, "full");
    assert.equal(meta.returnedLines, 1500);
    assert.ok(rest.join("\n\n").includes("m1499"));
    assert.equal(meta.truncated, undefined);
  });
});

describe("grep ReDoS guards", () => {
  const all = mk(50);
  it("refuses nested quantifiers, repeated alternation and backreferences", () => {
    for (const p of ["(a+)+$", "(.*)*x", "(a|aa)+", "(\\w+\\s?)*$", "(a)\\1"]) {
      // assertRegexSafe never compiles the pattern, so the unsafe samples cannot reach a RegExp sink.
      assert.throws(() => assertRegexSafe(p), InvalidLogRegexError, p);
    }
  });
  it("still allows normal patterns", () => {
    for (const p of ["Exception|FAILED", "(?:ERROR|WARN) boom", "line \\d+", "^\\[\\d+\\]", "(foo)bar"]) {
      assert.doesNotThrow(() => selectLines(all, { grep: p }), p);
    }
  });
  it("stops when the wall-clock budget is exceeded", () => {
    assert.throws(() => selectLines(all, { grep: "line", grepTimeBudgetMs: -1 }), /too slow/);
  });
  it("only tests the first GREP_MAX_LINE_CHARS of a line", () => {
    const long = [{ instant: "2026-12-16T00:00:00Z", message: "a".repeat(5000) + "NEEDLE" }];
    assert.equal(selectLines(long, { grep: "NEEDLE" }).totalMatches, 0);
  });
});

describe("ConsoleLogToolHandlers resilience", () => {
  const lines = Array.from({ length: 3000 }, (_, i) => ({ instant: "2026-12-16T00:00:00Z", message: `m${i}` }));
  function client(failures: { page: number; times: number; error?: Error }) {
    const state = { calls: 0, failed: 0 };
    const c: any = {
      getProjectId: async () => 7,
      getLaunch: async () => ({ id: 1, ciRunId: "lu" }),
      getExecutorLogAttempts: async () => [{ launchUuid: "lu", attemptUuid: "att", storageRemoved: false }],
      getExecutorLogsPage: async (_l: string, _a: string, o: { pageToken?: string }) => {
        state.calls++;
        const start = o.pageToken ? Number(o.pageToken) : 0;
        if (start / 1000 === failures.page && state.failed < failures.times) {
          state.failed++;
          throw failures.error ?? new Error("socket hang up");
        }
        const end = Math.min(start + 1000, lines.length);
        return { items: lines.slice(start, end), nextPageToken: end < lines.length ? String(end) : undefined };
      },
    };
    return { c, state };
  }
  const meta = (r: { content: Array<{ text: string }> }) => JSON.parse(r.content[0].text.split("\n\n")[0]);

  it("retries a transient page failure and completes", async () => {
    const { c, state } = client({ page: 1, times: 2 });
    const h = new ConsoleLogToolHandlers(c);
    h.retryBaseDelayMs = 0;
    const m = meta(await h.getLaunchConsoleLogs({ projectId: 7, launchId: 1, tail: 1 }));
    assert.equal(m.totalLines, 3000);
    assert.equal(state.failed, 2);
  });
  it("keeps progress when a page keeps failing and resumes on the next call", async () => {
    const { c, state } = client({ page: 2, times: 3 });
    const h = new ConsoleLogToolHandlers(c);
    h.retryBaseDelayMs = 0;
    const first = await h.getLaunchConsoleLogs({ projectId: 7, launchId: 1, tail: 1 });
    assert.match(first.content[0].text, /downloaded 2000 lines in 2 pages.*resumes/);
    const callsAfterFail = state.calls; // pages 0,1 + 3 attempts of page 2
    const second = await h.getLaunchConsoleLogs({ projectId: 7, launchId: 1, tail: 1 });
    assert.equal(meta(second).totalLines, 3000);
    assert.equal(state.calls - callsAfterFail, 1, "only the failed page is fetched again");
  });
  it("does not retry auth errors", async () => {
    const { c, state } = client({ page: 0, times: 99, error: new ZebrunnerReportingAuthError("expired") });
    const h = new ConsoleLogToolHandlers(c);
    h.retryBaseDelayMs = 0;
    const r = await h.getLaunchConsoleLogs({ projectId: 7, launchId: 1 });
    assert.match(r.content[0].text, /expired/);
    assert.equal(state.calls, 1);
  });
  it("says when full=true ignored other selectors", async () => {
    const { c } = client({ page: 99, times: 0 });
    const m = meta(await new ConsoleLogToolHandlers(c).getLaunchConsoleLogs({ projectId: 7, launchId: 1, full: true, grep: "m1", tail: 5 }));
    assert.match(m.note, /tail, grep were ignored/);
    assert.equal(m.returnedLines, 3000);
  });
});
