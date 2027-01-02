import fs from "fs";
import path from "path";
import dotenv from "dotenv";
import { syncOinpDraws } from "../src/lib/oinp-draw-agent";

const envLocalPath = path.resolve(process.cwd(), ".env.local");
if (fs.existsSync(envLocalPath)) {
  dotenv.config({ path: envLocalPath });
}

function parseCliArgs(argv: string[]) {
  let dryRun = false;
  let respectTorontoWindow = false;
  let repairExisting = false;
  let jsonOutput = false;

  for (const arg of argv) {
    if (arg === "--dry-run") {
      dryRun = true;
    } else if (arg === "--respect-toronto-window") {
      respectTorontoWindow = true;
    } else if (arg === "--repair-existing") {
      repairExisting = true;
    } else if (arg === "--json") {
      jsonOutput = true;
    } else {
      throw new Error(`Unknown CLI argument: "${arg}"`);
    }
  }

  return { dryRun, respectTorontoWindow, repairExisting, jsonOutput };
}

async function main() {
  const args = parseCliArgs(process.argv.slice(2));
  const result = await syncOinpDraws({
    dryRun: args.dryRun,
    respectTorontoWindow: args.respectTorontoWindow,
    repairExisting: args.repairExisting,
  });

  if (args.jsonOutput) {
    console.log(JSON.stringify(result, null, 2));
  } else {
    console.log("========================================");
    console.log("OINP Draw Sync Agent Summary");
    console.log("========================================");
    console.log(`Checked at:          ${result.checkedAt}`);
    console.log(
      `Toronto time:        ${result.torontoWindow.torontoTimestamp} (${result.torontoWindow.torontoWeekday}, hour ${result.torontoWindow.torontoHour}, inWindow=${result.torontoWindow.inWindow})`
    );
    console.log(`Mode:                ${result.dryRun ? "DRY RUN" : "LIVE"}`);
    if (result.skippedReason) {
      console.log(`Skipped reason:      ${result.skippedReason}`);
    }
    console.log(`Pages checked:       ${result.pagesChecked.length}`);
    for (const p of result.pagesChecked) {
      console.log(`  - ${p}`);
    }
    console.log(
      `Expired skipped:     ${result.expiredStreamsSkipped.length}`
    );
    console.log(`Total active parsed: ${result.totalParsedDraws}`);
    console.log(`Already existing:    ${result.alreadyExisting}`);
    console.log(
      `${result.dryRun ? "Would insert" : "Inserted"} draws:     ${result.insertedCount}`
    );
    console.log(
      `${result.dryRun ? "Would repair" : "Repaired"} draws:     ${result.repairedCount}`
    );
    console.log(
      `${result.dryRun ? "Would create" : "Created"} streams:    ${result.createdStreams.length}`
    );
    console.log(
      `${result.dryRun ? "Would insert" : "Inserted"} NOCs:      ${result.insertedOccupationsCount} (existing: ${result.existingOccupationsCount})`
    );

    if (result.createdStreams.length > 0) {
      console.log("\nStreams:");
      for (const s of result.createdStreams) {
        console.log(
          `  - ${s.streamId} ("${s.streamName}") [${s.source}]`
        );
      }
    }

    if (result.syncedDraws.length > 0) {
      console.log(`\nActive draws (${result.syncedDraws.length}):`);
      for (const d of result.syncedDraws) {
        console.log(
          `  - ${d.drawDate} | ${d.streamId} | score ${d.scoreCutoff ?? "N/A"} | ${d.invitations} ITAs | ${d.nocCount} NOCs [${d.source}] | ${d.link}`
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
    "[sync-oinp-draws] Fatal error:",
    err instanceof Error ? err.message : String(err)
  );
  process.exit(1);
});
