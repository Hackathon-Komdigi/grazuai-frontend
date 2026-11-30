import { useEffect, useSyncExternalStore } from "react";
import imgGov from "@/assets/news-governance.jpg";
import imgSec from "@/assets/news-security.jpg";
import imgCol from "@/assets/news-collaboration.jpg";
import imgAna from "@/assets/news-analytics.jpg";

/** Frontend news data layer (in-memory demo repository). Public pages and admin share these helpers; swap the store for an API later. */
export type NewsStatus = "draft" | "scheduled" | "published" | "archived";
export const newsStatusLabels: Record<NewsStatus, string> = {
  draft: "Draft",
  scheduled: "Terjadwal",
  published: "Terbit",
  archived: "Diarsipkan",
};
export const newsCategories = [
  "Tata Kelola AI",
  "Keamanan AI",
  "Kolaborasi",
  "Analitik Nasional",
  "Kebijakan AI",
  "Pengumuman",
] as const;

export type NewsArticle = {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  content: string;
  thumbnailUrl: string | null;
  category: string;
  status: NewsStatus;
  createdAt: string;
  updatedAt: string;
  /** ISO date; null when not published. */
  publishedAt: string | null;
  scheduledAt: string | null;
  authorName: string;
  sourceName?: string;
  sourceUrl?: string;
  /** Illustrative placeholder, not a real published article. */
  isDemo?: boolean;
};

const author = "Tim Redaksi GRAZU-AI";
const seed: NewsArticle[] = [
  {
    id: "N-001",
    slug: "penguatan-tata-kelola-ai-transformasi-digital",
    category: "Tata Kelola AI",
    title: "Penguatan Tata Kelola AI untuk Mendukung Transformasi Digital Indonesia",
    excerpt:
      "Pengembangan tata kelola kecerdasan artifisial menjadi langkah strategis dalam mendorong transformasi digital yang aman, transparan, dan bertanggung jawab.",
    content: "",
    thumbnailUrl: imgGov,
    status: "published",
    createdAt: "2026-10-10",
    updatedAt: "2026-10-12",
    publishedAt: "2026-10-12",
    scheduledAt: null,
    authorName: author,
    isDemo: true,
  },
  {
    id: "N-002",
    slug: "ekosistem-ai-aman-dan-bertanggung-jawab",
    category: "Keamanan AI",
    title: "Membangun Ekosistem AI yang Aman dan Bertanggung Jawab",
    excerpt:
      "Penguatan keamanan dan manajemen risiko menjadi bagian penting dalam memastikan pemanfaatan teknologi AI yang tepercaya dan berkelanjutan.",
    content: "",
    thumbnailUrl: imgSec,
    status: "published",
    createdAt: "2026-10-07",
    updatedAt: "2026-10-09",
    publishedAt: "2026-10-09",
    scheduledAt: null,
    authorName: author,
    isDemo: true,
  },
  {
    id: "N-003",
    slug: "kolaborasi-pemerintah-industri-kecerdasan-artifisial",
    category: "Kolaborasi",
    title: "Kolaborasi Pemerintah dan Industri dalam Pengembangan Kecerdasan Artifisial",
    excerpt:
      "Sinergi antara pemerintah, perguruan tinggi, dan sektor industri diharapkan dapat mempercepat pengembangan serta adopsi teknologi AI di Indonesia.",
    content: "",
    thumbnailUrl: imgCol,
    status: "published",
    createdAt: "2026-10-05",
    updatedAt: "2026-10-07",
    publishedAt: "2026-10-07",
    scheduledAt: null,
    authorName: author,
    isDemo: true,
  },
  {
    id: "N-004",
    slug: "perkembangan-adopsi-ai-indonesia",
    category: "Analitik Nasional",
    title: "Perkembangan Adopsi AI di Indonesia: Peluang dan Tantangan",
    excerpt:
      "Pemantauan perkembangan adopsi kecerdasan artifisial menjadi salah satu dasar dalam merumuskan strategi dan kebijakan transformasi digital nasional.",
    content: "",
    thumbnailUrl: imgAna,
    status: "published",
    createdAt: "2026-09-27",
    updatedAt: "2026-09-30",
    publishedAt: "2026-09-30",
    scheduledAt: null,
    authorName: author,
    isDemo: true,
  },
  {
    id: "N-005",
    slug: "pedoman-klasifikasi-risiko-ai",
    category: "Kebijakan AI",
    title: "Rancangan Pedoman Klasifikasi Risiko Sistem AI",
    excerpt:
      "Draf pedoman yang menjelaskan tingkatan risiko sistem kecerdasan artifisial beserta kewajiban penyelenggara di setiap tingkat.",
    content: "",
    thumbnailUrl: null,
    status: "draft",
    createdAt: "2026-10-14",
    updatedAt: "2026-10-15",
    publishedAt: null,
    scheduledAt: null,
    authorName: author,
    isDemo: true,
  },
  {
    id: "N-006",
    slug: "pemeliharaan-platform-oktober",
    category: "Pengumuman",
    title: "Jadwal Pemeliharaan Platform GRAZU-AI",
    excerpt:
      "Informasi jadwal pemeliharaan rutin platform dan perkiraan waktu layanan tidak dapat diakses.",
    content: "",
    thumbnailUrl: null,
    status: "scheduled",
    createdAt: "2026-10-13",
    updatedAt: "2026-10-14",
    publishedAt: null,
    scheduledAt: "2026-10-20",
    authorName: author,
    isDemo: true,
  },
  {
    id: "N-007",
    slug: "uji-ketahanan-model-bahasa",
    category: "Keamanan AI",
    title: "Praktik Uji Ketahanan Model Bahasa terhadap Serangan Prompt",
    excerpt:
      "Ringkasan metode red teaming untuk menguji ketahanan model bahasa besar terhadap injeksi prompt dan kebocoran data.",
    content: "",
    thumbnailUrl: null,
    status: "draft",
    createdAt: "2026-10-11",
    updatedAt: "2026-10-13",
    publishedAt: null,
    scheduledAt: null,
    authorName: author,
    isDemo: true,
  },
  {
    id: "N-008",
    slug: "webinar-etika-ai-sektor-publik",
    category: "Pengumuman",
    title: "Webinar Etika AI untuk Sektor Publik",
    excerpt:
      "Undangan webinar mengenai penerapan prinsip etika kecerdasan artifisial pada layanan pemerintahan.",
    content: "",
    thumbnailUrl: null,
    status: "scheduled",
    createdAt: "2026-10-12",
    updatedAt: "2026-10-12",
    publishedAt: null,
    scheduledAt: "2026-10-25",
    authorName: author,
    isDemo: true,
  },
  {
    id: "N-009",
    slug: "laporan-adopsi-ai-semester-1",
    category: "Analitik Nasional",
    title: "Laporan Adopsi AI Semester I",
    excerpt:
      "Laporan berkala adopsi kecerdasan artifisial lintas sektor yang telah digantikan oleh edisi terbaru.",
    content: "",
    thumbnailUrl: null,
    status: "archived",
    createdAt: "2026-07-01",
    updatedAt: "2026-09-01",
    publishedAt: "2026-07-05",
    scheduledAt: null,
    authorName: author,
    isDemo: true,
  },
  {
    id: "N-010",
    slug: "forum-kolaborasi-ai-daerah",
    category: "Kolaborasi",
    title: "Forum Kolaborasi AI Pemerintah Daerah",
    excerpt:
      "Catatan forum diskusi pemanfaatan AI oleh pemerintah daerah untuk peningkatan layanan publik.",
    content: "",
    thumbnailUrl: null,
    status: "draft",
    createdAt: "2026-10-15",
    updatedAt: "2026-10-16",
    publishedAt: null,
    scheduledAt: null,
    authorName: author,
    isDemo: true,
  },
];

let articles = seed;
let hydrated = false;
const listeners = new Set<() => void>();
const STORAGE_KEY = "grazu.news.v1";

/** Persists text/metadata only: bundled seed images are stored as a marker, temporary blob previews are dropped. */
function persist() {
  try {
    const data = articles.map((a) => {
      const s = seed.find((x) => x.id === a.id);
      const thumb =
        a.thumbnailUrl && s && a.thumbnailUrl === s.thumbnailUrl
          ? "seed"
          : a.thumbnailUrl?.startsWith("blob:")
            ? null
            : a.thumbnailUrl;
      return { ...a, thumbnailUrl: thumb };
    });
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    /* storage unavailable or full: keep in-memory state */
  }
}

/** Loads saved articles once in the browser; falls back to seed on missing or corrupt data. */
function hydrate() {
  if (hydrated || typeof window === "undefined") return;
  hydrated = true;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as NewsArticle[]) : null;
    if (Array.isArray(parsed)) {
      articles = parsed
        .filter((a) => a && typeof a.id === "string" && typeof a.slug === "string")
        .map((a) => ({
          ...a,
          thumbnailUrl:
            a.thumbnailUrl === "seed"
              ? (seed.find((x) => x.id === a.id)?.thumbnailUrl ?? null)
              : a.thumbnailUrl,
        }));
    }
  } catch {
    /* ignore corrupt storage */
  }
  listeners.forEach((l) => l());
}

const emit = (next: NewsArticle[]) => {
  articles = next;
  persist();
  listeners.forEach((l) => l());
};
export const getNewsArticles = () => articles;
const subscribe = (l: () => void) => (
  listeners.add(l),
  () => {
    listeners.delete(l);
  }
);
export function useNewsArticles() {
  useEffect(hydrate, []);
  return useSyncExternalStore(
    subscribe,
    () => articles,
    () => seed,
  );
}
/** True once browser-saved articles have been loaded. */
export function useNewsHydrated() {
  useEffect(hydrate, []);
  return useSyncExternalStore(
    subscribe,
    () => hydrated,
    () => false,
  );
}
export const newsActions = {
  /** Removes the article from in-memory demo state only. */
  remove(id: string) {
    emit(articles.filter((a) => a.id !== id));
  },
  reset() {
    emit(seed);
  },
  /** Inserts or replaces by id in in-memory demo state; returns the stored record. */
  upsert(
    input: Omit<NewsArticle, "id" | "createdAt" | "updatedAt"> & { id?: string | undefined },
  ): NewsArticle {
    const now = new Date().toISOString();
    const existing = input.id ? articles.find((a) => a.id === input.id) : undefined;
    const id =
      existing?.id ??
      `N-${String(articles.reduce((m, a) => Math.max(m, Number(a.id.slice(2)) || 0), 0) + 1).padStart(3, "0")}`;
    const record: NewsArticle = {
      ...input,
      id,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };
    emit(existing ? articles.map((a) => (a.id === id ? record : a)) : [record, ...articles]);
    return record;
  },
};

export const getNewsById = (id: string) => articles.find((a) => a.id === id);

/** URL slug from an Indonesian title: lowercase ASCII, hyphen-separated. */
export function slugify(title: string) {
  return title
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 96);
}

export const isSlugTaken = (slug: string, exceptId?: string) =>
  articles.some((a) => a.slug === slug && a.id !== exceptId);

/** Allowed editor transitions; archived articles must return to draft before being published again. */
export const allowedNewsTransitions: Record<NewsStatus, NewsStatus[]> = {
  draft: ["draft", "published", "scheduled"],
  scheduled: ["draft", "scheduled", "published", "archived"],
  published: ["published", "archived", "draft"],
  archived: ["archived", "draft"],
};

/** Published articles, newest first; undated items keep their source order after dated ones. */
export function getPublishedNews(limit = 8, source: NewsArticle[] = articles): NewsArticle[] {
  return source
    .filter((a) => a.status === "published" && a.slug && a.title)
    .map((a, i) => ({ a, i }))
    .sort((x, y) => {
      const tx = x.a.publishedAt ? Date.parse(x.a.publishedAt) : -Infinity;
      const ty = y.a.publishedAt ? Date.parse(y.a.publishedAt) : -Infinity;
      return ty === tx ? x.i - y.i : ty - tx;
    })
    .slice(0, limit)
    .map(({ a }) => a);
}

export function getNewsBySlug(slug: string, source: NewsArticle[] = articles) {
  return getPublishedNews(Infinity, source).find((a) => a.slug === slug);
}

/** Indonesian long date in Asia/Jakarta. Date-only values (YYYY-MM-DD) are anchored to Jakarta midnight to avoid off-by-one days. */
export function formatNewsDate(value: string | Date | null | undefined) {
  if (!value) return null;
  const date =
    typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)
      ? new Date(`${value}T00:00:00+07:00`)
      : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  }).format(date);
}

export function getNewsStats(source: NewsArticle[] = articles) {
  const n = (s: NewsStatus) => source.filter((a) => a.status === s).length;
  return {
    total: source.length,
    published: n("published"),
    draft: n("draft"),
    scheduled: n("scheduled"),
    archived: n("archived"),
  };
}
