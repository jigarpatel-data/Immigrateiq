import fs from "fs";
import path from "path";
import dotenv from "dotenv";
import { syncExpressEntryDraws } from "../src/lib/express-entry-draw-agent";

const envLocalPath = path.resolve(process.cwd(), ".env.local");
if (fs.existsSync(envLocalPath)) {
  dotenv.config({ path: envLocalPath });
}

function parseCliArgs(argv: string[]) {
  let dryRun = false;
  let respectTorontoWindow = false;
  let repairExisting = false;
  let jsonOutput = false;
  let minDrawNumber: number | undefined;

  for (const arg of argv) {
    if (arg === "--dry-run") {
      dryRun = true;
    } else if (arg === "--respect-toronto-window") {
      respectTorontoWindow = true;
    } else if (arg === "--repair-existing") {
      repairExisting = true;
    } else if (arg === "--json") {
      jsonOutput = true;
    } else if (arg.startsWith("--min-draw=")) {
      const val = arg.slice("--min-draw=".length).trim();
      const parsed = parseInt(val, 10);
      if (Number.isNaN(parsed) || parsed < 0) {
        throw new Error(`Invalid --min-draw value: "${val}"`);
      }
      minDrawNumber = parsed;
    } else {
      throw new Error(`Unknown CLI argument: "${arg}"`);
    }
  }

  return {
    dryRun,
    respectTorontoWindow,
    repairExisting,
    jsonOutput,
    minDrawNumber,
  };
}

async function main() {
  const args = parseCliArgs(process.argv.slice(2));
  const result = await syncExpressEntryDraws({
    dryRun: args.dryRun,
    respectTorontoWindow: args.respectTorontoWindow,
    repairExisting: args.repairExisting,
    minDrawNumber: args.minDrawNumber,
  });

  if (args.jsonOutput) {
    console.log(JSON.stringify(result, null, 2));
  } else {
    console.log("========================================");
    console.log("Express Entry Draw Sync Agent Summary");
    console.log("========================================");
    console.log(`Checked at:       ${result.checkedAt}`);
    console.log(
      `Toronto time:     ${result.torontoWindow.torontoTimestamp} (${result.torontoWindow.torontoWeekday}, hour ${result.torontoWindow.torontoHour}, inWindow=${result.torontoWindow.inWindow})`
    );
    console.log(`Mode:             ${result.dryRun ? "DRY RUN" : "LIVE"}`);
    if (result.skippedReason) {
      console.log(`Skipped reason:   ${result.skippedReason}`);
    }
    if (result.jsonUrlUsed) {
      console.log(`JSON feed:        ${result.jsonUrlUsed}`);
    }
    console.log(`Total fetched:    ${result.totalFetched}`);
    console.log(`Considered:       ${result.consideredCount}`);
    console.log(`Already existing: ${result.alreadyExisting}`);
    console.log(
      `${result.dryRun ? "Would insert" : "Inserted"} draws:  ${result.insertedCount}`
    );
    console.log(
      `${result.dryRun ? "Would repair" : "Repaired"} draws:  ${result.repairedCount}`
    );
    console.log(
      `${result.dryRun ? "Would create" : "Created"} streams: ${result.createdStreams.length}`
    );

    if (result.createdStreams.length > 0) {
      console.log("\nStreams:");
      for (const s of result.createdStreams) {
        console.log(
          `  - ${s.streamId} ("${s.streamName}") [${s.source}] <- "${s.drawNameTrigger}"`
        );
      }
    }

    if (result.insertedDraws.length > 0) {
      const sample = result.insertedDraws.slice(-10);
      console.log(
        `\nSample inserted draws (last ${sample.length} of ${result.insertedDraws.length}):`
      );
      for (const d of sample) {
        console.log(
          `  - #${d.drawNumberRaw} | ${d.drawDate} | ${d.streamId} | CRS ${d.scoreCutoff} | ${d.invitations} ITAs | ${d.link}`
        );
      }
    }

    if (result.warnings.length > 0) {
      console.log(`\nWarnings (${result.warnings.length}):`);
      for (const w of result.warnings) {
        console.log(`  ! ${w}`);
      }
    }

    if (result.errors.length > 0) {
      console.error(`\nErrors (${result.errors.length}):`);
      for (const e of result.errors) {
        console.error(`  x ${e}`);
      }
    }
    console.log("========================================");
  }

  process.exit(result.ok ? 0 : 1);
}

main().catch((err) => {
  console.error(
    "[sync-express-entry-draws] Fatal error:",
    err instanceof Error ? err.message : String(err)
  );
  process.exit(1);
});
