import { describe, expect, it, beforeEach } from "vitest";
import { getNewsBySlug, getPublishedNews, getNewsArticles, newsActions } from "@/lib/news";

const base = {
  slug: "uji-alur",
  title: "Uji Alur",
  excerpt: "e",
  content: "",
  thumbnailUrl: null,
  category: "Pengumuman",
  scheduledAt: null,
  authorName: "T",
};

describe("public news visibility", () => {
  beforeEach(() => newsActions.reset());
  it("hides drafts from public helpers", () => {
    newsActions.upsert({ ...base, status: "draft", publishedAt: null });
    expect(getNewsBySlug("uji-alur")).toBeUndefined();
  });
  it("shows published articles newest first", () => {
    newsActions.upsert({ ...base, status: "published", publishedAt: "2026-10-16" });
    expect(getPublishedNews(1)[0]?.slug).toBe("uji-alur");
  });
  it("removes archived articles from public views", () => {
    const a = newsActions.upsert({ ...base, status: "published", publishedAt: "2026-10-16" });
    newsActions.upsert({ ...a, status: "archived" });
    expect(getPublishedNews(Infinity).some((x) => x.id === a.id)).toBe(false);
    expect(getNewsArticles().some((x) => x.id === a.id)).toBe(true);
  });
});
