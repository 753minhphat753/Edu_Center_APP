import {
  HarnessInfraError,
  launchBrowser,
  startStaticServer
} from "./helpers.mjs";
import { TIER1_TESTS } from "./tier1_features.mjs";
import { TIER2_TESTS } from "./tier2_boundaries.mjs";
import { TIER3_TESTS } from "./tier3_cross_feature.mjs";
import { TIER4_TESTS } from "./tier4_e2e_workflows.mjs";

function parseArgs(argv) {
  const opts = {
    tiers: new Set(),
    json: false,
    headed: false,
    help: false
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--json") {
      opts.json = true;
    } else if (arg === "--headed") {
      opts.headed = true;
    } else if (arg === "--help" || arg === "-h") {
      opts.help = true;
    } else if (arg === "--tier") {
      const next = argv[++i];
      if (!next) throw new HarnessInfraError("Missing value after --tier");
      for (const part of next.split(",")) {
        const n = Number(part.trim());
        if (![1, 2, 3, 4].includes(n)) {
          throw new HarnessInfraError(`Invalid tier "${part}". Must be 1, 2, 3, or 4.`);
        }
        opts.tiers.add(n);
      }
    } else if (arg.startsWith("--tier=")) {
      const val = arg.slice("--tier=".length);
      for (const part of val.split(",")) {
        const n = Number(part.trim());
        if (![1, 2, 3, 4].includes(n)) {
          throw new HarnessInfraError(`Invalid tier "${part}". Must be 1, 2, 3, or 4.`);
        }
        opts.tiers.add(n);
      }
    } else {
      throw new HarnessInfraError(`Unknown CLI option: ${arg}`);
    }
  }

  if (opts.tiers.size === 0) {
    opts.tiers = new Set([1, 2, 3, 4]);
  }
  return opts;
}

function printHelp() {
  console.log(`Learning Platform E2E Runner (Tiers 1-4)
Usage:
  node tests/run_all.mjs [--tier 1|2|3|4] [--json] [--headed] [--help]

Options:
  --tier 1..4   Select tier(s) to run (repeatable or comma-separated, e.g. --tier 1,2)
  --json        Print machine-readable JSON summary to stdout
  --headed      Run browser in headed mode (default: headless)
  --help        Show this help message

Exit codes:
  0  All selected tests passed with 0 console.error and 0 pageerror
  1  One or more app-under-test assertions failed
  2  Harness infrastructure failure (missing playwright-core, browser binary, or server bind error)`);
}

async function main() {
  let opts;
  try {
    opts = parseArgs(process.argv.slice(2));
  } catch (err) {
    console.error(`[INFRA ERROR] ${err.message}`);
    process.exit(2);
  }

  if (opts.help) {
    printHelp();
    process.exit(0);
  }

  const tierMap = {
    1: TIER1_TESTS,
    2: TIER2_TESTS,
    3: TIER3_TESTS,
    4: TIER4_TESTS
  };

  const selectedTests = [];
  for (const t of [1, 2, 3, 4]) {
    if (opts.tiers.has(t)) {
      selectedTests.push(...tierMap[t]);
    }
  }

  let serverHandle = null;
  let browser = null;
  const results = [];
  const startTime = Date.now();

  try {
    serverHandle = await startStaticServer();
    browser = await launchBrowser({ headed: opts.headed });

    for (const testCase of selectedTests) {
      const t0 = Date.now();
      let passed = false;
      let errorMsg = null;
      try {
        await testCase.run(browser, serverHandle.baseUrl);
        passed = true;
      } catch (err) {
        if (err instanceof HarnessInfraError) {
          throw err;
        }
        errorMsg = err?.message || String(err);
      }
      const durationMs = Date.now() - t0;
      results.push({
        id: testCase.id,
        tier: testCase.tier,
        feature: testCase.feature,
        tag: testCase.tag,
        name: testCase.name,
        passed,
        durationMs,
        error: errorMsg
      });

      if (!opts.json) {
        const badge = passed ? "PASS" : "FAIL";
        console.log(`[${badge}] ${testCase.id} [${testCase.tag}] (${durationMs}ms) - ${testCase.name}`);
        if (!passed) {
          console.log(`       -> ${errorMsg.replace(/\n/g, "\n       -> ")}`);
        }
      }
    }
  } catch (err) {
    console.error(`[HARNESS INFRA ERROR] ${err.message}`);
    if (opts.json) {
      console.log(JSON.stringify({ infraError: err.message, results }, null, 2));
    }
    process.exitCode = 2;
    return;
  } finally {
    if (browser) {
      await browser.close().catch(() => {});
    }
    if (serverHandle) {
      await serverHandle.close().catch(() => {});
    }
  }

  const total = results.length;
  const passedCount = results.filter((r) => r.passed).length;
  const failedCount = total - passedCount;
  const durationMs = Date.now() - startTime;

  const byTier = {};
  for (const t of [1, 2, 3, 4]) {
    const items = results.filter((r) => r.tier === t);
    if (items.length) {
      byTier[`tier${t}`] = {
        total: items.length,
        passed: items.filter((r) => r.passed).length,
        failed: items.filter((r) => !r.passed).length
      };
    }
  }

  const byTag = {};
  for (const r of results) {
    if (!byTag[r.tag]) byTag[r.tag] = { total: 0, passed: 0, failed: 0 };
    byTag[r.tag].total++;
    if (r.passed) byTag[r.tag].passed++;
    else byTag[r.tag].failed++;
  }

  const summary = {
    total,
    passed: passedCount,
    failed: failedCount,
    durationMs,
    byTier,
    byTag,
    failures: results.filter((r) => !r.passed).map((r) => ({
      id: r.id,
      tier: r.tier,
      tag: r.tag,
      name: r.name,
      error: r.error
    })),
    results
  };

  if (opts.json) {
    console.log(JSON.stringify(summary, null, 2));
  } else {
    console.log("\n=== E2E TEST SUMMARY ===");
    console.log(`Total: ${total} | Passed: ${passedCount} | Failed: ${failedCount} | Duration: ${(durationMs / 1000).toFixed(2)}s`);
    console.log("By Tier:", JSON.stringify(byTier));
    console.log("By Tag:", JSON.stringify(byTag));
    if (failedCount > 0) {
      console.log("\nFailing Tests:");
      for (const f of summary.failures) {
        console.log(`  - ${f.id} [${f.tag}]: ${f.error.split("\n")[0]}`);
      }
    }
  }

  process.exitCode = failedCount === 0 ? 0 : 1;
}

main();
