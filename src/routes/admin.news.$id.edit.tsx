import { createFileRoute, Link } from "@tanstack/react-router";
import { NewsEditor } from "@/components/grazu/news-editor";
import { pageHead } from "@/lib/grazu-navigation";
import { useNewsArticles, useNewsHydrated } from "@/lib/news";

export const Route = createFileRoute("/admin/news/$id/edit")({
  head: () => pageHead("Edit Berita", "Ubah konten dan pengaturan publikasi berita GRAZU-AI."),
  component: EditNewsPage,
});

/** Waits for browser-saved articles before resolving, so direct links and refreshes open admin-created articles. */
function EditNewsPage() {
  const { id } = Route.useParams();
  const articles = useNewsArticles();
  const hydrated = useNewsHydrated();
  const article = articles.find((a) => a.id === id);
  if (!hydrated) return <div className="min-h-[50vh]" aria-busy="true" />;
  if (!article)
    return (
      <div className="py-10">
        <h1 className="text-xl font-semibold">Berita tidak ditemukan</h1>
        <Link to="/admin/news" className="mt-3 inline-block text-sm text-link hover:underline">
          Kembali ke Kelola Berita
        </Link>
      </div>
    );
  return <NewsEditor key={id} article={article} />;
}
