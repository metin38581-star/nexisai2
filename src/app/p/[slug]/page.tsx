import type { Metadata } from "next";
import { notFound } from "next/navigation";

import HubArticlePageContent from "@/components/hub/HubArticlePageContent";
import { fetchHubArticleBySlug } from "@/lib/hub-article";
import {
  buildHubArticleDescription,
  buildTechArticleJsonLd,
} from "@/lib/hub-json-ld";
import { buildHubArticleUrl } from "@/lib/hub-url";

interface NexisBlogPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({
  params,
}: NexisBlogPageProps): Promise<Metadata> {
  const { slug } = await params;
  const article = await fetchHubArticleBySlug(slug);

  if (!article) {
    return { title: "Makale Bulunamadı | Sağlık Rehberi" };
  }

  const description = buildHubArticleDescription(article.content ?? "");
  const canonical = buildHubArticleUrl(slug);

  return {
    title: `${article.title} | Sağlık Rehberi`,
    description,
    alternates: { canonical },
    openGraph: {
      title: article.title,
      description,
      type: "article",
      url: canonical,
    },
    robots: {
      index: true,
      follow: true,
      googleBot: { index: true, follow: true },
    },
  };
}

export default async function NexisBlogPage({ params }: NexisBlogPageProps) {
  const { slug } = await params;
  const article = await fetchHubArticleBySlug(slug);

  if (!article) {
    notFound();
  }

  const jsonLd = buildTechArticleJsonLd(article);

  return <HubArticlePageContent article={article} jsonLd={jsonLd} />;
}
