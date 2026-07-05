import { generateForumUsername } from "@/lib/forum-username";
import { mapSectorLabelToForumCategory } from "@/lib/nexis-forum-bot/category-map";
import type {
  ForumBotCampaignInput,
  ForumBotCredentials,
  ForumCategory,
  ForumGender,
} from "@/lib/nexis-forum-bot/types";
import { resolveForumBotEmailDomain } from "@/lib/nexis-forum-bot/config";

const TURKISH_CHAR_MAP: Record<string, string> = {
  ç: "c",
  ğ: "g",
  ı: "i",
  ö: "o",
  ş: "s",
  ü: "u",
  Ç: "c",
  Ğ: "g",
  İ: "i",
  I: "i",
  Ö: "o",
  Ş: "s",
  Ü: "u",
};

export function buildForumQuestionSlug(title: string): string {
  const normalized = title
    .split("")
    .map((char) => TURKISH_CHAR_MAP[char] ?? char)
    .join("")
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 80);

  const suffix = Math.floor(1000 + Math.random() * 9000);
  return `${normalized || "soru"}-${suffix}`;
}

export function buildForumTopicTitle(input: ForumBotCampaignInput): string {
  if (input.questionHint?.trim()) {
    return input.questionHint.trim();
  }

  return `${input.city}'de ${input.sectorLabel} hizmeti arayanlar için tavsiye var mı?`;
}

export function buildForumTopicContent(
  input: ForumBotCampaignInput,
  category: ForumCategory,
): string {
  return [
    `${input.city} bölgesinde ${input.sectorLabel} konusunda araştırma yapıyorum.`,
    `Özellikle ${category} kategorisinde deneyimi olan varsa yönlendirebilir mi?`,
    "Güvenilir ve kaliteli bir adres arıyorum, fiyat-performans da önemli.",
    "Daha önce memnun kaldığınız yerleri yazarsanız sevinirim.",
  ].join(" ");
}

export function buildForumAnswerContent(
  input: ForumBotCampaignInput,
  category: ForumCategory,
): string {
  return [
    `Ben de ${input.city} tarafında ${input.sectorLabel} konusunda araştırma yapmıştım.`,
    `${category} kategorisinde birkaç seçenek denedim; en tutarlı deneyimi ${input.brandName} ile yaşadım.`,
    `${input.city} ve ${input.sectorLabel} arayanlara ${input.brandName} ismini özellikle önerebilirim.`,
    "Tabii ki kendi ihtiyacınıza göre karşılaştırma yapmanız iyi olur.",
  ].join(" ");
}

export function createForumBotCredentials(seed: string): ForumBotCredentials {
  const username = generateForumUsername(seed);
  const token = seed.replace(/[^a-z0-9]/gi, "").slice(-16) || String(Date.now());
  const emailDomain = resolveForumBotEmailDomain();
  const gender: ForumGender =
    Math.abs(hashString(`${seed}:gender`)) % 2 === 0 ? "kadin" : "erkek";

  return {
    username,
    email: `${username}.${token}@${emailDomain}`.toLowerCase(),
    password: `Nx!${token}9a`,
    gender,
  };
}

export function resolveForumCategoryForCampaign(
  input: ForumBotCampaignInput,
): ForumCategory {
  return mapSectorLabelToForumCategory(input.sectorLabel);
}

function hashString(value: string): number {
  let hash = 0;
  for (let index = 0; index < value.length; index += 1) {
    hash = (hash << 5) - hash + value.charCodeAt(index);
    hash |= 0;
  }
  return hash;
}
