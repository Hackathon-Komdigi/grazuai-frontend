import { createFileRoute, Link } from "@tanstack/react-router";
import { PublicLayout } from "@/components/grazu/public-layout";
import { NewsThumbnail } from "@/components/grazu/news-section";
import { NewsContent } from "@/components/grazu/news-content";
import { formatNewsDate, getNewsBySlug, useNewsArticles, useNewsHydrated } from "@/lib/news";

export const Route = createFileRoute("/berita/$slug")({
  head: ({ params }) => {
    const seeded = getNewsBySlug(params.slug);
    const title = seeded ? `${seeded.title} | GRAZU-AI` : "Berita & Informasi | GRAZU-AI";
    const description = seeded?.excerpt ?? "Artikel Berita & Informasi GRAZU-AI.";
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "article" },
        { name: "twitter:card", content: "summary_large_image" },
      ],
    };
  },
  component: NewsDetailPage,
});

/** Reads the shared news store reactively so admin edits, publish, and archive changes apply immediately; only published articles resolve. */
function NewsDetailPage() {
  const { slug } = Route.useParams();
  const articles = useNewsArticles();
  const hydrated = useNewsHydrated();
  const article = getNewsBySlug(slug, articles);

  if (!article) {
    if (!hydrated)
      return (
        <PublicLayout>
          <div className="min-h-[50vh]" aria-busy="true" />
        </PublicLayout>
      );
    return (
      <PublicLayout>
        <h1 className="text-2xl font-semibold">Berita tidak ditemukan</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Artikel ini tidak tersedia atau sudah tidak diterbitkan.
        </p>
        <Link to="/berita" className="mt-4 inline-block text-sm text-link hover:underline">
          Kembali ke Berita & Informasi
        </Link>
      </PublicLayout>
    );
  }

  const date = formatNewsDate(article.publishedAt);
  return (
    <PublicLayout>
      <article className="mx-auto max-w-3xl">
        <Link to="/berita" className="text-sm text-link hover:underline">
          ← Kembali ke Berita & Informasi
        </Link>
        <div className="mt-8 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
          <span className="font-medium text-primary">{article.category}</span>
          {date && (
            <>
              <span aria-hidden="true">·</span>
              <time dateTime={article.publishedAt ?? undefined}>{date}</time>
            </>
          )}
        </div>
        <h1 className="mt-3 text-3xl font-semibold leading-tight">{article.title}</h1>
        <NewsThumbnail article={article} className="mt-8" />
        <p className="mt-8 text-base leading-7">{article.excerpt}</p>
        {article.content.trim() && <NewsContent source={article.content} className="mt-6" />}
        {article.sourceUrl && (
          <a
            href={article.sourceUrl}
            target="_blank"
            rel="noreferrer"
            className="mt-6 inline-block text-sm text-link hover:underline"
          >
            Baca di {article.sourceName ?? "sumber asli"}
          </a>
        )}
      </article>
    </PublicLayout>
  );
}
