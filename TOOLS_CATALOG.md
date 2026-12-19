# 📚 Advanced Zebrunner MCP Server — Tools Catalog

Complete reference of all available tools with natural language usage examples.

> **v9.4.6:** New read-only tool [`adv_get_launch_console_logs`](#adv_get_launch_console_logs) reads the full console (CI executor) log of a launch attempt — tail, grep, paging, whole log inline or saved to a file; accepts a launch URL. See [change-logs.md](change-logs.md#v946--launch-console-logs-adv_get_launch_console_logs).

> **v9.4.5:** Artifacts become readable — new read-only tools [`adv_list_test_artifacts`](#adv_list_test_artifacts), [`adv_get_file_metadata`](#adv_get_file_metadata), [`adv_download_artifact`](#adv_download_artifact) (Public API v1 `/files`). Failure analysis ([`adv_analyze_test_failure`](#adv_analyze_test_failure), [`adv_detailed_analyze_launch_failures`](#adv_detailed_analyze_launch_failures), [`adv_analyze_test_execution_video`](#adv_analyze_test_execution_video)) now lists artifacts and reads the failure page source (crash/permission dialog, keyboard, locator present/missing). `adv_download_test_screenshot` no longer fails on XML. Opt-in artifact summaries on launch/flaky/bug tools. See [change-logs.md](change-logs.md#v945--artifact-tools-and-artifact-aware-analysis).

> **v9.4.4:** Agent UX for test-run metadata — steering hints after manage/import mutations; richer [`adv_manage_test_run`](#adv_manage_test_run) catalog + dual-MCP routing for environments vs Build/Platform; import documented as **not** setting run env/config; mutation tools no longer labeled `(Beta)`. See [change-logs.md](change-logs.md#v944--test-run-metadata-agent-ux).

> **v9.4.3:** [`adv_prepare_jira_automation_plan`](#adv_prepare_jira_automation_plan) + **`/jira-automation-plan`** — Zebrunner suite URL → structured Jira automation intake plan (read-only; Jira via Atlassian MCP). Configure `jiraAutomationPlan` in `zebrunner-config.json`. See [TEST_PROMPTS.md §1 / §15 / §20](docs/TEST_PROMPTS.md#20-jira-automation-plan-v943) and [change-logs.md](change-logs.md#v943--jira-automation-plan-tool).

> **v9.4.2:** `include_sub_suites` on [`adv_get_test_cases_advanced`](#adv_get_test_cases_advanced); shared suite-scope batching. Prefer `page_token` + `count_only` over numeric `page` (see [docs/PUBLIC_API_PAGINATION.md](docs/PUBLIC_API_PAGINATION.md)).

> **v9.4.0–v9.4.1:** [`adv_find_field_history_changes`](#adv_find_field_history_changes) + [`adv_build_field_history_index`](#adv_build_field_history_index) — TCM audit transitions (e.g. Manual Only Yes→No); local index under `~/.mcp-zebrunner/history-index/`.

> **v9.3.0:** `change_batches[]` on [`adv_analyze_test_impact`](#adv_analyze_test_impact); MCP prompts **`/test-impact-period`**, extended **`/test-impact`**.

> **v9.3.1:** Honest pagination metadata (`page_token`, `fetched_count`, `truncation_reason`) on bulk TCM list tools; `root_suite_id` subtree scoping fix on `adv_get_test_cases_advanced`.

> **v9.2.8:** [`adv_analyze_test_impact`](#adv_analyze_test_impact) — PR/local change → regression candidates; [TEST_IMPACT_WORKFLOW.md](docs/TEST_IMPACT_WORKFLOW.md).

> **v9.2.7:** [`adv_scaffold_test_case`](#adv_scaffold_test_case) wizard + alias [`adv_create_test_case_wizard`](#adv_create_test_case_wizard).

> **v9.2.6:** Opt-in `includeDetailedStatuses` on launch summary tools (see [`adv_get_launch_test_summary`](#adv_get_launch_test_summary)).

> **v9.2.5:** `adv_get_test_authoring_trend` — template 7 completes **22/22** widget MCP coverage. See [TEST_PROMPTS.md §18](docs/TEST_PROMPTS.md#18-dashboard-widgets-22-templates--v925) and [docs/releases/v9.2.5.md](docs/releases/v9.2.5.md).

> **v9.2.1:** LLM-visible metrics (`include_call_metrics`, session breakdown), compact on 19 additional bulk/reporting tools, format/truncation fixes. See [docs/TOKEN_EFFICIENCY.md](docs/TOKEN_EFFICIENCY.md) and [change-logs.md](change-logs.md).

> **v9.2.0:** Token/cost optimization — `adv_batch_get_test_cases`, `format:compact`, `detail:summary`, `adv_generate_report` `inline:false`. Defaults unchanged.

> **v9.1.0:** New launch mutation tools — [`adv_rerun_launch_failures`](#adv_rerun_launch_failures), [`adv_start_launch`](#adv_start_launch), and [`adv_get_launch_details`](#adv_get_launch_details) (`includeJobParameters`). See [GitHub Release v9.1.0](https://github.com/maksimsarychau/mcp-zebrunner/releases/tag/v9.1.0).

> **Naming:** Every tool below uses the canonical **`adv_<name>`** form (e.g. `adv_create_test_case`) — this is the name MCP clients see in `tools/list`. Legacy short names without `adv_` are **deprecated** and only registered when `ZEBRUNNER_REGISTER_LEGACY_ALIASES=true`. Prefer `adv_*` in all new prompts and scripts, especially when both this server and the official Zebrunner MCP are connected.

## 📑 Table of Contents

1. [Test Failure Analysis & Debugging](#test-failure-analysis--debugging)
2. [Test Execution History & Comparison](#test-execution-history--comparison)
3. [Launch Analysis & Reporting](#launch-analysis--reporting)
4. [Video & Screenshot Analysis](#video--screenshot-analysis)
5. [Test Case Management](#test-case-management)
6. [Test Suite Hierarchy](#test-suite-hierarchy)
7. [Mutation Tools](#mutation-tools)
8. [Test Coverage & Validation](#test-coverage--validation)
9. [Test Code Generation](#test-code-generation)
10. [Duplicate Detection](#duplicate-detection)
11. [Feature-Based Test Case Aggregation](#feature-based-test-case-aggregation)
12. [Test Run Management](#test-run-management)
13. [Platform & Results Analysis](#platform--results-analysis)
14. [Project Discovery](#project-discovery)

---

### Chart Parameters (available on 17 tools)

All tools marked with chart support accept these two parameters:


| Parameter    | Values                                                        | Description                                                                                      |
| ------------ | ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| `chart`      | `none`, `png`, `html`, `text`                                 | Output format. `png` = base64 image, `html` = interactive Chart.js, `text` = ASCII chart         |
| `chart_type` | `auto`, `pie`, `bar`, `stacked_bar`, `horizontal_bar`, `line` | Chart shape. `auto` (default) picks the best type for the tool's data. Explicit value overrides. |


---

## Test Impact Analysis *(v9.2.8)*

### `adv_analyze_test_impact`

**Description:** Discover and rank Zebrunner test cases likely affected by production-code changes. Accepts compact semantic change context (features, behaviors, symbols, keywords) — **not** raw git diffs. Returns regression candidates by theme (automated vs manual, confidence), potential coverage gaps, optional smoke-suite recommendations, and scoping notes.

**Key parameters:** `project_key` or `repository_slug`, `change_summary`, `features`, `behaviors`, `changed_symbols`, `changed_files`, `keywords`, `max_candidates` (default 50), `max_results` (default 20), `format: compact`. **v9.3.0:** `change_batches[]` (max 20) for multi-PR / period rollups — regression rows include `sources`.

**MCP prompts:** `/test-impact` (single PR or `pr_urls`), `/test-impact-period` (date window + `gh` / GitHub MCP listing, then one tool call).

**Example prompts:**

- "Analyze test impact for my PR changes on PROJ2 — diary editing and serving size"
- "Which Zebrunner tests might my code changes affect?"
- `/test-impact` with `pr_url` and `project`

**Token efficiency:** Bounded title search + shortlist enrichment only; never full-project or full-suite export on the normal path.

**Workflow guide:** [docs/TEST_IMPACT_WORKFLOW.md](docs/TEST_IMPACT_WORKFLOW.md)

---

## Jira Automation Plan *(v9.4.3)*

### `adv_prepare_jira_automation_plan`

**Description:** Read-only **Jira automation intake plan** from a Zebrunner suite URL or `project_key` + `suite_id`. Builds parent-task summaries and per-test-case subtasks (top-level sub-suite grouping, dynamic automation-state intake, optional Analytics split, `caseId=` links in descriptions). Does **not** call Jira — use the agent + **Atlassian MCP** (or [`/jira-automation-plan`](#adv_prepare_jira_automation_plan) slash prompt) for dedup, preview, and create after user approval.

**Key parameters:** `suite_url` or `project_key` + `suite_id`; `format` (`json` default, `compact`, `dto`, `string`, `markdown`); `automation_states` (default **Not Automated** + **To be automated** per project, matched by **name** against that project's catalog from **`adv_get_automation_states`** — state IDs differ per project); `include_automated_or_manual_only` (default `false` — excludes **Automated** and **Manual Only** unless `true`); `analytics_tag_match` (default from `jiraAutomationPlan.analyticsTagMatch` in config).

**Config:** `jiraAutomationPlan` in `zebrunner-config.json` — `targetProject` (default **QAS**), optional `platformByProjectKey`, `componentByPlatform`, `analyticsComponentByPlatform`. `project_key` / suite URL project segments accept Zebrunner keys or `projectAliases` short names; platform label falls back to reverse `projectAliases` when `platformByProjectKey` is unset.

**Example Prompts:**

- "Prepare a Jira automation plan from this Zebrunner suite link: `https://example.zebrunner.com/projects/PROJ/test-cases?suiteId=42`"
- "Use adv_prepare_jira_automation_plan for project PROJ suite 42 with format markdown"
- `/jira-automation-plan` with your suite URL (plan + Atlassian MCP workflow)

**Related:** [docs/TEST_PROMPTS.md §20](docs/TEST_PROMPTS.md#20-jira-automation-plan-v943) (tool-only prompts), [docs/RESOURCES_AND_PROMPTS.md](docs/RESOURCES_AND_PROMPTS.md) (`/jira-automation-plan`).

---

## Test Failure Analysis & Debugging

### `adv_analyze_test_failure`

**Description:** Deep forensic analysis of failed tests including logs, screenshots, artifacts, error classification, similar failures, and optionally comparison with last passed execution. **v9.4.5:** lists the test's artifacts and (by default) reads the failure page source to add signals — crash/ANR dialog, permission dialog, soft keyboard, loading indicator, toast, locator present/missing — which refine the classification (for example Locator Issue → Timing Issue when the element is in the page source). Prints an explicit "No artifacts attached" line when there are none. Failures to fetch an artifact become a warning, never an error. Inputs: `includeArtifacts` (default `true`), `includePageSource` (default `true`), `redactPageSource` (default `false`).

**Example Prompts:**

- "Analyze test failure 5451420 from launch 120806"
- "Analyze test 67890 in launch 12345 and check the page source for a crash dialog"
- "Analyze test 5478492 and compare with the last time it passed"
- "Deep dive into why test 5455325 failed in launch 120906, include video and compare with last successful run"

### `adv_detailed_analyze_launch_failures`

**Description:** Analyze ALL failures in a launch with intelligent grouping, executive summary, timeline analysis, and pattern detection. Automatically filters tests without linked issues by default. **v9.4.5:** `includeArtifacts` (default `true`, no extra calls) lists each analyzed test's artifacts; `includePageSource` (default `false`) fetches each analyzed test's failure page source and adds signals per test and per similar-failure group (capped by `pageSourceMaxTests`, default 10, and env `ARTIFACT_EVIDENCE_MAX_FILES`); `redactPageSource` (default `false`). Jira format includes artifact links per ticket.

**Example Prompts:**

- "Analyze all failures in launch 120806"
- "Analyze all failures in launch 12345 and read the page sources for the first 5 tests"
- "Show me what failed in launch 120906 with executive summary and patterns"
- "Generate Jira tickets for all failures in launch 120814 in jira format"

---

## Test Execution History & Comparison

### `adv_get_test_execution_history`

**Description:** Track test execution trends across multiple launches. Shows pass/fail history, last passed execution, pass rate, and highlights if test failed in all recent runs.

**Example Prompts:**

- "Show me execution history for test 5478492"
- "Has test 5455325 been failing consistently?"
- "When was the last time test 5478492 passed?"

### Compare with Last Passed (parameter in `adv_analyze_test_failure`)

**Description:** Compare current failure with last successful execution. Shows differences in logs, duration, environment, and screenshots.

**Example Prompts:**

- "Analyze test 5478492 failure and compare logs with last passed run"
- "Compare test 5455325 with last passed execution - check if duration or environment changed"
- "Analyze test failure and show me what changed since it last passed"

---

## Launch Analysis & Reporting

### `adv_get_launch_details`

**Description:** Get comprehensive information about a specific launch including test results, environment, build, and execution metadata. Set `includeJobParameters: true` to fetch CI job parameters from **Jenkins Build Now** (suite path, build, locale, test_run_rules, and full param schema). **Not available for Launch Launchers** — Jenkins integration only. **v9.4.5:** `compactArtifacts: true` adds a compact launch-level and per-test artifact summary (counts and names; use `adv_list_test_artifacts` for uuids).

**Example Prompts:**

- "Get launch details for launch 120906"
- "Show job parameters for launch 132452 to plan a Build now"
- "What happened in launch 120814?"

### `adv_get_launch_summary`

**Description:** Quick launch overview with key metrics and status.

**Example Prompts:**

- "Give me a quick summary of launch 120906"
- "Summarize launch 121482 results"
- "What's the overall status of launch 120814?"

### `adv_get_launch_test_summary`

**Description:** Lightweight aggregated test results with statistics, most unstable tests, and tests with issues. Optimized for large launches. **v9.4.5:** `includeArtifacts: true` adds a compact per-test artifact summary (default off).

**Detailed statuses:** Set `includeDetailedStatuses: true` to add source-labeled launch buckets and a per-test `manualAndKnownIssue` block with `passedManually`, `knownIssue`, overlap, and the deduplicated `eitherCondition`. Existing totals are unchanged.

**Example Prompts:**

- "Get test summary for launch 119783 with top 10 most unstable tests"
- "Show me summary of launch 120906 - just failed tests"
- "Get lightweight summary for launch 121482"
- "For launch 134978, how many tests were passed manually, have known issues assigned, or match either condition?"

### `adv_regression_results_analyzer`

**Description:** Analyze regression test results for a milestone or build number. Produces a comprehensive report with summary table, test run overview with coverage status, new bugs with affected test case context, top bugs ranked by frequency, bugs per suite, and slowest tests. All data sourced from TCM Public API test runs.

**Example Prompts:**

- "Analyze regression results for iOS milestone 26.19.0"
- "Show regression results for build 73614 on MCPIOS"
- "Analyze regression for iOS 26.19.0 and compare bugs with previous milestone 26.18.0"
- "How many test runs are in milestone 26.19.0 for iOS? (use count_only)"
- "Get top 10 bugs for Android milestone 25.40.0 in JSON format"

**Sections (all included by default):**

- `overview` — Summary table (total passed/failed/skipped/untested, pass rate, bugs count) + per-run breakdown with coverage status indicators (✅ = run closed & all failures covered by bugs, ⚠️ = uncovered failures)
- `new_bugs` — Bugs detected via test-case-level status-change comparison with the previous milestone. Shows affected test case title for context. Auto-detects previous milestone if not provided.
- `top_bugs` — Top N most frequent bugs across all runs with percentage
- `bugs_per_suite` — Known issues grouped by test run with affected test counts (includes empty suites by default)
- `slowest_tests` — Top N slowest tests across the milestone with duration (includes note about manual run timing)

**Output Formats:**

- `markdown` — Human-readable markdown report (default)
- `json` — Raw structured JSON data
- `jira` — Jira wiki markup
- `detailed` — Extended markdown with all details

**Key Parameters:**

- `milestone` — Milestone name (e.g., "26.19.0"). At least one of milestone/build required.
- `build` — Build number searched in configurations, title, and description.
- `previous_milestone` — Previous milestone for new-bugs detection. Auto-detected from sorted milestone list if omitted.
- `top_bugs_limit` — Number of top bugs (default: 5, max: 20).
- `slowest_tests_limit` — Number of slowest tests (default: 5, max: 20).
- `max_test_duration_ms` — Optional cap for slowest-tests: exclude tests exceeding this duration (ms). Filters anomalies.
- `include_empty_suites` — Include runs with 0 linked bugs in bugs_per_suite (default: true).
- `count_only` — Returns only run/test-case counts without full analysis.

**Coverage Status (per-run):**

- ✅ = Run is closed AND all failed test cases have a linked bug (fully covered)
- ⚠️ (N uncovered) = Run has failures without linked bugs

**New Bugs Detection:**

A bug is considered "new" if:
1. The issue ID did not exist in the previous milestone at all, OR
2. The issue existed but is now linked to test cases that were passing/untested in the previous milestone

**Clickable Milestone Link:**

- When a milestone is resolved, the report header includes a clickable link to the Zebrunner automation launches page filtered by that milestone.

**Live Data Note:**

- Report footer includes a timestamp noting that data reflects live TCM state at generation time.

---

### `adv_generate_weekly_regression_stability_report`

**Description:** Generate a Jira-ready weekly regression stability report across multiple suites with pass rate, week-over-week delta, and stability classification.

**Example Prompts:**

- "Weekly stability report for MCP: Manage My Day (120906 vs 120814), Diary AA (120901 vs 120809)"
- "Generate Jira-ready weekly regression stability report for MCP with thresholds stable 92, watch 88"
- "Give me a JSON stability snapshot for MCP: Premium Hub (121001 vs 120901)"

**Output Formats:**

- `jira` - Full Jira-ready report (default)
- `summary` - Table + status only (no linked issues/notes)
- `detailed` - Full report with linked issues and notes
- `json` - Structured JSON response
- `dto` - Structured JSON response (alias of json)

**Output Style:**

- `strict` - Fixed template, no narrative text (default)
- `default` - Fixed template + small footer

**Launch Comparison Validation:**

- Launch name similarity and test overlap are validated before comparison.
- If similarity is below 70%, the suite is marked as `ERROR` and comparison is skipped.
- The warning appears in the Notes section.

**Build-Based Mode:**

- Provide `builds.current` and `builds.previous` to auto-discover launches by build number.
- The tool maps the latest launch per suite for each build and compares them one-by-one.
- A build mapping section is included in detailed output.
- Build lookup uses the version segment (e.g., `26.6.0`) when available, otherwise the final token. But better to use build number like `49117`
- If `buildNumber` is not present in the launch list response, the tool validates against `launch.build`.

**Readable Usage Examples:**

```text
Weekly stability report for project MCP using:
- Manage My Day (current 120906, previous 120814)
- Diary AA (current 120901, previous 120809)
```

```json
{
  "project_key": "MCP",
  "suites": [
    {
      "name": "Manage My Day",
      "current_launch_id": 120906,
      "previous_launch_id": 120814
    },
    {
      "name": "Diary AA",
      "current_launch_id": 120901,
      "previous_launch_id": 120809
    }
  ],
  "linked_issues": {
    "enabled": true,
    "limit": 5,
    "position": "after_comparison"
  },
  "output_style": "strict"
}
```

```json
{
  "project_key": "",
  "builds": {
    "current": "49117",
    "previous": "48886"
  },
  "output_format": "detailed",
  "output_style": "strict"
}
```

```json
{
  "project_key": "MCP",
  "suites": [
    {
      "name": "Premium Hub",
      "current_launch_id": 121001,
      "previous_launch_id": 120901
    }
  ],
  "thresholds": {
    "stable": 92,
    "watch": 88
  },
  "output_format": "json"
}
```

```json
{
  "project_key": "MCP",
  "suites": [
    {
      "name": "Manage My Day",
      "current_launch_id": 120906,
      "previous_launch_id": 120814
    }
  ],
  "output_format": "summary"
}
```

```json
{
  "project_key": "MCP",
  "suites": [
    {
      "name": "Manage My Day",
      "current_launch_id": 120906,
      "previous_launch_id": 120814
    }
  ],
  "output_format": "detailed",
  "linked_issues": {
    "enabled": true,
    "limit": 10,
    "position": "after_status"
  }
}
```

### `adv_get_all_launches_for_project`

**Description:** List individual launch executions for a project with pagination. Use to browse launches, NOT for aggregated results/pass rates (use `adv_get_platform_results_by_period` for that).

**Example Prompts:**

- "List launches for project MCP from last month"
- "Show me recent launches for project MCP"
- "Browse launches for MCP"

### `adv_get_all_launches_with_filter`

**Description:** Search and filter individual launch executions by milestone, build number, or name. NOT for aggregated results/pass rates (use `adv_get_platform_results_by_period` for that).

**Example Prompts:**

- "Find launches for milestone 2.1.0"
- "Show me launches for build 'mcp-app-2.1.0'"
- "Search launches for milestone 2.1.0 and build 'release-46975'"

### `adv_analyze_regression_runtime`

**Description:** Comprehensive Regression Runtime Efficiency analysis. Collects per-launch elapsed time, attempt/re-run breakdown, per-test duration classification (Short / Medium / Long), and calculates metrics from both **test** and **test case** perspectives: Average Runtime, Weighted Runtime Index (WRI), and duration distribution. Supports configurable duration thresholds and optional baseline comparison with delta tracking.

> **Terminology Note:** A "Test" is an atomic item in a launch (pass/fail). A "Test Case" is an atomic item from the Test Case Management (TCM) system. One Test may cover 0, 1, or many Test Cases. See [docs/TERMINOLOGY.md](docs/TERMINOLOGY.md) for full glossary.

**Parameters:**

- `project` (required) — Zebrunner project key (e.g., `"PROJ1"`, `"MCP"`)
- `milestone` — Filter launches by milestone name (e.g., `"develop-49771"`)
- `build` — Filter launches by build number
- `suite_names` — Array of suite names to include
- `launch_ids` — Array of specific launch IDs
- `previous_milestone` — Previous milestone for baseline comparison
- `previous_build` — Previous build for baseline comparison
- `include_test_details` — Include per-test duration details (default: `false`)
- `include_attempts_details` — Include per-attempt re-run details (default: `false`)
- `format` — Output format: `"dto"`, `"json"`, `"string"` (default: `"json"`)
- `session_resolution` — Session duration resolution strategy: `"auto"`, `"per_test"`, `"launch_level"` (default: `"auto"`)
- `medium_threshold_seconds` — Duration threshold above which a test is classified as Medium (default: `300` = 5 min)
- `long_threshold_seconds` — Duration threshold above which a test is classified as Long (default: `600` = 10 min)

**Key Metrics (per test AND per test case):**

- **Average Runtime per Test** = Total Elapsed / Number of Executed Tests
- **Average Runtime per Test Case** = Total Elapsed / Number of Test Cases Covered
- **WRI (per Test)** = Weighted average across Short (×1), Medium (×2), Long (×3) using test counts
- **WRI (per Test Case)** = Same formula using test case counts and avgDurationPerTestCase
- **Duration Distribution** — count, avg, and test case count per class (Short <300s, Medium 300–600s, Long ≥600s by default; configurable)
- **Attempt Summary** — initial run + re-runs with elapsed time per attempt
- **Test Case Coverage Breakdown** — tests with 0, 1, or 2+ linked test cases

**Example Prompts:**

- "Analyze regression runtime for the iOS project on the latest milestone. Show both average runtime per test and per test case, plus WRI and WRI per test case."
- "Analyze regression runtime for the Android project with include_test_details: true. For each duration class, show number of tests, test cases covered, and avgDuration per test vs per test case."
- "Run regression runtime analysis for all three projects on their latest milestones. Compare how many test cases fall into Short vs Medium vs Long buckets per team."
- "Analyze regression runtime for the iOS project, latest vs previous milestone. Show WRI and WRI per test case for both. Has the WRI per test case improved or degraded?"
- "Analyze regression runtime for the Web project with medium_threshold_seconds: 120 and long_threshold_seconds: 300. Show which tests fall into each bucket."
- "Analyze regression runtime for the Android project on the latest milestone. What is the average time cost per test case in each duration bucket? Are long-running tests covering proportionally more test cases?"

### `adv_find_flaky_tests`

**Description:** Find flaky tests across launches using a 3-phase approach: cross-launch flip-flop analysis for automated tests, manual test case scan via TCM execution history, and optional dual-perspective enrichment correlating both data sources. **v9.4.5:** `include_artifacts: true` attaches the artifact summary of each flaky test's latest failure (default off, no downloads).

**Parameters:**

- `project` (required) — Zebrunner project key (e.g., `"PROJ1"`, `"MCP"`)
- `period_days` — Number of days to look back (default: `14`)
- `min_flip_count` — Minimum status flips to be considered flaky (default: `2`)
- `stability_threshold` — Pass-rate threshold below which a test is considered flaky (default: `0.8`)
- `milestone` — Filter launches by milestone name
- `build` — Filter launches by build number
- `suite_names` — Array of suite names to include
- `include_manual` — Also scan manual test cases via TCM (default: `true`)
- `enrich_top_n` — Enrich top N flaky tests with dual-perspective data (default: `5`)
- `limit` — Maximum number of flaky tests to return (default: `50`)
- `include_history` — Include per-test execution history details (default: `false`)
- `format` — Output format: `"json"` or `"string"` (default: `"string"`)
- `count_only` — Return only the count of flaky tests (default: `false`)
- `chart` — Output chart format: `"none"`, `"png"`, `"html"`, `"text"` (default: `"none"`)
- `chart_type` — Chart type override: `"auto"`, `"pie"`, `"bar"`, `"stacked_bar"`, `"horizontal_bar"`, `"line"` (default: `"auto"`)

**Example Prompts:**

- "Find flaky tests in the Android project over the last 14 days"
- "How many flaky tests are in the iOS project? Use count_only"
- "Find the top 10 most flaky tests in the Web project with full history details"
- "Find flaky tests in the Android project and show me a chart"

---

## Video & Screenshot Analysis

### `adv_analyze_test_execution_video`

**Description:** Download and analyze test execution video with Claude Vision. Extracts frames, compares with test case steps, and predicts if failure is bug or test issue. **v9.4.5:** adds an "Artifact evidence" section (artifact list + page-source signals) and feeds crash/permission/locator signals into the prediction. Inputs: `includeArtifactEvidence` (default `true`), `includePageSource` (default `true`).

**Example Prompts:**

- "Analyze video for test 5455325 from launch 120906"
- "Download and analyze test execution video for test 5478492 with smart frame extraction"
- "Analyze video for failed test 5451420 and compare with test case steps"

### `adv_download_test_screenshot`

**Description:** Download protected screenshots from Zebrunner with authentication. **v9.4.5:** non-image files that share the `/files/<uuid>` shape (for example `failure_page_source_*.xml`) are delivered through the artifact download path instead of failing with an image-decoding error; use [`adv_download_artifact`](#adv_download_artifact) for those. **HTTP mode:** nothing is saved to the server's disk unless `ZEBRUNNER_ALLOW_DISK_WRITES_HTTP=true`; without `outputPath` the image is returned inline as `base64` (up to 10 MiB) instead of a `localPath`, and `outputPath` is refused.

**Example Prompts:**

- "Download screenshot from [https://your-workspace.zebrunner.com/files/abc123](https://your-workspace.zebrunner.com/files/abc123)"
- "Download screenshot /files/xyz789 for test 5451420"
- "Get screenshot from URL [https://your-workspace.zebrunner.com/files/screenshot123](https://your-workspace.zebrunner.com/files/screenshot123)"

### `adv_analyze_screenshot`

**Description:** Visual analysis of screenshots with OCR, UI element detection, and Claude Vision analysis. **v9.4.5:** refuses non-image artifacts (XML/text) with a pointer to [`adv_download_artifact`](#adv_download_artifact); optional `artifactUuid` input.

**Example Prompts:**

- "Analyze screenshot [https://your-workspace.zebrunner.com/files/abc123](https://your-workspace.zebrunner.com/files/abc123) with OCR"
- "Analyze this screenshot and tell me what UI elements are visible"
- "Analyze screenshot /files/xyz789 and extract text with OCR"

### `adv_list_test_artifacts`

**Description:** List artifacts that automation attached to a launch and its tests (page sources, logcat, saved screenshots, reference links). Each item has `scope`, `testId`, `name`, `kind` (`file` with a `uuid`, or `reference` with a masked `url`). Read-only; no file is downloaded. Session video and session logs are not artifacts and are out of scope. Inputs: `projectKey`/`projectId`, `launchId`, optional `testId`, `kind`, `nameContains`, `includeLaunchLevel`, `includeMetadata` (adds content type and size with one bulk call), `limit`.

**Example Prompts:**

- "List the artifacts of launch 12345 in project DEMO"
- "Which page source files are attached to test 67890 in launch 12345?"
- "Show only file artifacts with 'page_source' in the name for launch 12345"

### `adv_get_launch_console_logs`

**Description:** Read the **console (CI executor) log** of a launch attempt — the "Logs" view of an automation launch, not per-test logs. Uses the platform `executor-logs` API (launch uuid = launch `ciRunId`; attempt uuid resolved automatically, `attempt` defaults to the latest run). The whole log is paged through (1000 lines per upstream call; logs can exceed 100k lines) and cached for 10 minutes, so follow-up calls with a different selector are fast. Select what to see: `tail` (default, last 200 lines), `head`, `offset` + `limit` paging, or `grep` (regex, `context`, `invert`, `maxMatches` keeps the last matches) with `since`/`until` time range. Inline output is capped by `maxBytes` (default 200 KiB, max 2 MiB). **Need everything:** `full=true` returns the entire log inline (up to 8 MiB; beyond that it is clipped with a pointer to `saveToFile`), and `saveToFile=true` (or `outputPath`) writes the complete log (`<ISO instant> <message>` per line) to `zebrunner-artifacts/` or a folder in `ZEBRUNNER_ARTIFACT_DIRS` (no 10 MiB cap; refused in HTTP mode unless `ZEBRUNNER_ALLOW_DISK_WRITES_HTTP=true`). **URL input:** pass a launch URL as `url` (`…/projects/KEY/automation-launches/ID?launchView=…&attemptId=…`); `projectKey`, `launchId` and the attempt are parsed from it. `grep` is a JavaScript regex; patterns prone to catastrophic backtracking (nested quantifiers such as `(a+)+`, repeated alternation such as `(a|b)*`, backreferences) are refused, each line is tested up to 4000 characters, and a grep that runs longer than 5 s is stopped with a clear error. A page that fails is retried (3 attempts with backoff); if it still fails, the progress is kept for 5 minutes and the next call resumes from the failed page. With `full=true` the other selectors are ignored and the response says so. `refresh=true` re-downloads (for running launches); `maxPages` bounds the download. Logs may contain secrets printed by the CI job. Read-only.

**Example Prompts:**

- "Check all logs https://your-workspace.zebrunner.com/projects/DEMO/automation-launches/12345?launchView=bG9ncw%3D%3D&attemptId=<id>"
- "Show the last 100 lines of the console log of launch 12345 in project DEMO"
- "Grep the console log of launch 12345 in DEMO for 'Exception|FAILED' with 2 lines of context"
- "Show lines 5000-5500 of the console log of launch 12345 (DEMO)"
- "Save the full console log of launch 12345 in DEMO to a file"

### `adv_get_file_metadata`

**Description:** Get name, type, content type, size in bytes and upload time for a Zebrunner file by uuid, without downloading it (Public API v1 `GET /files/{uuid}/metadata`). Use it before `adv_download_artifact` to check size and type. Accepts a bare uuid or `/files/<uuid>`.

**Example Prompts:**

- "Get metadata for file aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee"
- "How big is the artifact /files/aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee?"

### `adv_download_artifact`

**Description:** Read or save ONE artifact file exactly as attached (page source XML, logs, JSON, text, binaries) by `uuid` or by `launchId` + `name` (+ `testId`). No image decoding is performed. Text is returned inline by default (limit `maxBytes`, default 1 MiB, hard cap 10 MiB); `outputPath` saves to disk (up to 10 MiB, only inside the default `zebrunner-artifacts/` temp folder or folders in `ZEBRUNNER_ARTIFACT_DIRS`); larger files are refused with a clear message before any bytes are downloaded. `redact=true` masks email addresses and password-node text/value in text artifacts (**off by default** — page sources may contain personal data). Output reports status, size and content type only, never credentials. Saved files are created `0600` in private (`0700`) folders, never overwrite existing files or follow symlinks, and are deleted from the default temp folder after `ZEBRUNNER_ARTIFACT_TTL_MINUTES` (default 60). In HTTP mode nothing is saved (text is returned inline, `outputPath` is refused) unless `ZEBRUNNER_ALLOW_DISK_WRITES_HTTP=true`.

**Example Prompts:**

- "Download artifact aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee and show me the XML"
- "Read failure_page_source_live.xml for test 67890 in launch 12345 with redaction on"
- "Save artifact aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee to disk"

---

## Test Case Management

### `adv_batch_get_test_cases`

**Description:** Fetch multiple test cases by key in one call. Missing keys appear in `notFound[]` (partial success). Defaults: `detail=summary`, `format=compact`, max 50 keys, concurrency 5.

**Example Prompts:**

- "Fetch test cases MCP-1, MCP-2, and MCP-3 in one call"
- "Batch-get these keys with full detail: MCP-10, MCP-11"

---

### `adv_get_test_case_by_key`

**Description:** Get detailed information for a specific test case by its key (e.g., MCP-123).

**Change History Parameters:**


| Parameter         | Type                                 | Default      | Description                                           |
| ----------------- | ------------------------------------ | ------------ | ----------------------------------------------------- |
| `include_history` | boolean                              | `false`      | Attach a `history` array of parsed change log entries |
| `history_filter`  | `steps_only` | `events_only` | `all` | `steps_only` | What to include in history                            |
| `history_limit`   | number (1–100)                       | `20`         | Max history entries per test case                     |


**Example Prompts:**

- "Get test case MCP-2107 details"
- "Show me test case MCP-1921"
- "What does test case MCP-88 test?"
- "Get test case MCP-29 with change history"
- "Show MCP-29 history, events only"

### `adv_get_test_case_by_title`

**Description:** Search for test cases by title (partial match supported).

**Change History Parameters:** Same as `adv_get_test_case_by_key` (`include_history`, `history_filter`, `history_limit`).

**Example Prompts:**

- "Find test cases with 'login' in the title"
- "Search for test cases containing 'diary'"
- "Find test cases about 'food search'"

### `adv_get_test_cases_advanced`

**Description:** Advanced filtering with automation states, dates, priority, and more. Supports **generic field-path filtering** via `field_path`, `field_value`, and `field_match` parameters for any field including custom fields.

**Pagination & scope (v9.3.1+ / v9.4.2):** Prefer **`page_token`** over numeric `page` (deprecated warning). Responses may include `fetched_count`, `returned_count`, `truncation_reason`, `next_page_token`. **`root_suite_id`** scopes to descendant suites via RQL (not full project). **`include_sub_suites`** (default `false`, v9.4.2) with `suite_id` aligns subtree scope with `adv_get_test_cases_by_suite_smart` when `true`. Large suite IN filters are batched automatically.

**Field-Path Filtering Parameters:**


| Parameter     | Type                                      | Description                                                                               |
| ------------- | ----------------------------------------- | ----------------------------------------------------------------------------------------- |
| `field_path`  | string                                    | Dot-notation path to any field (e.g., `customField.manualOnly`, `priority.name`, `title`) |
| `field_value` | string                                    | Value to match against (not required for `exists` mode)                                   |
| `field_match` | `exact` | `contains` | `regex` | `exists` | Match mode (default: `exact`)                                                             |


**Change History Parameters:** Same as `adv_get_test_case_by_key` (`include_history`, `history_filter`, `history_limit`). History is fetched in bulk with concurrency-limited parallel requests.

**Example Prompts:**

- "Get test cases created after 2025-01-01 with automation state 'Manual'"
- "Show me high priority test cases from last month"
- "Find test cases updated after 2025-11-01 that are not automated"
- "Get all test cases in MCP where customField.manualOnly is 'Yes'"
- "Find test cases whose priority.name contains 'High'"
- "Get manual test cases from last month with their change history"

### `adv_get_test_cases_by_automation_state`

**Description:** Filter test cases by specific automation state (Manual, Automated, etc.).

**Change History Parameters:** Same as `adv_get_test_case_by_key` (`include_history`, `history_filter`, `history_limit`).

**Example Prompts:**

- "Show me all 'Not Automated' test cases in project MCP"
- "Get all manual test cases"
- "Find test cases with automation state 'Automated'"
- "Get all automated test cases with their last 5 changes"

### `adv_get_test_case_by_filter`

**Description:** Advanced filtering by suite, dates, priority, automation state, and status. Also supports **generic field-path filtering** via `field_path`, `field_value`, and `field_match` (same parameters as `adv_get_test_cases_advanced`).

**Change History Parameters:** Same as `adv_get_test_case_by_key` (`include_history`, `history_filter`, `history_limit`).

**Example Prompts:**

- "Get test cases from suite 491 created after 2025-01-01 with high priority"
- "Show me test cases from suite 17470 with status 'Approved'"
- "Find test cases in suite 18697 that were updated last week"
- "Find test cases in MCP where customField.caseStatus equals 'Active'"

### `adv_get_automation_states`

**Description:** List all available automation states for a project (each state has an **ID that is valid only in that project**). Use before filtering by `automation_state_id`, interpreting `adv_prepare_jira_automation_plan` intake, or calling `adv_get_test_cases_by_automation_state`.

**Example Prompts:**

- "What automation states are available for project MCP?"
- "Show me all automation states"
- "List automation states for MCP"

### `adv_get_automation_priorities`

**Description:** List all available priority levels with their IDs.

**Example Prompts:**

- "Show me all priority levels for project MCP"
- "What priorities are available?"
- "List all test case priorities"

### `adv_get_all_tcm_test_cases_by_project`

**Description:** Get ALL test cases for a project with automatic pagination handling.

**Change History Parameters:** Same as `adv_get_test_case_by_key` (`include_history`, `history_filter`, `history_limit`).

**Example Prompts:**

- "Get all test cases for project MCP"
- "Show me every test case in the MCP project"
- "Export all test cases from project MCP"

### `adv_get_all_tcm_test_cases_with_root_suite_id`

**Description:** Get all test cases with their root suite hierarchy information.

**Example Prompts:**

- "Get all test cases with their root suite information for project MCP"
- "Show me test cases with hierarchy info"
- "List all test cases with their parent suites"

### `adv_get_test_cases_by_suite_smart`

**Description:** Smart suite-based test case retrieval. Automatically detects whether the suite is root or child and uses the right filtering strategy.

**Pagination (v9.3.1+):** Paginated mode uses **`page_token`**; `get_all: true` uses token-walking pagination. Response metadata includes `fetched_count`, `truncation_reason`, `next_page_token` where applicable. Prefer **`count_only`** + tokens for large suites.

**Change History Parameters:** Same as `adv_get_test_case_by_key` (`include_history`, `history_filter`, `history_limit`). **v9.3.2:** `LAYOUT_UPDATE` audit rows included for custom-layout tenants when querying history; use `history_filter: all` for Manual Only transition rows.

**Example Prompts:**

- "Get test cases from suite 18824 in project MCP using smart mode"
- "Show all test cases for suite 17470 including sub-suites"
- "Retrieve test cases for suite 491 in markdown format"

---

## Test Suite Hierarchy

### `adv_list_test_suites`

**Description:** List test suites with pagination.

**Example Prompts:**

- "List test suites for project MCP"
- "Show me all test suites"
- "Get first 50 test suites for project MCP"

### `adv_get_suite_hierarchy`

**Description:** Get hierarchical tree view of test suites with configurable depth.

**Example Prompts:**

- "Show me the hierarchy of test suites with depth 3"
- "Get suite hierarchy for project MCP"
- "Display test suite tree structure"

### `adv_get_root_suites`

**Description:** Get all top-level (root) test suites.

**Example Prompts:**

- "Show me all root suites for project MCP"
- "Get top-level test suites"
- "List root suites"

### `adv_get_all_subsuites`

**Description:** Get all child suites recursively from a parent suite.

**Example Prompts:**

- "Get all subsuites from root suite 18697"
- "Show me all child suites under suite 17470"
- "List all subsuites for suite 491"

### `adv_get_tcm_suite_by_id`

**Description:** Get test suite by its numeric ID. This is the primary tool for any "show me suite", "get suite by ID", or "find suite" request.

**Modes:**

- `simple` (default) — Fast direct API call. Returns id, title, description, parentSuiteId, relativePosition.
- `full` — Fetches all project suites and enriches with hierarchy (rootSuiteId, parent chain, clickable links). Use when hierarchy context is needed.

**Example Prompts:**

- "Show me suite in project MCP by id 20421"
- "Get details for suite 17470"
- "Show me suite 18697 with full hierarchy"
- "What's in test suite 491?"

### `adv_get_tcm_test_suites_by_project`

**Description:** Get comprehensive list of all suites for a project with hierarchy information.

**Example Prompts:**

- "Get all suites for project MCP with hierarchy"
- "Show me all test suites in project MCP"
- "List all suites for MCP"

### `adv_get_all_tcm_test_case_suites_by_project`

**Description:** Retrieve all TCM test case suites in a project using comprehensive pagination, with optional hierarchy enrichment.

**Example Prompts:**

- "Get all TCM test case suites for project MCP"
- "Export all suites for MCP in markdown format"
- "List all suites for android with hierarchy enabled"

### `adv_get_root_id_by_suite_id`

**Description:** Find the root suite for any given suite ID.

**Example Prompts:**

- "What's the root suite for suite 12345?"
- "Find root suite for suite 491"
- "Get parent root for suite 17470"

---

## Mutation Tools

> **Safety Model:** All mutation tools follow a two-call confirmation gate. The first call (without `confirm: true`) returns a preview of the planned action. Only after user approval should the tool be called again with `confirm: true` to execute. An audit log is written to `~/.mcp-zebrunner-audit.jsonl` before every mutation. Use `dry_run: true` for raw payload inspection without any validation.
>
> **Next-step guidance:** All mutation tool success responses include just-in-time steering hints that suggest logical follow-up actions (e.g., validate quality, publish a draft, populate a test run). Conditional hints are suppressed when redundant (e.g., quality check hint is skipped if `review: true` was already used).

### `adv_create_test_suite`

**Description:** Create a new Test Suite in a Zebrunner project. Requires Engineer role or higher.

**Parameters:**


| Parameter         | Type    | Required | Description                                                  |
| ----------------- | ------- | -------- | ------------------------------------------------------------ |
| `project_key`     | string  | *        | Project key (e.g., 'ANDROID'). Provide this or `project_id`. |
| `project_id`      | number  | *        | Numeric project ID. Provide this or `project_key`.           |
| `title`           | string  | ✅        | Suite name (1–255 chars).                                    |
| `description`     | string  |          | Optional description (max 5000 chars).                       |
| `parent_suite_id` | number  |          | Parent suite ID. Omit to create a root-level suite.          |
| `dry_run`         | boolean |          | If true, returns raw payload without validation.             |
| `confirm`         | boolean |          | Must be true to execute. Without it, returns a preview.      |


**Example Prompts:**

- "Create a new root test suite called 'Payments' in project MCP"
- "Create a child suite 'Edge Cases' under suite 18697 in project android"

### `adv_update_test_suite`

**Description:** Update an existing Test Suite by numeric ID (full PUT replacement). Requires Engineer role or higher.

**Parameters:**


| Parameter         | Type        | Required | Description                                      |
| ----------------- | ----------- | -------- | ------------------------------------------------ |
| `project_key`     | string      | *        | Project key. Provide this or `project_id`.       |
| `project_id`      | number      | *        | Numeric project ID.                              |
| `suite_id`        | number      | ✅        | ID of the suite to update.                       |
| `title`           | string      | ✅        | Suite name (always required — full replacement). |
| `description`     | string      |          | New description. Omit to clear.                  |
| `parent_suite_id` | number/null |          | Set to null or omit to promote to root.          |
| `dry_run`         | boolean     |          | Raw payload inspection.                          |
| `confirm`         | boolean     |          | Must be true to execute.                         |


**Example Prompts:**

- "Rename suite 18697 to 'Login & Registration' in project MCP"
- "Move suite 491 under parent suite 18697 in project android"

### `adv_create_test_case`

**Description:** Create a new Test Case in a Zebrunner project. Validates priority, automation state, and custom fields against project settings at runtime. Optionally accepts `source_case_key` to pre-populate fields from an existing test case.

**Parameters:**


| Parameter          | Type               | Required | Description                                                                                                                                                                                                 |
| ------------------ | ------------------ | -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `project_key`      | string             | *        | Project key. Provide this or `project_id`.                                                                                                                                                                  |
| `project_id`       | number             | *        | Numeric project ID.                                                                                                                                                                                         |
| `test_suite_id`    | number             | yes      | Suite to place the test case in.                                                                                                                                                                            |
| `title`            | string             | **       | Test case title (1-255 chars). Required unless `source_case_key` is provided.                                                                                                                               |
| `source_case_key`  | string             |          | Source test case key (e.g., 'MCP-6528'). Fetches the source and uses its fields as defaults. Explicitly passed fields override source values. Cross-project file attachments are automatically re-uploaded. |
| `description`      | string             |          | Rich text description (max 5000 chars, supports markdown).                                                                                                                                                  |
| `priority`         | `{id}` or `{name}` |          | Priority reference validated at runtime.                                                                                                                                                                    |
| `automation_state` | `{id}` or `{name}` |          | Automation state reference validated at runtime.                                                                                                                                                            |
| `draft`            | boolean            |          | Mark as draft.                                                                                                                                                                                              |
| `deprecated`       | boolean            |          | Mark as deprecated.                                                                                                                                                                                         |
| `pre_conditions`   | string             |          | Setup instructions (max 2000 chars).                                                                                                                                                                        |
| `post_conditions`  | string             |          | Cleanup instructions (max 2000 chars).                                                                                                                                                                      |
| `steps`            | array              |          | Test steps with action/expectedResult or sharedStepsId. Step attachments support `{file_path}`.                                                                                                             |
| `requirements`     | array              |          | Linked JIRA or AZURE_DEVOPS requirements.                                                                                                                                                                   |
| `custom_field`     | object             |          | Custom fields keyed by systemName.                                                                                                                                                                          |
| `attachments`      | array              |          | File references: `{fileUuid}` for pre-uploaded files or `{file_path}` for local files (uploaded automatically).                                                                                             |
| `dry_run`          | boolean            |          | Raw payload inspection.                                                                                                                                                                                     |
| `confirm`          | boolean            |          | Must be true to execute.                                                                                                                                                                                    |


**Preview enhancements:**

- Shows both "Fields to be set" and "Fields that will be null/default (not provided)" for full visibility.
- When `source_case_key` is used, shows source attribution and any cross-project file transfer results.
- Local `file_path` attachments show file size and pending upload status.

**Example Prompts:**

- "Create a test case 'Verify login with valid credentials' in suite 17470 for project MCP"
- "Create a test case with priority High and 3 steps in suite 491"
- "Create a test case in MCP suite 20421 using source_case_key MCP-123 but override priority to Low"

### `adv_scaffold_test_case` *(v9.2.7)*

**Description:** Guided best-practice wizard to author a NEW test case. On clients that support form elicitation (e.g. Claude Code, Cursor) it presents an interactive questionnaire; on clients without elicitation (e.g. Claude Desktop) it returns a conversational questionnaire that finishes through `adv_create_test_case`. Automatically performs a warn-only similarity check against the target + root suite and offers to reuse the closest match, then runs an **advisory** rules-based quality pre-check (using the same rules as `adv_validate_test_case`) before creation and the authoritative quality review after creation. The pre-check never blocks. Created cases are always forced to `draft=true`. There is no default project — it is always chosen explicitly (first question). Also available as the alias `adv_create_test_case_wizard`, and via the `scaffold-test-case` / `create-test-case-wizard` prompts.

**Parameters:**


| Parameter        | Type   | Required | Description                                                                                     |
| ---------------- | ------ | -------- | ----------------------------------------------------------------------------------------------- |
| `project`        | string |          | Target Zebrunner project key or `projectAliases` short name (e.g. `PROJ1`). Asked if omitted (wizard picker uses keys from local config).       |
| `test_suite_id`  | number |          | Target test suite id. If omitted, wizard shows Latest + recent named suites + search. Numeric ids still accepted. |

**Behavior:**

- Detects `clientCapabilities.elicitation.form`; runs the native form wizard when available, else the conversational fallback.
- Wizard steps: target (project/suite) → basics (title, feature area, priority, automation state, **test case language**) → context (preconditions, steps, optional source case) → similarity warning → advisory quality pre-check → final confirm.
- **Form 0 project picker:** when `project` is omitted, the wizard can show a dropdown of deduplicated project keys from `projectAliases` in `zebrunner-config.json`, plus **Other (enter project key)**. The conversational fallback lists the same keys (and may mention configured short names in descriptions). Passing a short name in `project` resolves via `projectAliases` at runtime.
- **Form 0 suite picker:** when `test_suite_id` is omitted, the wizard fetches suites for the selected project and shows **Latest available** (most recently modified), a shortlist of recently modified suites by hierarchy path/name, and **Other (search or enter suite ID)**. Passing `test_suite_id` skips the picker entirely. API failure or an empty suite list falls back to a numeric id prompt.
- Test case language defaults to **Gherkin** (Given/When/Then, one step per line); **Plain steps** (`action => expected result`) is the alternative. This affects only the wizard; `adv_create_test_case` and other tools keep plain steps.
- Similarity is warn-only and never blocks; choosing "reuse" suggests `adv_create_test_case` with `source_case_key` of the closest match.
- The quality pre-check validates the in-memory draft (before creation) against `test_case_review_rules.md` / `test_case_analysis_checkpoints.md`; findings are surfaced in the confirmation but never block. The conversational fallback mirrors this with an equivalent checklist and always finishes with `review: true`.

**Example Prompts:**

- "Scaffold a new test case in project PROJ1 suite 20421"
- "Help me write a new feature test case following best practices"
- "Open the create-test-case wizard for PROJ1 so I can write a new case step by step" (alias `adv_create_test_case_wizard`)
- "Use the test case creation wizard to add a new case to PROJ1 suite 20421"
- "Scaffold a new login test case for PROJ1 and keep the steps in Gherkin" (default language)

### `adv_create_test_case_wizard` *(v9.2.7 — alias)*

**Description:** Deprecated-alias registration of the same handler as **`adv_scaffold_test_case`**. Prefer `adv_scaffold_test_case` in new prompts; use this name only when matching legacy evals or user wording. MCP prompts: `scaffold-test-case`, `create-test-case-wizard`.

**Example Prompts:**

- Same as [`adv_scaffold_test_case`](#adv_scaffold_test_case) — e.g. "Open the create-test-case wizard for PROJ1"

### `adv_update_test_case`

**Description:** Partially update an existing Test Case by numeric ID or string key (PATCH). Only provided fields are updated. Accepts `{file_path}` in attachments for local file upload.

**Parameters:**


| Parameter          | Type               | Required | Description                                                                  |
| ------------------ | ------------------ | -------- | ---------------------------------------------------------------------------- |
| `project_key`      | string             | *        | Project key. Provide this or `project_id`.                                   |
| `project_id`       | number             | *        | Numeric project ID.                                                          |
| `identifier`       | number or string   | yes      | Numeric ID or string key (e.g., 'MCP-42').                                   |
| `title`            | string             |          | New title.                                                                   |
| `test_suite_id`    | number             |          | Move to a different suite.                                                   |
| `description`      | string             |          | New description.                                                             |
| `priority`         | `{id}` or `{name}` |          | New priority.                                                                |
| `automation_state` | `{id}` or `{name}` |          | New automation state.                                                        |
| `steps`            | array              |          | ATOMIC: replaces ALL existing steps. Step attachments support `{file_path}`. |
| `requirements`     | array              |          | ATOMIC: replaces ALL existing requirements.                                  |
| `custom_field`     | object             |          | Only specified keys are updated.                                             |
| `attachments`      | array              |          | File references: `{fileUuid}` or `{file_path}` for local files.              |
| `dry_run`          | boolean            |          | Raw payload inspection.                                                      |
| `confirm`          | boolean            |          | Must be true to execute.                                                     |


**Example Prompts:**

- "Update test case MCP-42 title to 'Verify login with SSO'"
- "Change automation state to 'Automated' for test case 12345 in project android"
- "Move test case MCP-100 to suite 18824"
- "Attach /Users/me/screenshot.png to test case MCP-42"

### `adv_manage_test_run`

**Description:** Create, update, or add test cases to a Zebrunner Test Run. Requires Engineer role or higher. Discover valid values with `adv_get_test_run_environments`, `adv_get_test_run_configuration_groups`, and `adv_get_test_run_result_statuses` (env catalog also via MCP resource `zebrunner://projects/{project_key}/environments`). On create/update, Public API `environment` must be `{ name }` or `{ id }`; legacy `{ key }` is accepted and resolved case-insensitively against `GET /environments` when possible. `configurations` sets Build/Platform badges; on **update**, the list is atomic (replaces all).

**Actions:**


| Action      | Description                                                                                                                                            |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `create`    | Create a new (empty) test run. Requires `title`. Returns 201 with created run.                                                                         |
| `update`    | Partial update (PATCH) of an existing test run. Only provided fields change. WARNING: `configurations` is atomic — replaces all existing. Returns 200. |
| `add_cases` | Add test cases to an existing run by keys, suite IDs, or all project cases. Returns 204 No Content.                                                    |


**Parameters:**


| Parameter                       | Type                                    | Required         | Description                                                                      |
| ------------------------------- | --------------------------------------- | ---------------- | -------------------------------------------------------------------------------- |
| `action`                        | `"create"` / `"update"` / `"add_cases"` | yes              | Action to perform.                                                               |
| `project_key`                   | string                                  | *                | Project key (e.g., 'MCP'). Provide this or `project_id`.                         |
| `project_id`                    | number                                  | *                | Numeric project ID.                                                              |
| `test_run_id`                   | number                                  | update/add_cases | Test Run ID. Required for update and add_cases.                                  |
| `title`                         | string                                  | create           | Test run title (1-255 chars). Required for create.                               |
| `description`                   | string                                  |                  | Test run description (max 10,000 chars).                                         |
| `milestone`                     | `{id}` or `{name}`                      |                  | Milestone reference. Use `adv_get_project_milestones` or resource `project_milestones`. |
| `environment`                   | `{id}` or `{name}`; legacy `{key}`      |                  | Public API uses `name` or `id` (e.g. `{ name: "PRODUCTION" }`). Legacy `{ key }` is sent as `{ name }` with the same string. |
| `configurations`                | array                                   |                  | Configuration group/option pairs. ATOMIC on update — replaces all. Max 100.      |
| `requirements`                  | array                                   |                  | JIRA or AZURE_DEVOPS requirement references.                                     |
| `test_case_keys`                | string[]                                | add_cases        | Test case keys to add (e.g., `["MCP-82"]`).                                      |
| `test_suite_ids`                | array                                   | add_cases        | Suites to add with `{id, selectionMode}`.                                        |
| `all_project_test_cases`        | boolean                                 | add_cases        | If true, adds ALL project test cases.                                            |
| `skip_errors`                   | boolean                                 |                  | Tolerate non-fatal errors (e.g. unknown environment name). Default: **false** (Zebrunner API). |
| `create_missing_configurations` | boolean                                 |                  | Auto-create missing config groups/options. API default: true.                    |
| `dry_run`                       | boolean                                 |                  | Raw payload inspection.                                                          |
| `confirm`                       | boolean                                 |                  | Must be true to execute.                                                         |


**Example Prompts:**

- "Create a test run called 'Sprint 42 Regression' in project MCP"
- "Create test run 'Release smoke' in MFPIOS with environment RELEASE and Build 26.19.0"
- "Create a test run 'Browser Matrix' with configurations Browser:Chrome and Browser:Firefox in project MCP"
- "Update test run 123 in project MCP to set the milestone to 'Release 3.0'"
- "Add test cases MCP-1, MCP-2, MCP-3 to test run 123 in project MCP"
- "Add all test cases from suite 456 to test run 123 in project MCP"

### `adv_import_launch_results_to_test_run`

**Description:** Import automation launch results into a TCM Test Run. Bridges the Reporting API (launches/tests) to the Public API (test runs/test cases). Reads test results from a launch, maps test case keys and statuses, and imports them via the `:import` endpoint. Does **not** set test-run `environment` or `configurations` (Build/Platform) — use `adv_manage_test_run` with action `update` if those badges are missing.

**Parameters:**


| Parameter                | Type                       | Required | Description                                                  |
| ------------------------ | -------------------------- | -------- | ------------------------------------------------------------ |
| `project_key`            | string                     | *        | Project key. Provide this or `project_id`.                   |
| `project_id`             | number                     | *        | Numeric project ID.                                          |
| `test_run_id`            | number                     | yes      | TCM Test Run ID to import results into.                      |
| `launch_id`              | number                     | yes      | Reporting API Launch ID to pull results from.                |
| `test_case_keys`         | string[]                   |          | Filter: only import these test case keys. Omit for all.      |
| `status_mapping`         | object                     |          | Custom status overrides (e.g., `{ "ABORTED": "Skipped" }`).  |
| `execution_type`         | `"MANUAL"` / `"AUTOMATED"` |          | Execution type for results. Default: AUTOMATED.              |
| `add_missing_test_cases` | boolean                    |          | Auto-add test cases not in the run. Default: false (safety). |
| `skip_errors`            | boolean                    |          | Tolerate non-fatal errors. Default: true.                    |
| `include_details`        | boolean                    |          | Carry over test error messages. Default: true.               |
| `dry_run`                | boolean                    |          | Raw payload inspection.                                      |
| `confirm`                | boolean                    |          | Must be true to execute.                                     |


**Default Status Mapping:** PASSED→Passed, FAILED→Failed, SKIPPED→Skipped, ABORTED→Blocked. Tests with IN_PROGRESS status are skipped.

**Example Prompts:**

- "Import results from launch 98765 into test run 123 for project MCP"
- "Import only MCP-82 and MCP-83 results from launch 98765 to test run 123"
- "Sync launch 45000 results to test run 789 in project MCP, map ABORTED to Skipped"

## Launch mutations & instance configuration

Tools and prompts below honor optional blocks in **[zebrunner-config.json](zebrunner-config.json)** (or `ZEBRUNNER_CONFIG_JSON`). Customize per deployment; defaults in the repo target PROJ Jenkins automation.

| Block | Tool / prompt | When it applies |
|-------|---------------|-----------------|
| `localeTestRunRules` | `adv_start_launch` | Preview only; project in `projectKeys` and locale ≠ `en_US` |
| `relaunchFailures` | `/relaunch-regression-failures`, `adv_rerun_launch_failures` (via prompt) | Launch name exclusions + batch cap in prompt text |

**Non-PROJ deployments:** set `localeTestRunRules.enabled: false` and adjust `relaunchFailures.excludeLaunchNamePatterns`. `/feature-scoped-launch` resolves Jenkins `suite_path` from user input or recent launches — no config required.

Details: [README — Project-specific automation rules](README.md#project-specific-automation-rules-localetestrunrules--relaunchfailures) · [RESOURCES_AND_PROMPTS.md](docs/RESOURCES_AND_PROMPTS.md#project-specific-automation-configuration)

---

### `adv_rerun_launch_failures`

**Description:** Rerun failed/aborted tests for one or more automation launches via the Reporting API. Triggers real CI/automation reruns. Single mode: provide `launch_id`. Batch mode: omit `launch_id` and optionally filter by `milestone` or `query`; capped by `max_launches` (default 10).

**Parameters:**


| Parameter | Type | Required | Description |
| --------- | ---- | -------- | ----------- |
| `project` | string / number | yes | Zebrunner project key, configured `projectAliases` short name, or numeric ID (e.g. `MCP`, `PROJ1`) |
| `launch_id` | number | | Single launch mode — Reporting API launch ID |
| `milestone` | string | | Batch filter by milestone name |
| `query` | string | | Batch filter by build number or launch name |
| `max_launches` | number | | Batch safety cap (default 10, max 50) |
| `min_failed` | number | | Min failed+aborted count to qualify (default 1) |
| `skip_errors` | boolean | | Continue batch if one launch fails (default true) |
| `dry_run` | boolean | | Show targets and API URLs without POST |
| `confirm` | boolean | | Must be true to execute |
| `confirmation_token` | string | | Token from preview step |


**Permissions:** Requires IAM permission `reporting:test-runs:rerun` on the Zebrunner token.

**Example Prompts:**

- "Rerun failures for launch 132522 in project MCP"
- "Rerun failed tests for the latest 5 launches in milestone 26.19.0 for android"
- "Preview which launches in project android have failures and can be rerun"

**Related MCP prompt:** Use `/relaunch-regression-failures` for full regression rerun workflows — discovers failed launches by milestone/build or last 7 days, applies `relaunchFailures.excludeLaunchNamePatterns` from zebrunner-config.json, and orchestrates preview/confirm batch reruns across platforms.

### `adv_start_launch`

**Description:** Trigger Zebrunner **Build Now** (Jenkins integration only) — start a new automation launch via Reporting API `job/parameters` + `job:build`. **Does NOT work with Launch Launchers.** Resolves a template launch by `launch_id`, launch name query, and/or `suite_path`; merges validated parameter overrides; preview/confirm before triggering CI.

**Integration requirement:** Project must use Zebrunner Jenkins integration with Build Now. Launch Launchers are not supported by this tool.

**Instance configuration (`localeTestRunRules`):** When enabled and the resolved project key is listed in `projectKeys`, non-`en_US` locale previews warn and may auto-merge `NOT_TAGS` exclusions for suites in `enUsOnlyFeatureSuites`. See [zebrunner-config.json](zebrunner-config.json) and [README](README.md#project-specific-automation-rules-localetestrunrules--relaunchfailures).

**Related MCP prompt:** Use `/feature-scoped-launch` to find tests by feature keyword, build `test_run_rules` TAGS filters per root suite, and preview/trigger Build Now (suite_path resolved from args, past launches, or user input).

**Parameters:**


| Parameter | Type | Required | Description |
| --------- | ---- | -------- | ----------- |
| `project` | string / number | yes | Zebrunner project key, configured `projectAliases` short name, or numeric ID (e.g. `MCP`, `PROJ1`) |
| `launch_id` | number | | Explicit template launch ID |
| `template_query` / `launch_name` | string | | Search past launches by name substring |
| `suite_path` | string | | Match hidden CI `suite` param (e.g. `PROJ/android/critical-flow`) |
| `build` | string | | Build override — use `.*` for latest build |
| `locale` | string | | Locale override — when `localeTestRunRules` is enabled for the project, non-en_US may auto-merge NOT_TAGS exclusions |
| `test_run_rules` | string | | Test run rules override — en_US-only suite exclusions are configured in `zebrunner-config.json` → `localeTestRunRules` |
| `parameters` | object | | Additional overrides (keys must exist in job/parameters) |
| `max_template_search` | number | | Template scan cap (default 20) |
| `dry_run` | boolean | | Show payload without POST |
| `confirm` | boolean | | Must be true to execute |
| `confirmation_token` | string | | Token from preview step |


**Example Prompts:**

- "Start Minimal-Acceptance launch for latest build in project MCP"
- "Build now Critical flow with build .* and locale en_US"
- "Build now regression for locale de_DE when localeTestRunRules is enabled for the project (see zebrunner-config.json)"
- "Preview adv_start_launch for template launch 132452 with test_run_rules PRIORITY=>P0||P1;;"

---

## Test Coverage & Validation

### `adv_get_test_coverage_by_test_case_steps_by_key`

**Description:** Analyze how well automation code implements test case steps.

**Example Prompts:**

- "Analyze coverage for MCP-2107 against this implementation code: [paste code]"
- "Check if test case MCP-1921 is implemented correctly in this code"
- "Validate coverage for MCP-88 with this automation code"

### `adv_get_enhanced_test_coverage_with_rules`

**Description:** Rules-based coverage analysis with framework detection and intelligent validation.

**Example Prompts:**

- "Enhanced coverage analysis for MCP-2107 with framework detection"
- "Analyze MCP-1921 coverage with rules validation"
- "Check test case MCP-88 implementation with enhanced rules"

### `adv_validate_test_case`

**Description:** Quality validation with automated improvement suggestions using intelligent rules.

**Example Prompts:**

- "Validate test case MCP-2107 and suggest improvements"
- "Check quality of test case MCP-1921"
- "Validate MCP-88 and tell me what needs to be improved"

### `adv_improve_test_case`

**Description:** Dedicated tool for improving test case quality with specific suggestions.

**Example Prompts:**

- "Improve test case MCP-2107 with specific suggestions"
- "Help me improve test case MCP-1921"
- "Suggest improvements for MCP-88"

---

## Test Code Generation

### `adv_generate_draft_test_by_key`

**Description:** Generate test automation code with framework detection (Java/Carina, Python/Pytest, etc.).

**Example Prompts:**

- "Generate Java/Carina test for MCP-2107 based on this implementation"
- "Create Python pytest for test case MCP-1921"
- "Generate automation code for MCP-88 using Java and Carina framework"

---

## Duplicate Detection

### `adv_analyze_test_cases_duplicates`

**Description:** Find and group similar test cases by step similarity with configurable threshold.

**Example Prompts:**

- "Analyze suite 17470 for duplicates with 80% similarity threshold"
- "Find duplicate test cases in suite 18697"
- "Check suite 491 for similar test cases"

### `adv_analyze_test_cases_duplicates_semantic`

**Description:** Advanced semantic analysis with LLM-powered step clustering and medoid selection.

**Example Prompts:**

- "Semantic analysis of suite 17470 with step clustering"
- "Find semantically similar test cases in suite 18697 using AI"
- "Analyze suite 491 for duplicates with semantic clustering"

---

## Feature-Based Test Case Aggregation

### `adv_aggregate_test_cases_by_feature`

**Description:** Find ALL test cases related to a specific feature keyword across the entire project. Searches in title, description, preconditions, post-conditions, and test steps (case-insensitive, partial match). Groups results by Root Suite and Feature Suite hierarchy.

**Key Features:**

- Comprehensive search across all test case fields
- Smart grouping by suite hierarchy
- Automatic deduplication
- Ready-to-use automation tags generation
- Multiple output formats

**Parameters:**

- `project_key` (required) - Project key (e.g., 'PROJ1', 'MCP')
- `feature_keyword` (required) - Feature keyword to search for
- `output_format` - Output format: `detailed`, `short` (default), `dto`, `test_run_rules`
- `tags_format` - Tags output: `by_root_suite` (default) or `single_line`
- `max_results` - Maximum test cases to process (default: 500, max: 2000)

**Example Prompts:**

- "Find all test cases related to 'login' feature in project MCP"
- "Aggregate test cases for 'payment' in project PROJ1 with detailed output"
- "Get automation tags for all test cases mentioning 'diary' feature"
- "Show me all 'food search' related test cases grouped by suite"
- "Generate test run rules for 'onboarding' feature"

**Related MCP prompt:** Use `/feature-scoped-launch` for the full workflow — discovery, TAGS filter per root suite, Build Now preview/confirm.

**Output Formats:**

- `short` - Summary view with test case keys and titles (recommended for quick review)
- `detailed` - Full hierarchy with tables and complete information
- `dto` - JSON format for programmatic use
- `test_run_rules` - Ready-to-use TAGS for automation test runs

**Use Cases:**

1. **Feature Testing:** Find all test cases for a feature before release
2. **Test Planning:** Generate automation tags for feature-specific test runs
3. **Gap Analysis:** Identify features with comprehensive test coverage
4. **Regression Testing:** Build targeted test suites based on feature keywords

---

## Test Run Management

### `adv_list_test_runs`

**Description:** Advanced filtering of test runs by date range, status, platform, and more.

**Example Prompts:**

- "Get test runs from last 30 days with status 'FAILED'"
- "Show me test runs from last week for iOS platform"
- "Find test runs from November 2025 that failed"

### `adv_get_test_run_by_id`

**Description:** Get detailed information for a specific test run.

**Example Prompts:**

- "Get details for test run 12345"
- "Show me test run 67890"
- "What happened in test run 54321?"

### `adv_list_test_run_test_cases`

**Description:** Get all test cases associated with a specific test run.

**Example Prompts:**

- "Show me all test cases in test run 12345"
- "List test cases for test run 67890"
- "What test cases were in test run 54321?"

### `adv_get_test_run_environments`

**Description:** List environments configured for a project (`GET /environments`). Use returned `name` or `id` in `adv_manage_test_run` create/update. Legacy `{ key }` on manage_test_run is still accepted and resolved case-insensitively against this list when possible. Same data via MCP resource `zebrunner://projects/{project_key}/environments`.

**Example Prompts:**

- "What environments exist for project MFPIOS?"
- "List test run environments for android"
- "Show PRODUCTION / RELEASE env ids for MCP"

### `adv_get_test_run_result_statuses`

**Description:** Get available result statuses configured for a project.

**Example Prompts:**

- "What result statuses are configured for project MCP?"
- "Show me available test run statuses"
- "List result statuses for MCP"

### `adv_get_test_run_configuration_groups`

**Description:** Get configuration options and groups for test runs.

**Example Prompts:**

- "Show me configuration groups for project MCP"
- "What test run configurations are available?"
- "List configuration groups"

---

## Platform & Results Analysis

### `adv_get_platform_results_by_period`

**Description:** Get aggregated test results, pass rate, and statistics for a project over a time period (last 7 days, last 30 days, etc.). Returns total passed/failed/skipped/aborted counts and pass rate percentage. Use this when asked for "results", "pass rate", "test statistics", or "results for last N days". Accepts any Zebrunner project key (e.g. `DEF`, `MCP`, `PROJ1`).

**Pass-rate views (v9.2.4):** `view` selects the dashboard widget template:

| `view` | Template | Dashboard widget |
|--------|----------|------------------|
| `pie` (default) | 8 | Pass rate pie |
| `line` | 5 | Daily pass/fail trend |
| `bar` | 3 | Pass rate by group (default `group_by: PRIORITY`) |
| `calendar` | 90 | Calendar heatmap (`passed_value_threshold`, default 75) |
| `pie_line` | 17 | Pie + daily trend combo |
| `summary` | 14 | Grouped table (default `group_by: BUILD`) |

Omitting `view` preserves pre-v9.2.4 behavior (template 8 pie, `period` default `Last 7 Days`).

**Supported Periods (Input):**

- **Preset (default):** Today, Last 24 Hours, Week, Last 7 Days, Last 14 Days, Month, Last 30 Days, Quarter, Last 90 Days, Year, Last 365 Days, Total — via `period` when `period_mode` is `preset` (default).
- **Absolute:** `period_mode: absolute` + `period_start_date` / `period_end_date` (YYYY-MM-DD).
- **Dynamic:** `period_mode: dynamic` + structured `period_dynamic_from_*` / `period_dynamic_to_*` (anchors: `START_OF_MONTH`, `END_OF_WEEK`, `TODAY`, etc.) **or** raw `period_start_expression` / `period_end_expression`.

**Note:** Chart titles use Zebrunner's resolved date-range label from widget response when available.

**Example Prompts:**

- "Get results for MCP during last 7 days"
- "Show pass rate for MCP"
- "Show me Android test results from last week"
- "Get platform results for last 30 days"
- "Pass rate bar chart by priority for Android over the last 14 days" (`view: bar`)
- "Daily pass/fail line trend for iOS over the last 14 days" (`view: line`)
- "Pass rate calendar heatmap for Web in 2026 Q2 with 75% threshold" (`view: calendar`)
- "Tests summary table grouped by build for MCP last 7 days" (`view: summary`)

**Widget template:** 8 (pie), 3, 5, 14, 17, 90 — see [docs/TEST_PROMPTS.md](docs/TEST_PROMPTS.md) §18.

### `adv_get_top_bugs`

**Description:** Get most frequent defects/bugs from test executions.

**Supported Periods (Input):**

- **Preset (default):** Today, Last 24 Hours, Week, Last 7 Days, Last 14 Days, Month, Last 30 Days, Quarter, Last 90 Days, Year, Last 365 Days, Total — via `period` when `period_mode` is `preset` (default).
- **Absolute:** `period_mode: absolute` + `period_start_date` / `period_end_date` (YYYY-MM-DD).
- **Dynamic:** `period_mode: dynamic` + structured `period_dynamic_from_*` / `period_dynamic_to_*` (anchors: `START_OF_MONTH`, `END_OF_WEEK`, `TODAY`, etc.) **or** raw `period_start_expression` / `period_end_expression`.

**Note:** Chart titles use Zebrunner's resolved date-range label from widget response when available.

**Example Prompts:**

- "Show me top 10 bugs from last week"
- "What are the most common bugs?"
- "Get top bugs from last 30 days"

### `adv_get_bug_review`

**Description:** Get comprehensive bug review with detailed failure information, defect tracking, reproduction dates, and **automatic failure detail fetching** for single-call analysis.

**Key Features:**

- Detailed bug review with failure analysis
- Defect tracking with Jira/issue tracker links
- Historical data (first seen and last reproduction dates)
- Configurable time periods — preset, absolute (ISO dates), or dynamic (relative expressions)
- Multiple output formats (detailed, summary, json)
- **NEW: Automatic failure detail fetching** - No need for separate calls
- **NEW: Priority analysis** - Bugs categorized as Critical/High/Medium/Low
- **NEW: Trend analysis** - Recently introduced, long-standing, frequently reproduced
- **NEW: Recommendations section** - Actionable insights

**Note:** Periods are passed through as-is. If a widget does not support a period, the API will return an error.

**New Parameters:**

- `include_failure_details` (boolean, default: false) - When true, automatically fetches detailed failure info for each bug
- `failure_detail_level` ('none' | 'summary' | 'full', default: 'summary') - Level of detail to fetch
- `max_details_limit` (number, default: 30, max: 50) - Max bugs to fetch details for

**Example Prompts:**

- "Show me detailed bug review for last 7 days"
- "Get bug review for Android project from last 14 days with failure details"
- "Show me top 10 bugs with full failure analysis for iOS"
- "Give me a comprehensive bug analysis for IOS with priority breakdown"
- `{ project: "ios", period: "Last 7 Days", limit: 10, include_failure_details: true, failure_detail_level: "full" }`

### `adv_get_bug_failure_info`

**Description:** Get comprehensive failure information for a specific bug/hashcode, including high-level failure summary and detailed list of affected test runs. This tool combines data from multiple SQL widgets to provide complete failure analysis. **v9.4.5:** `include_artifacts: true` adds a compact artifact summary for up to 5 affected tests (one lookup each, default off).

**Key Features:**

- Combines failure info (templateId: 6) and failure details (templateId: 10)
- Shows error/stability information
- Lists all affected test runs with links
- Includes defect associations for each failure
- Multiple output formats (detailed, summary, json)
- Requires dashboardId and hashcode from bug review

**Note:** Periods are passed through as-is. If a widget does not support a period, the API will return an error.

**Example Prompts:**

- "Get failure info for hashcode 1051677506 on dashboard 99"
- "Show me detailed failures for this bug hashcode"
- "Analyze failure information for hashcode X from last 14 days"
- "Give me a summary of test runs affected by this failure"

**Usage Note:** The dashboardId and hashcode can be obtained from the `adv_get_bug_review` tool output. Each bug in the review includes these identifiers in the failure link.

### `adv_get_test_case_distribution_by_field`

**Description:** Pie-chart distribution of test cases by a TCM field (automation state, priority, custom field, etc.) using the dashboard widget API (template **37780**). Matches the Zebrunner UI widget **TEST CASES DISTRIBUTION BY FIELD**.

**Key Features:**

- Resolves field by display name via fields-layout, or by `system_field` / `custom_field_id`
- Optional suite filter: flat `test_suite_ids` and/or expanded `root_suite_ids`
- Returns counts with computed percentages; optional pie chart (`chart=png|html|text`)

**When to use vs other tools:**

| Need | Tool |
|------|------|
| Dashboard pie by field + suites | **This tool** |
| Paginated case list by automation state | `adv_get_test_case_by_filter` / `adv_get_test_cases_by_automation_state` |
| Coverage report automation breakdown | `adv_generate_report` → `coverage` |

**Example Prompts:**

- "Show test case distribution by automation state for project MCP"
- "Pie chart of cases by Priority in MCP"
- `{ project: "MCP", system_field: "AUTOMATION_STATE", format: "json" }`

**Notes (v9.3.1 / v9.4.1):** `system_field: MANUAL_ONLY` and **`CASE_STATUS`** resolve to layout `customFieldId` on tenants where those labels are custom fields (avoids widget HTTP 500).

### `adv_find_field_history_changes` *(v9.4.0)*

**Description:** Find test cases whose **TCM audit history** matches a field transition in a date range (e.g. Manual Only **Yes → No** in the last 60 days). Scans cases internally; returns compact `{ key, timestamp, oldValue, newValue, concurrentChanges }` — not full case payloads. Field names/aliases align with [`adv_get_test_case_distribution_by_field`](#adv_get_test_case_distribution_by_field).

**Key parameters:** `project_key`, `field`, optional `from_value` / `to_value`, `changed_after` / `changed_before`, optional `suite_id` or `root_suite_id` scope, `index_mode` (`auto` | `scan` | `index`, v9.4.1), `max_results`, `max_cases_to_scan`, `history_limit` (TCM paginates `/changes` at 20/page internally).

**When to use vs other tools:**

| Need | Tool |
|------|------|
| Project-wide transition search | **This tool** (build index first on large projects) |
| History on cases you already have | `adv_get_test_case_by_key` + `include_history` |
| Current field value filter | `adv_get_test_cases_advanced` + `field_path` |

**Example Prompts:**

- "Which MCP test cases had Manual Only change from Yes to No since 2026-01-01?"
- "Find automation state transitions to Semi-Automated in root suite 66 last quarter"
- `{ project_key: "PROJ1", field: "Manual Only", from_value: "Yes", to_value: "No", index_mode: "auto" }`

**Related:** [`adv_build_field_history_index`](#adv_build_field_history_index); CLI `npm run history-index:build -- <project_key>`.

### `adv_build_field_history_index` *(v9.4.1)*

**Description:** Build or refresh a **local** TCM history index for a project (`~/.mcp-zebrunner/history-index/<projectKey>/`). Run in batches until `complete: true`; then `adv_find_field_history_changes` with `index_mode: auto` (default) answers in milliseconds instead of live `/changes` scans.

**Key parameters:** `project_key`, `max_cases_per_batch` (default 150), `continue_build`, `force_refresh`, `history_limit`, `history_concurrency`.

**Example Prompts:**

- "Build the field history index for project MCP"
- "Continue indexing PROJ1 history — last batch was incomplete"
- After index is complete: "Scan index for Manual Only Yes→No changes in the last 90 days" (via find tool)

### `adv_get_tcm_case_analytics` *(v9.2.4 — TCM widgets 37777–37779)*

**Modes:** `net_change` | `created_by_user` | `updated_by_user`

| Mode | Template | TCM systemName |
|------|----------|----------------|
| `net_change` | 37777 | `test-cases-net-change` |
| `updated_by_user` | 37778 | `test-cases-updated-by-user` |
| `created_by_user` | 37779 | `test-cases-created-by-user` |

**Example Prompts:**

- "Show TCM net case change for project MCP over the last 90 days grouped by week"
- "Who created the most test cases on MCP in the last 30 days?"
- "Who updated the most test cases on Android in the last 30 days?"
- `{ project: "MCP", mode: "net_change", period: "Last 90 Days", grouping_period: "Week" }`

**Do not confuse with:** `adv_get_test_case_distribution_by_field` (template 37780 field pie).

### `adv_get_failure_analytics` *(v9.2.4 — templates 40112, 55991, 57086)*

**Modes:** `tag_distribution` | `tags_by_maintainer` | `jira_by_maintainer`

| Mode | Template |
|------|----------|
| `tag_distribution` | 40112 |
| `tags_by_maintainer` | 55991 |
| `jira_by_maintainer` | 57086 |

**Example Prompts:**

- "Failure tag distribution pie for Android in the last 24 hours"
- "Cross-tab of failure tags and maintainers for iOS today"
- "Map Jira issues to maintainers by failure count on Web for the last 14 days"

**Do not confuse with:** `adv_get_top_bugs` (template 4 top defects).

### `adv_get_execution_analytics` *(v9.2.4 — templates 1, 131, 57085, 16)*

**Modes:** `roi` | `duration_trend` | `launch_duration` | `stability_table`

| Mode | Template |
|------|----------|
| `roi` | 1 |
| `duration_trend` | 131 |
| `launch_duration` | 57085 |
| `stability_table` | 16 |

**Example Prompts:**

- "Execution ROI for Android over the last 7 days"
- "Daily execution duration trend for MCP last week"
- "Launch duration for suite Regression on iOS this quarter"
- "Tests below 99% stability on Web in the last 24 hours"

**Do not confuse with:** `adv_find_flaky_tests` (stability_table) or `adv_analyze_regression_runtime` (duration/ROI widgets).

### `adv_get_test_authoring_trend` *(v9.2.5 — TAM template 7)*

**Description:** Daily/weekly/monthly count of test cases created over time (`CREATED_AT` × `AMOUNT`). Matches dashboard widget **TEST CASES DEVELOPMENT TREND**.

**Example Prompts:**

- "How many test cases were created per day on MCP over the last 14 days?"
- "Test case authoring velocity for Android this quarter by week"
- `{ project: "MCP", period: "Last 14 Days", grouping_period: "DAY" }`

**Do not confuse with:** `adv_get_tcm_case_analytics` `net_change` (TCM widget 37777) or `adv_get_test_case_distribution_by_field` (field pie 37780).

### `adv_get_project_milestones`

**Description:** Get all milestones configured for a project. Read-only: this server cannot create milestones or assign launches to them; use the official Zebrunner MCP (`create_milestone`, `assign_launches_to_milestone`).

**Example Prompts:**

- "Get all milestones for project MCP"
- "Show me available milestones"
- "List milestones for MCP"

---

## Universal Report Generator

### `adv_generate_report`

**Description:** Universal report generator that supports 6 report types. Can generate a single report or combine multiple in one call. Replaces the former `generate_quality_dashboard` tool (use `report_types: ["quality_dashboard"]` for equivalent behavior).

**Parameters:**


| Parameter                | Type                      | Description                                                                                                      |
| ------------------------ | ------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `report_types`           | `string[]`                | Report type(s) to generate (required). See report types below.                                                   |
| `projects`               | `string[]`                | Zebrunner project keys or configured `projectAliases` names (e.g., `["PROJ1", "PROJ2", "MCP"]`)                  |
| `period`                 | `string`                  | Preset time period for flaky/milestones and widget legs when `widget_period_mode` omitted (e.g., `"Last 30 Days"`) |
| `widget_period_mode`     | `preset\|absolute\|dynamic?` | Widget SQL period for **pass_rate/bugs only** (does not affect flaky/runtime) |
| `widget_period_start_date` / `widget_period_end_date` | `string?` | Absolute widget window (YYYY-MM-DD) |
| `widget_period_*_expression` / `widget_period_dynamic_*` | various | Dynamic widget window — see widget tools |
| `milestone`              | `string?`                 | Optional milestone filter                                                                                        |
| `top_bugs_limit`         | `number?`                 | Top bugs count for `quality_dashboard` / `executive_dashboard` (default: 10)                                     |
| `sections`               | `string[]?`               | Sections for `quality_dashboard`: `pass_rate`, `runtime`, `coverage`, `bugs`, `milestones`, `flaky`              |
| `targets`                | `Record<string, number>?` | Pass rate targets per project key (e.g., `{"PROJ1": 90, "PROJ2": 65}`)                                           |
| `exclude_suite_patterns` | `string[]?`               | Suite patterns to exclude from TOTAL REGRESSION in `coverage` report (e.g., `["MA", "Critical", "Performance"]`) |
| `previous_milestone`     | `string?`                 | Baseline milestone for delta comparison in `runtime_efficiency` / `release_readiness`                            |


**Report Types:**

1. `**quality_dashboard`** — Full HTML dashboard + Markdown with 6 panels: pass rate (target comparison + known-issue exclusion), runtime (WRI, Short/Medium/Long), coverage, top bugs, milestones, flaky tests. Returns HTML + PNG charts.
2. `**coverage**` — Per-suite test coverage table for each platform. Shows Implemented, Manual Only, Deprecated, Total, Coverage %. Includes TOTAL and TOTAL REGRESSION summary rows (regression excludes suites matching `exclude_suite_patterns`). Handles "Manual Only" as both automation state and custom field.
3. `**pass_rate**` — Per-platform pass rate metrics with total executed, passed, failed, known issues, pass rate, pass rate excluding known issues, and target comparison with status indicators. Returns Markdown + PNG chart.
4. `**runtime_efficiency**` — Regression runtime metrics per platform with WRI, duration distribution, avg runtime per test/test case. When `previous_milestone` is provided, calculates deltas and flags suites with >20% degradation. Returns Markdown + PNG chart.
5. `**executive_dashboard**` — Standup-ready combined report: pass rate + runtime + top 5 bugs + coverage + flaky tests. Returns Markdown + PNG charts + HTML dashboard.
6. `**release_readiness**` — Go/No-Go assessment per platform. Evaluates: pass rate vs target, unresolved failures, runtime efficiency delta, automation coverage, top defects. Each check gets PASS/FAIL/WARN status. Returns structured Markdown with overall recommendation.

**Example Prompts:**

- "Generate a quality dashboard for Android and iOS for the last 30 days"
- "Build a test coverage report for all three platforms"
- "Show pass rate for Android, iOS, and Web for milestone 25.40.0"
- "Compare runtime efficiency for Android between milestone 25.40.0 and 25.39.0"
- "Generate an executive dashboard for all platforms this quarter"
- "Assess release readiness for Android on milestone 25.40.0 vs previous 25.39.0"
- "Generate coverage and pass rate reports together for all platforms"

---

## Project Discovery

### `adv_get_available_projects`

**Description:** Discover all projects you have access to in Zebrunner.

**Example Prompts:**

- "What projects can I access?"
- "Show me all available projects"
- "List all projects I have access to"

### `adv_test_reporting_connection`

**Description:** Test API connectivity and authentication with Zebrunner Reporting API.

**Example Prompts:**

- "Test my connection to Zebrunner"
- "Check if I can connect to Zebrunner reporting"
- "Verify my Zebrunner API access"

### `adv_about_mcp_tools`

**Description:** Discover and understand Zebrunner MCP capabilities — tools, prompts, resources, and session metrics.

**Key Features:**

- Summary mode for all registered tools (with prompt/resource counts)
- Detail mode for a single tool by name
- Prompts catalog: all `/` workflow commands grouped by category
- Resources catalog: all `@` reference data (static and template)
- Metrics mode: per-tool session stats (call count, durations, response size, errors, **format/detail breakdown**)
- Routing mode: official vs Advanced MCP tool diff
- MCP version displayed in all mode outputs

**Parameters:**

- `mode`: `summary` | `tool` | `prompts` | `resources` | `metrics` | `routing` (default: `summary`)
- `tool_name`: required when `mode = tool`
- `include_examples`: boolean (default: true)
- `include_token_estimates`: boolean (default: true)
- `include_role_benefits`: boolean (default: true)
- `metrics_breakdown`: boolean (default: true when `mode=metrics`) — per-tool format/detail table
- `metrics_reset`: boolean (default: false) — clear session stats after metrics report
- `include_call_metrics`: boolean (optional, on **any** tool) — append `_mcp_metrics` footer to that response; also set `MCP_INLINE_METRICS=true` server-wide

**Example Prompts:**

- "Using Zebrunner MCP make a summary of all tools with examples"
- "Using Zebrunner MCP give info for tool adv_analyze_test_execution_video with examples"
- "Show detailed info for adv_get_bug_review including token usage estimation"
- "What prompts are available in Zebrunner MCP?"
- "What MCP resources are available?"
- "Show me tool usage metrics for this session"

---

## 💡 Tips for Using Tools

### Natural Language Flexibility

All tools support natural language queries. Claude will automatically:

- Extract parameters from your question
- Choose the right tool
- Format the output appropriately

### Combining Tools

You can chain multiple tools in conversation:

```
"Get execution history for test 5478492, then analyze the current failure and compare with last passed run"
```

Claude will:

1. Call `adv_get_test_execution_history`
2. Call `adv_analyze_test_failure` with comparison enabled
3. Combine results into comprehensive analysis

### URL-Based Analysis

Many tools support direct URL input from Zebrunner UI:

```
"Analyze https://your-workspace.zebrunner.com/projects/MCP/automation-launches/120906/tests/5455325"
```

Claude automatically extracts:

- Project key: MCP
- Launch ID: 120906
- Test ID: 5455325

### Output Formats

Most tools support multiple output formats:

- `string` (markdown) - Human-readable, default
- `json` - Structured data
- `dto` - Detailed structured object
- `jira` - Ready-to-paste Jira tickets

Specify format in your request:

```
"Analyze test failure 5451420 in jira format"
```

### Filtering and Pagination

For large datasets, you can specify filters and limits:

```
"Get test cases from suite 17470, limit to 20, only manual tests"
"Show me first 50 test cases created after 2025-01-01"
```

---

## 🎯 Common Workflows

### Investigating Test Failure

```
1. "Show execution history for test 5478492"
   → See if test was stable before
   
2. "Analyze test 5478492 and compare with last passed execution"
   → Identify what changed
   
3. "Analyze video for test 5478492"
   → Visual verification of failure
```

### Launch Failure Analysis

```
1. "Analyze all failures in launch 120906"
   → Get executive summary and patterns
   
2. "Show me execution history for the most unstable tests"
   → Identify consistently failing tests
   
3. "Generate Jira tickets for failures in launch 120906 in jira format"
   → Create tickets for investigation
```

### Test Case Quality Review

```
1. "Get test case MCP-2107 details"
   → Review test case
   
2. "Validate test case MCP-2107 and suggest improvements"
   → Get quality assessment
   
3. "Check coverage for MCP-2107 against this code: [paste]"
   → Verify implementation
```

### Duplicate Detection

```
1. "Analyze suite 17470 for duplicates with 80% similarity"
   → Find potential duplicates
   
2. "Semantic analysis of suite 17470"
   → Advanced duplicate detection
   
3. "Show me test cases in duplicate group 1"
   → Review specific duplicates
```

---

## 📚 Additional Resources

- **Installation Guide:** [INSTALL-GUIDE.md](INSTALL-GUIDE.md)
- **Security Features:** [change-logs.md](change-logs.md#v5100---security-comprehensive-security-hardening-high--medium-severity-fixes)
- **Changelog:** [change-logs.md](change-logs.md)
- **Screenshot Analysis:** [docs/archive/SCREENSHOT_ANALYSIS.md](docs/archive/SCREENSHOT_ANALYSIS.md)

---

**Last Updated:** v9.4.6 — December 2026 (catalog covers **80** `adv_*` tools in `tools.json`)

For the latest features and updates, see [change-logs.md](change-logs.md).