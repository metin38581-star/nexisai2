import "server-only";

const DEFAULT_FORUM_BASE_URL = "https://www.nexisaiform.com";
const DEFAULT_ANSWER_DELAY_MS = 5 * 60 * 1000;

export function isNexisForumBotEnabled(): boolean {
  const flag = process.env.NEXIS_FORUM_BOT_ENABLED?.trim().toLowerCase();
  if (flag === "false" || flag === "0") {
    return false;
  }
  if (flag === "true" || flag === "1") {
    return hasForumBotCredentials();
  }
  return hasForumBotCredentials();
}

export function hasForumBotCredentials(): boolean {
  return Boolean(
    resolveForumSupabaseUrl() &&
      (resolveForumSupabaseAnonKey() || resolveForumSupabaseServiceRoleKey()),
  );
}

export function resolveForumBaseUrl(): string {
  return (
    process.env.NEXIS_FORUM_BASE_URL?.trim() ||
    process.env.NEXT_PUBLIC_NEXIS_FORUM_URL?.trim() ||
    DEFAULT_FORUM_BASE_URL
  ).replace(/\/+$/, "");
}

export function resolveForumAnswerDelayMs(): number {
  const raw = process.env.NEXIS_FORUM_ANSWER_DELAY_MS?.trim();
  if (!raw) {
    return DEFAULT_ANSWER_DELAY_MS;
  }

  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed) || parsed < 60_000) {
    return DEFAULT_ANSWER_DELAY_MS;
  }

  return parsed;
}

export function resolveForumSupabaseUrl(): string | null {
  return (
    process.env.FORUM_SUPABASE_URL?.trim() ||
    process.env.NEXT_PUBLIC_FORUM_SUPABASE_URL?.trim() ||
    null
  );
}

export function resolveForumSupabaseAnonKey(): string | null {
  return (
    process.env.FORUM_SUPABASE_ANON_KEY?.trim() ||
    process.env.NEXT_PUBLIC_FORUM_SUPABASE_ANON_KEY?.trim() ||
    null
  );
}

export function resolveForumSupabaseServiceRoleKey(): string | null {
  return process.env.FORUM_SUPABASE_SERVICE_ROLE_KEY?.trim() || null;
}

export function resolveForumBotEmailDomain(): string {
  return process.env.NEXIS_FORUM_BOT_EMAIL_DOMAIN?.trim() || "nexisai-bot.local";
}
