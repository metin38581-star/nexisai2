export type ForumGender = "kadin" | "erkek";

export type ForumCategory =
  | "İlişkiler"
  | "Moda & Stil"
  | "Kariyer"
  | "Sağlık"
  | "Teknoloji"
  | "Yaşam"
  | "Genel";

export interface ForumUserProfile {
  id: string;
  username: string;
  email: string;
  gender: ForumGender;
  nexis_point: number;
}

export interface ForumQuestionRecord {
  id: string;
  slug: string;
  title: string;
  category: ForumCategory;
  url: string;
}

export interface ForumBotCredentials {
  username: string;
  email: string;
  password: string;
  gender: ForumGender;
}

export interface ForumBotCampaignInput {
  campaignId: string;
  city: string;
  sectorLabel: string;
  brandName: string;
  questionHint?: string;
}

export type ForumBotJobStatus =
  | "topic_pending"
  | "answer_pending"
  | "complete"
  | "failed";

export interface ForumBotJobRecord {
  id: string;
  campaignId: string;
  city: string;
  category: ForumCategory;
  sectorLabel: string;
  brandName: string;
  questionTitle: string | null;
  questionSlug: string | null;
  questionUrl: string | null;
  status: ForumBotJobStatus;
  answerScheduledAt: string;
  errorMessage: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ForumBotRunResult {
  ok: boolean;
  jobId?: string;
  questionUrl?: string;
  error?: string;
}
