import "server-only";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import {
  resolveForumBaseUrl,
  resolveForumSupabaseAnonKey,
  resolveForumSupabaseServiceRoleKey,
  resolveForumSupabaseUrl,
} from "@/lib/nexis-forum-bot/config";
import type {
  ForumBotCredentials,
  ForumCategory,
  ForumQuestionRecord,
  ForumUserProfile,
} from "@/lib/nexis-forum-bot/types";

interface AuthApiResponse {
  user?: ForumUserProfile;
  session?: {
    access_token?: string;
    refresh_token?: string;
  };
  error?: string;
}

async function postForumAuth<T extends AuthApiResponse>(
  path: string,
  body: Record<string, string>,
): Promise<T> {
  const response = await fetch(`${resolveForumBaseUrl()}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  const payload = (await response.json().catch(() => ({}))) as T;

  if (!response.ok) {
    throw new Error(payload.error ?? `Forum auth isteği başarısız (${response.status}).`);
  }

  if (!payload.user?.id) {
    throw new Error("Forum auth yanıtında kullanıcı bilgisi yok.");
  }

  return payload;
}

export async function registerForumUser(
  credentials: ForumBotCredentials,
): Promise<ForumUserProfile> {
  const payload = await postForumAuth<AuthApiResponse>("/api/auth/register", {
    username: credentials.username,
    email: credentials.email,
    password: credentials.password,
    gender: credentials.gender,
  });

  return payload.user!;
}

export async function loginForumUser(
  credentials: Pick<ForumBotCredentials, "email" | "password">,
): Promise<ForumUserProfile> {
  const payload = await postForumAuth<AuthApiResponse>("/api/auth/login", {
    email: credentials.email,
    password: credentials.password,
  });

  return payload.user!;
}

function createAnonSupabaseClient(): SupabaseClient {
  const url = resolveForumSupabaseUrl();
  const anonKey = resolveForumSupabaseAnonKey();

  if (!url || !anonKey) {
    throw new Error("FORUM_SUPABASE_URL ve FORUM_SUPABASE_ANON_KEY tanımlı değil.");
  }

  return createClient(url, anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

function createServiceSupabaseClient(): SupabaseClient | null {
  const url = resolveForumSupabaseUrl();
  const serviceKey = resolveForumSupabaseServiceRoleKey();

  if (!url || !serviceKey) {
    return null;
  }

  return createClient(url, serviceKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

async function resolveAuthenticatedClient(
  credentials: ForumBotCredentials,
): Promise<SupabaseClient> {
  const serviceClient = createServiceSupabaseClient();
  if (serviceClient) {
    return serviceClient;
  }

  const client = createAnonSupabaseClient();
  const { error } = await client.auth.signInWithPassword({
    email: credentials.email,
    password: credentials.password,
  });

  if (error) {
    throw new Error(`Forum Supabase oturumu açılamadı: ${error.message}`);
  }

  return client;
}

export async function createForumQuestion(input: {
  credentials: ForumBotCredentials;
  userId: string;
  title: string;
  content: string;
  category: ForumCategory;
  slug: string;
}): Promise<ForumQuestionRecord> {
  const client = await resolveAuthenticatedClient(input.credentials);

  const { data, error } = await client
    .from("forum_questions")
    .insert({
      user_id: input.userId,
      title: input.title,
      slug: input.slug,
      content: input.content,
      category: input.category,
      views_count: 0,
    })
    .select("id, slug, title, category")
    .single();

  if (error || !data) {
    throw new Error(error?.message ?? "Forum sorusu oluşturulamadı.");
  }

  const baseUrl = resolveForumBaseUrl();
  return {
    id: data.id as string,
    slug: data.slug as string,
    title: data.title as string,
    category: data.category as ForumCategory,
    url: `${baseUrl}/soru/${data.slug}`,
  };
}

export async function createForumAnswer(input: {
  credentials: ForumBotCredentials;
  userId: string;
  questionId: string;
  content: string;
}): Promise<void> {
  const client = await resolveAuthenticatedClient(input.credentials);

  const { error } = await client.from("forum_answers").insert({
    question_id: input.questionId,
    user_id: input.userId,
    content: input.content,
  });

  if (error) {
    throw new Error(error.message);
  }
}

export async function resolveForumQuestionBySlug(
  slug: string,
): Promise<{ id: string; slug: string } | null> {
  const serviceClient = createServiceSupabaseClient();
  const client = serviceClient ?? createAnonSupabaseClient();

  const { data, error } = await client
    .from("forum_questions")
    .select("id, slug")
    .eq("slug", slug)
    .maybeSingle();

  if (error || !data) {
    return null;
  }

  return { id: data.id as string, slug: data.slug as string };
}
