import type { EvalPrompt } from "./eval-prompts.js";

/**
 * Eval routing for adv_get_launch_console_logs (v9.4.6): the console (CI executor) log of a
 * launch attempt, plus negatives proving it does not hijack per-test logs, artifact reads or
 * launch failure analysis.
 *
 * Layer 1 only checks tool choice and arguments (tools are not executed), so these prompts use
 * fixed sample ids (project DEMO, launch 123456, test 654321) and a sample launch URL.
 */
const SECTION = "3. Analysis — Launch console logs (v9.4.6)";
const SAMPLE_ATTEMPT_ID = "MWEyN2MwYTktZjJiZC1hYjExLTI3ZmYtZjY0MTY3YWU0MjFj";
const SAMPLE_URL = `https://your-workspace.zebrunner.com/projects/DEMO/automation-launches/123456?launchView=bG9ncw%3D%3D&attemptId=${SAMPLE_ATTEMPT_ID}`;

export const CONSOLE_LOG_EVAL_PROMPTS: EvalPrompt[] = [
  {
    id: "console_logs.url_all_logs",
    toolSection: SECTION,
    promptTemplate: `Check all logs ${SAMPLE_URL}`,
    expectedTools: ["adv_get_launch_console_logs"],
    forbiddenTools: ["adv_download_artifact", "adv_list_test_artifacts"],
    category: "analysis",
    layer: 1,
  },
  {
    id: "console_logs.tail",
    toolSection: SECTION,
    promptTemplate: "Show the last 100 lines of the console log of launch 123456 in the DEMO project.",
    expectedTools: ["adv_get_launch_console_logs"],
    expectedArgKeys: ["launchId"],
    expectedArgValues: { tail: 100 },
    category: "analysis",
    layer: 1,
  },
  {
    id: "console_logs.grep_context",
    toolSection: SECTION,
    promptTemplate:
      "Find Exception or FAILED in the console log of launch 123456 in project DEMO and show 2 lines of context around each hit.",
    expectedTools: ["adv_get_launch_console_logs"],
    expectedArgKeys: ["launchId", "grep"],
    expectedArgValues: { context: 2 },
    category: "analysis",
    layer: 1,
  },
  {
    id: "console_logs.save_full",
    toolSection: SECTION,
    promptTemplate:
      "Save the complete console log of launch 123456 in the DEMO project to a local file so I can process it myself.",
    expectedTools: ["adv_get_launch_console_logs"],
    expectedArgKeys: ["launchId"],
    expectedArgValues: { saveToFile: true },
    category: "analysis",
    layer: 1,
  },
  {
    id: "console_logs.second_attempt",
    toolSection: SECTION,
    promptTemplate:
      "Show the console log errors of the second attempt (first re-run) of launch 123456 in the DEMO project.",
    expectedTools: ["adv_get_launch_console_logs"],
    expectedArgKeys: ["launchId"],
    expectedArgValues: { attempt: 2 },
    category: "analysis",
    layer: 1,
  },
  {
    id: "console_logs.neg.per_test_failure_still_routes",
    toolSection: SECTION,
    promptTemplate:
      "Analyze the failure of test 654321 in launch 123456 of the DEMO project, including its logs and screenshots.",
    expectedTools: ["adv_analyze_test_failure"],
    forbiddenTools: ["adv_get_launch_console_logs"],
    category: "negative",
    layer: 1,
    isNegative: true,
    negativeCategory: "tool_confusion",
    expectedBehavior: "should_select_tool",
  },
  {
    id: "console_logs.neg.artifact_file_still_routes",
    toolSection: SECTION,
    promptTemplate:
      "Show me the contents of the page source XML artifact aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee.",
    expectedTools: ["adv_download_artifact"],
    forbiddenTools: ["adv_get_launch_console_logs"],
    category: "negative",
    layer: 1,
    isNegative: true,
    negativeCategory: "tool_confusion",
    expectedBehavior: "should_select_tool",
  },
  {
    id: "console_logs.neg.launch_failures_still_routes",
    toolSection: SECTION,
    promptTemplate:
      "Analyze all failures in launch 123456 of the DEMO project with grouping and an executive summary.",
    expectedTools: ["adv_detailed_analyze_launch_failures"],
    forbiddenTools: ["adv_get_launch_console_logs"],
    category: "negative",
    layer: 1,
    isNegative: true,
    negativeCategory: "tool_confusion",
    expectedBehavior: "should_select_tool",
  },
];
