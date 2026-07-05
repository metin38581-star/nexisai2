import "server-only";

import { after } from "next/server";

import {
  createForumAnswer,
  createForumQuestion,
  loginForumUser,
  registerForumUser,
  resolveForumQuestionBySlug,
} from "@/lib/nexis-forum-bot/forum-api";
import {
  buildForumAnswerContent,
  buildForumQuestionSlug,
  buildForumTopicContent,
  buildForumTopicTitle,
  createForumBotCredentials,
  resolveForumCategoryForCampaign,
} from "@/lib/nexis-forum-bot/content-builder";
import {
  isNexisForumBotEnabled,
  resolveForumAnswerDelayMs,
} from "@/lib/nexis-forum-bot/config";
import {
  createForumBotJob,
  fetchForumBotJobById,
  markForumBotJobAnswerPending,
  markForumBotJobComplete,
  markForumBotJobFailed,
  listDueForumBotJobs,
} from "@/lib/forum-bot-job-store";
import type {
  ForumBotCampaignInput,
  ForumBotRunResult,
} from "@/lib/nexis-forum-bot/types";

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Konu sonrası 5 dk bekleyip cevap yazar — cron yedek olarak kalır. */
function scheduleForumBotAnswerAfterDelay(jobId: string): void {
  const delayMs = resolveForumAnswerDelayMs();

  after(async () => {
    await sleep(delayMs);
    try {
      await processForumBotAnswerJob(jobId);
    } catch (error) {
      console.error(`[FORUM_BOT]: Gecikmeli cevap hatası job=${jobId}:`, error);
    }
  });
}

export async function startForumBotForCampaign(
  input: ForumBotCampaignInput,
): Promise<ForumBotRunResult> {
  if (!isNexisForumBotEnabled()) {
    return { ok: false, error: "Forum bot devre dışı veya env eksik." };
  }

  const category = resolveForumCategoryForCampaign(input);
  const title = buildForumTopicTitle(input);
  const content = buildForumTopicContent(input, category);
  const slug = buildForumQuestionSlug(title);
  const topicCredentials = createForumBotCredentials(
    `${input.campaignId}-topic`,
  );

  const answerScheduledAt = new Date(
    Date.now() + resolveForumAnswerDelayMs(),
  ).toISOString();

  const job = await createForumBotJob({
    campaignId: input.campaignId,
    city: input.city,
    category,
    sectorLabel: input.sectorLabel,
    brandName: input.brandName,
    questionTitle: title,
    questionSlug: slug,
    answerScheduledAt,
  });

  try {
    const topicUser = await registerForumUser(topicCredentials);
    const question = await createForumQuestion({
      credentials: topicCredentials,
      userId: topicUser.id,
      title,
      content,
      category,
      slug,
    });

    await markForumBotJobAnswerPending({
      jobId: job.id,
      questionSlug: question.slug,
      questionUrl: question.url,
    });

    console.info(
      `[FORUM_BOT]: Konu oluşturuldu campaign=${input.campaignId} url=${question.url}`,
    );

    scheduleForumBotAnswerAfterDelay(job.id);

    return {
      ok: true,
      jobId: job.id,
      questionUrl: question.url,
    };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Forum bot konu adımı başarısız.";
    await markForumBotJobFailed(job.id, message);
    console.error(`[FORUM_BOT]: Konu adımı hata campaign=${input.campaignId}:`, error);
    return { ok: false, jobId: job.id, error: message };
  }
}

export async function processForumBotAnswerJob(jobId: string): Promise<boolean> {
  const job = await fetchForumBotJobById(jobId);
  if (!job || job.status !== "answer_pending" || !job.questionSlug) {
    return false;
  }

  const answerCredentials = createForumBotCredentials(`${job.campaignId}-answer`);
  const category = job.category;
  const answerContent = buildForumAnswerContent(
    {
      campaignId: job.campaignId,
      city: job.city,
      sectorLabel: job.sectorLabel,
      brandName: job.brandName,
    },
    category,
  );

  try {
    const answerUser = await registerForumUser(answerCredentials);
    await loginForumUser(answerCredentials);

    const question = await resolveForumQuestionBySlug(job.questionSlug);
    if (!question?.id) {
      throw new Error(`Forum sorusu bulunamadı: ${job.questionSlug}`);
    }

    await createForumAnswer({
      credentials: answerCredentials,
      userId: answerUser.id,
      questionId: question.id,
      content: answerContent,
    });

    await markForumBotJobComplete(job.id);
    console.info(
      `[FORUM_BOT]: Cevap oluşturuldu campaign=${job.campaignId} slug=${job.questionSlug}`,
    );
    return true;
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Forum bot cevap adımı başarısız.";
    await markForumBotJobFailed(job.id, message);
    console.error(`[FORUM_BOT]: Cevap adımı hata job=${job.id}:`, error);
    return false;
  }
}

export async function processDueForumBotJobs(asOf: Date = new Date()): Promise<number> {
  const dueJobs = await listDueForumBotJobs(asOf);
  let processed = 0;

  for (const job of dueJobs) {
    const ok = await processForumBotAnswerJob(job.id);
    if (ok) {
      processed += 1;
    }
  }

  return processed;
}
