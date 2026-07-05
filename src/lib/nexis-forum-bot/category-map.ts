import type { ForumCategory } from "@/lib/nexis-forum-bot/types";

/** NexisAI sektör etiketlerini nexisaiform.com kategori adlarına eşler. */
export function mapSectorLabelToForumCategory(sectorLabel: string): ForumCategory {
  const normalized = sectorLabel.trim().toLocaleLowerCase("tr-TR");

  if (
    /diş|klinik|sağlık|estetik|güzellik|halı yıkama|oto servis|ekspertiz|sürücü|nakliyat|avukat|hukuk/.test(
      normalized,
    )
  ) {
    return "Sağlık";
  }

  if (/otel|konaklama|restoran|kafe|galeri|otomotiv|e-ticaret|giyim|saç salonu/.test(normalized)) {
    return "Yaşam";
  }

  if (/eğitim|kurs|ajans|dijital|kariyer/.test(normalized)) {
    return "Kariyer";
  }

  if (/moda|stil|giyim/.test(normalized)) {
    return "Moda & Stil";
  }

  if (/teknoloji|yazılım|dijital/.test(normalized)) {
    return "Teknoloji";
  }

  return "Genel";
}
