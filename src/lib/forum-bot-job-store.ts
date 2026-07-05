import "server-only";

import { prisma } from "@/lib/db";
import { hasDatabaseUrl } from "@/lib/server-env";
import type {
  ForumBotJobRecord,
  ForumBotJobStatus,
  ForumCategory,
} from "@/lib/nexis-forum-bot/types";

let tableEnsured = false;

async function ensureForumBotJobTable(): Promise<void> {
  if (tableEnsured || !hasDatabaseUrl()) {
    return;
  }

  try {
    await prisma.$executeRawUnsafe(`
      CREATE TABLE IF NOT EXISTS "ForumBotJob" (
        "id" TEXT NOT NULL,
        "campaign_id" TEXT NOT NULL,
        "city" TEXT NOT NULL,
        "category" TEXT NOT NULL,
        "sector_label" TEXT NOT NULL,
        "brand_name" TEXT NOT NULL,
        "question_title" TEXT,
        "question_slug" TEXT,
        "question_url" TEXT,
        "status" TEXT NOT NULL DEFAULT 'topic_pending',
        "answer_scheduled_at" TIMESTAMP(3) NOT NULL,
        "error_message" TEXT,
        "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "ForumBotJob_pkey" PRIMARY KEY ("id")
      );
      CREATE INDEX IF NOT EXISTS "ForumBotJob_status_answer_scheduled_at_idx"
        ON "ForumBotJob"("status", "answer_scheduled_at");
      CREATE INDEX IF NOT EXISTS "ForumBotJob_campaign_id_idx"
        ON "ForumBotJob"("campaign_id");
    `);
    tableEnsured = true;
  } catch (error) {
    console.error("[FORUM_BOT_JOB]: Tablo oluşturulamadı:", error);
  }
}

function mapRow(row: Record<string, unknown>): ForumBotJobRecord {
  return {
    id: String(row.id),
    campaignId: String(row.campaign_id),
    city: String(row.city),
    category: String(row.category) as ForumCategory,
    sectorLabel: String(row.sector_label),
    brandName: String(row.brand_name),
    questionTitle: row.question_title ? String(row.question_title) : null,
    questionSlug: row.question_slug ? String(row.question_slug) : null,
    questionUrl: row.question_url ? String(row.question_url) : null,
    status: String(row.status) as ForumBotJobStatus,
    answerScheduledAt: new Date(String(row.answer_scheduled_at)).toISOString(),
    errorMessage: row.error_message ? String(row.error_message) : null,
    createdAt: new Date(String(row.created_at)).toISOString(),
    updatedAt: new Date(String(row.updated_at)).toISOString(),
  };
}

export async function createForumBotJob(input: {
  campaignId: string;
  city: string;
  category: ForumCategory;
  sectorLabel: string;
  brandName: string;
  questionTitle: string;
  questionSlug: string;
  answerScheduledAt: string;
}): Promise<ForumBotJobRecord> {
  await ensureForumBotJobTable();

  const id = crypto.randomUUID();
  const now = new Date();

  if (!hasDatabaseUrl()) {
    return {
      id,
      campaignId: input.campaignId,
      city: input.city,
      category: input.category,
      sectorLabel: input.sectorLabel,
      brandName: input.brandName,
      questionTitle: input.questionTitle,
      questionSlug: input.questionSlug,
      questionUrl: null,
      status: "topic_pending",
      answerScheduledAt: input.answerScheduledAt,
      errorMessage: null,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    };
  }

  await prisma.$executeRawUnsafe(
    `
      INSERT INTO "ForumBotJob" (
        "id", "campaign_id", "city", "category", "sector_label", "brand_name",
        "question_title", "question_slug", "status", "answer_scheduled_at",
        "created_at", "updated_at"
      ) VALUES (
        $1, $2, $3, $4, $5, $6,
        $7, $8, 'topic_pending', $9::timestamptz,
        $10::timestamptz, $10::timestamptz
      )
    `,
    id,
    input.campaignId,
    input.city,
    input.category,
    input.sectorLabel,
    input.brandName,
    input.questionTitle,
    input.questionSlug,
    input.answerScheduledAt,
    now.toISOString(),
  );

  const created = await fetchForumBotJobById(id);
  if (!created) {
    throw new Error("ForumBotJob kaydı oluşturulamadı.");
  }

  return created;
}

export async function fetchForumBotJobById(
  jobId: string,
): Promise<ForumBotJobRecord | null> {
  await ensureForumBotJobTable();

  if (!hasDatabaseUrl()) {
    return null;
  }

  const rows = await prisma.$queryRawUnsafe<Array<Record<string, unknown>>>(
    `SELECT * FROM "ForumBotJob" WHERE "id" = $1 LIMIT 1`,
    jobId,
  );

  const row = rows[0];
  return row ? mapRow(row) : null;
}

export async function markForumBotJobAnswerPending(input: {
  jobId: string;
  questionSlug: string;
  questionUrl: string;
}): Promise<void> {
  await ensureForumBotJobTable();

  if (!hasDatabaseUrl()) {
    return;
  }

  await prisma.$executeRawUnsafe(
    `
      UPDATE "ForumBotJob"
      SET
        "status" = 'answer_pending',
        "question_slug" = $2,
        "question_url" = $3,
        "updated_at" = NOW()
      WHERE "id" = $1
    `,
    input.jobId,
    input.questionSlug,
    input.questionUrl,
  );
}

export async function markForumBotJobComplete(jobId: string): Promise<void> {
  await ensureForumBotJobTable();

  if (!hasDatabaseUrl()) {
    return;
  }

  await prisma.$executeRawUnsafe(
    `
      UPDATE "ForumBotJob"
      SET "status" = 'complete', "updated_at" = NOW()
      WHERE "id" = $1
    `,
    jobId,
  );
}

export async function markForumBotJobFailed(
  jobId: string,
  errorMessage: string,
): Promise<void> {
  await ensureForumBotJobTable();

  if (!hasDatabaseUrl()) {
    return;
  }

  await prisma.$executeRawUnsafe(
    `
      UPDATE "ForumBotJob"
      SET "status" = 'failed', "error_message" = $2, "updated_at" = NOW()
      WHERE "id" = $1
    `,
    jobId,
    errorMessage.slice(0, 500),
  );
}

export async function listDueForumBotJobs(
  asOf: Date = new Date(),
): Promise<ForumBotJobRecord[]> {
  await ensureForumBotJobTable();

  if (!hasDatabaseUrl()) {
    return [];
  }

  const rows = await prisma.$queryRawUnsafe<Array<Record<string, unknown>>>(
    `
      SELECT * FROM "ForumBotJob"
      WHERE "status" = 'answer_pending'
        AND "answer_scheduled_at" <= $1::timestamptz
      ORDER BY "answer_scheduled_at" ASC
      LIMIT 20
    `,
    asOf.toISOString(),
  );

  return rows.map(mapRow);
}
