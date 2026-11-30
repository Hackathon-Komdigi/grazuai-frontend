import { createFileRoute } from "@tanstack/react-router";
import { NewsEditor } from "@/components/grazu/news-editor";
import { pageHead } from "@/lib/grazu-navigation";

export const Route = createFileRoute("/admin/news/new")({
  head: () => pageHead("Tambah Berita", "Formulir penulisan berita baru GRAZU-AI."),
  component: () => <NewsEditor />,
});
