import { createHash, timingSafeEqual } from "crypto";
import { revalidatePath } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  syncExpressEntryDraws,
  type SyncExpressEntryOptions,
} from "@/lib/express-entry-draw-agent";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const SyncBodySchema = z.object({
  dryRun: z.boolean().optional(),
  respectTorontoWindow: z.boolean().optional(),
  repairExisting: z.boolean().optional(),
  minDrawNumber: z.number().int().nonnegative().optional(),
});

function sha256(input: string): Buffer {
  return createHash("sha256").update(input, "utf8").digest();
}

function checkCronAuth(
  req: NextRequest
): { ok: true } | { ok: false; status: number; error: string } {
  const configured = process.env.CRON_SECRET?.trim();
  if (!configured) {
    return {
      ok: false,
      status: 500,
      error: "CRON_SECRET is not configured.",
    };
  }

  const authHeader = req.headers.get("authorization") ?? "";
  const bearerToken = authHeader.toLowerCase().startsWith("bearer ")
    ? authHeader.slice(7).trim()
    : "";
  const headerToken = req.headers.get("x-cron-secret")?.trim() ?? "";
  const provided = bearerToken || headerToken;

  if (!provided) {
    return { ok: false, status: 401, error: "Unauthorized." };
  }

  const match = timingSafeEqual(sha256(provided), sha256(configured));
  if (!match) {
    return { ok: false, status: 401, error: "Unauthorized." };
  }

  return { ok: true };
}

function parseBoolParam(value: string | null): boolean | undefined {
  if (value === null) return undefined;
  if (value === "true" || value === "1") return true;
  if (value === "false" || value === "0") return false;
  return undefined;
}

function parseQueryOptions(req: NextRequest): SyncExpressEntryOptions {
  const params = req.nextUrl.searchParams;
  const options: SyncExpressEntryOptions = {};

  const dryRun = parseBoolParam(params.get("dryRun"));
  if (dryRun !== undefined) options.dryRun = dryRun;

  const respectTorontoWindow = parseBoolParam(
    params.get("respectTorontoWindow")
  );
  if (respectTorontoWindow !== undefined) {
    options.respectTorontoWindow = respectTorontoWindow;
  }

  const repairExisting = parseBoolParam(params.get("repairExisting"));
  if (repairExisting !== undefined) options.repairExisting = repairExisting;

  const minRaw = params.get("minDrawNumber");
  if (minRaw !== null && /^\d+$/.test(minRaw.trim())) {
    options.minDrawNumber = parseInt(minRaw.trim(), 10);
  }

  return options;
}

async function handleSync(
  req: NextRequest,
  allowBody: boolean
): Promise<NextResponse> {
  const auth = checkCronAuth(req);
  if (!auth.ok) {
    return NextResponse.json(
      { ok: false, error: auth.error },
      { status: auth.status }
    );
  }

  const options = parseQueryOptions(req);

  if (allowBody) {
    const contentLength = req.headers.get("content-length");
    if (contentLength && Number(contentLength) > 0) {
      let bodyRaw: unknown;
      try {
        bodyRaw = await req.json();
      } catch {
        return NextResponse.json(
          { ok: false, error: "Invalid JSON request body." },
          { status: 400 }
        );
      }

      const parsed = SyncBodySchema.safeParse(bodyRaw);
      if (!parsed.success) {
        return NextResponse.json(
          {
            ok: false,
            error: "Invalid request options.",
            issues: parsed.error.issues,
          },
          { status: 400 }
        );
      }
      Object.assign(options, parsed.data);
    }
  }

  const result = await syncExpressEntryDraws(options);

  if (
    !result.dryRun &&
    (result.insertedCount > 0 ||
      result.createdStreams.length > 0 ||
      result.repairedCount > 0)
  ) {
    revalidatePath("/draw-tracker");
    revalidatePath("/dashboard");
  }

  const hasFatalFailure =
    !result.ok &&
    result.insertedCount === 0 &&
    result.repairedCount === 0 &&
    result.createdStreams.length === 0;

  return NextResponse.json(result, { status: hasFatalFailure ? 500 : 200 });
}

export async function GET(req: NextRequest): Promise<NextResponse> {
  return handleSync(req, false);
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  return handleSync(req, true);
}
