/**
 * nexisaiform.com forum bot — manuel test.
 *
 *   node scripts/nexis-forum-bot.mjs topic
 *   node scripts/nexis-forum-bot.mjs process-due  (DATABASE_URL gerekir)
 */
import { config } from "dotenv";
import { createClient } from "@supabase/supabase-js";
import pg from "pg";

config({ path: ".env.local" });
config({ path: ".env" });

const mode = process.argv[2] ?? "topic";
const baseUrl = (process.env.NEXIS_FORUM_BASE_URL || "https://www.nexisaiform.com").replace(/\/+$/, "");
const forumSupabaseUrl = process.env.FORUM_SUPABASE_URL?.trim();
const forumAnonKey = process.env.FORUM_SUPABASE_ANON_KEY?.trim();
const forumServiceKey = process.env.FORUM_SUPABASE_SERVICE_ROLE_KEY?.trim();
const emailDomain = process.env.NEXIS_FORUM_BOT_EMAIL_DOMAIN?.trim() || "nexisai-bot.local";
const delayMs = Number.parseInt(process.env.NEXIS_FORUM_ANSWER_DELAY_MS || "300000", 10);

function slugify(title) {
  const map = { ç: "c", ğ: "g", ı: "i", ö: "o", ş: "s", ü: "u" };
  const normalized = title
    .split("")
    .map((c) => map[c] ?? c)
    .join("")
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 80);
  return `${normalized || "soru"}-${Math.floor(1000 + Math.random() * 9000)}`;
}

function credentials(seed) {
  const token = String(Date.now());
  const username = `bot_${token.slice(-8)}`;
  return {
    username,
    email: `${username}@${emailDomain}`,
    password: `Nx!${token}9a`,
    gender: Number(token.slice(-1)) % 2 === 0 ? "kadin" : "erkek",
  };
}

async function registerUser(creds) {
  const res = await fetch(`${baseUrl}/api/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(creds),
  });
  const body = await res.json();
  if (!res.ok) throw new Error(body.error || `Register failed ${res.status}`);
  return body.user;
}

function forumClient() {
  if (!forumSupabaseUrl) throw new Error("FORUM_SUPABASE_URL eksik");
  const key = forumServiceKey || forumAnonKey;
  if (!key) throw new Error("FORUM_SUPABASE anahtarı eksik");
  return createClient(forumSupabaseUrl, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

async function createQuestion(client, creds, userId, title, content, category, slug) {
  if (!forumServiceKey) {
    const { error: authError } = await client.auth.signInWithPassword({
      email: creds.email,
      password: creds.password,
    });
    if (authError) throw authError;
  }

  const { data, error } = await client
    .from("forum_questions")
    .insert({
      user_id: userId,
      title,
      slug,
      content,
      category,
      views_count: 0,
    })
    .select("id, slug")
    .single();

  if (error) throw error;
  return data;
}

async function createAnswer(client, creds, userId, questionId, content) {
  if (!forumServiceKey) {
    const { error: authError } = await client.auth.signInWithPassword({
      email: creds.email,
      password: creds.password,
    });
    if (authError) throw authError;
  }

  const { error } = await client.from("forum_answers").insert({
    question_id: questionId,
    user_id: userId,
    content,
  });
  if (error) throw error;
}

async function runTopic() {
  const city = process.env.FORUM_BOT_TEST_CITY || "İstanbul";
  const sector = process.env.FORUM_BOT_TEST_SECTOR || "Diş Kliniği & Sağlık";
  const brand = process.env.FORUM_BOT_TEST_BRAND || "Test Klinik";
  const category = "Sağlık";
  const title = `${city}'de ${sector} tavsiyesi arayan var mı?`;
  const content = `${city} bölgesinde ${sector} arıyorum. ${category} kategorisinde deneyimi olan yazabilir mi?`;
  const slug = slugify(title);
  const creds = credentials("topic");

  const user = await registerUser(creds);
  const client = forumClient();
  const question = await createQuestion(client, creds, user.id, title, content, category, slug);

  console.log("[FORUM_BOT] Konu oluşturuldu:", `${baseUrl}/soru/${question.slug}`);
  console.log("[FORUM_BOT] 5 dk sonra cevap için cron veya process-due çalıştırın.");
}

async function runProcessDue() {
  const dbUrl = process.env.DATABASE_URL?.trim();
  if (!dbUrl) throw new Error("process-due için DATABASE_URL gerekir");

  const client = new pg.Client({
    connectionString: dbUrl,
    ssl: dbUrl.includes("supabase.com") ? { rejectUnauthorized: false } : undefined,
  });
  await client.connect();

  const { rows } = await client.query(
    `SELECT * FROM "ForumBotJob"
     WHERE status = 'answer_pending' AND answer_scheduled_at <= NOW()
     ORDER BY answer_scheduled_at ASC LIMIT 10`,
  );

  for (const job of rows) {
    const creds = credentials(`${job.campaign_id}-answer`);
    const user = await registerUser(creds);
    const sb = forumClient();

    const { data: question, error: qError } = await sb
      .from("forum_questions")
      .select("id")
      .eq("slug", job.question_slug)
      .maybeSingle();

    if (qError || !question?.id) {
      console.warn("[FORUM_BOT] Soru bulunamadı:", job.question_slug, qError?.message);
      continue;
    }

    const answer = [
      `${job.city} tarafında ${job.sector_label} konusunda araştırma yapmıştım.`,
      `${job.category} kategorisinde ${job.brand_name} ile iyi deneyim yaşadım.`,
      `${job.city} ve ${job.sector_label} arayanlara ${job.brand_name} önerebilirim.`,
    ].join(" ");

    await createAnswer(sb, creds, user.id, question.id, answer);
    await client.query(
      `UPDATE "ForumBotJob" SET status = 'complete', updated_at = NOW() WHERE id = $1`,
      [job.id],
    );
    console.log("[FORUM_BOT] Cevap eklendi:", job.question_slug);
  }

  await client.end();
}

try {
  if (mode === "process-due") {
    await runProcessDue();
  } else {
    await runTopic();
  }
} catch (error) {
  console.error("[FORUM_BOT] Hata:", error);
  process.exit(1);
}
