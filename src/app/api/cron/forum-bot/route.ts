import { NextResponse } from "next/server";

import { handleApiRouteError } from "@/lib/api-error";
import { cronUnauthorizedResponse, isCronAuthorized } from "@/lib/cron-auth";
import { processDueForumBotJobs } from "@/lib/nexis-forum-bot/orchestrator";

export const maxDuration = 60;

export async function GET(request: Request) {
  return runForumBotCron(request);
}

export async function POST(request: Request) {
  return runForumBotCron(request);
}

async function runForumBotCron(request: Request) {
  try {
    if (!isCronAuthorized(request)) {
      return cronUnauthorizedResponse();
    }

    const processedCount = await processDueForumBotJobs();

    return NextResponse.json({
      success: true,
      processedCount,
      message:
        processedCount > 0
          ? `${processedCount} forum bot cevabı işlendi.`
          : "Bekleyen forum bot işi yok.",
    });
  } catch (error) {
    return handleApiRouteError(error, "Forum bot cron hatası.");
  }
}
