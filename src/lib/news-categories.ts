import { useEffect, useSyncExternalStore } from "react";

/** Shared news category collection (frontend demo store, persisted in localStorage). Articles reference categories by name. */
export type NewsCategory = { id: string; name: string; slug: string; createdAt: string };

export const CATEGORY_NAME_MAX = 60;

export const slugifyCategory = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

const SEED_NAMES = [
  "Tata Kelola AI",
  "Keamanan AI",
  "Kolaborasi",
  "Analitik Nasional",
  "Kebijakan AI",
  "Pengumuman",
];
const seed: NewsCategory[] = SEED_NAMES.map((name) => ({
  id: `cat-${slugifyCategory(name)}`,
  name,
  slug: slugifyCategory(name),
  createdAt: "2025-01-01T00:00:00.000Z",
}));

const STORAGE_KEY = "grazu.news.categories.v1";
let categories = seed;
let hydrated = false;
const listeners = new Set<() => void>();

function hydrate() {
  if (hydrated || typeof window === "undefined") return;
  hydrated = true;
  try {
    const parsed = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "null") as
      NewsCategory[] | null;
    if (Array.isArray(parsed)) {
      const extra = parsed.filter(
        (c) =>
          c &&
          typeof c.name === "string" &&
          typeof c.slug === "string" &&
          !seed.some((s) => s.slug === c.slug),
      );
      categories = [...seed, ...extra];
    }
  } catch {
    /* ignore corrupt storage */
  }
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => (listeners.add(l), () => void listeners.delete(l));

export function useNewsCategories() {
  useEffect(hydrate, []);
  return useSyncExternalStore(
    subscribe,
    () => categories,
    () => seed,
  );
}

export function validateCategory(
  name: string,
  slug: string,
  existing: NewsCategory[],
): { name?: string; slug?: string } {
  const n = name.trim();
  const s = slug.trim();
  const e: { name?: string; slug?: string } = {};
  if (!n) e.name = "Nama kategori wajib diisi.";
  else if (n.length > CATEGORY_NAME_MAX)
    e.name = `Nama kategori maksimal ${CATEGORY_NAME_MAX} karakter.`;
  else if (existing.some((c) => c.name.trim().toLowerCase() === n.toLowerCase()))
    e.name = "Kategori dengan nama tersebut sudah tersedia.";
  if (!e.name) {
    if (!s) e.slug = "Slug kategori wajib diisi.";
    else if (s !== slugifyCategory(s))
      e.slug = "Slug hanya boleh berisi huruf kecil, angka, dan tanda hubung.";
    else if (existing.some((c) => c.slug === s)) e.slug = "Slug kategori sudah digunakan.";
  }
  return e;
}

export const newsCategoryActions = {
  add(
    name: string,
    slug: string,
  ):
    { ok: true; category: NewsCategory } | { ok: false; errors: { name?: string; slug?: string } } {
    hydrate();
    const errors = validateCategory(name, slug, categories);
    if (errors.name || errors.slug) return { ok: false, errors };
    const category: NewsCategory = {
      id: `cat-${slug.trim()}-${Date.now().toString(36)}`,
      name: name.trim(),
      slug: slug.trim(),
      createdAt: new Date().toISOString(),
    };
    categories = [...categories, category];
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(categories.filter((c) => !seed.includes(c))),
      );
    } catch {
      /* keep in memory */
    }
    listeners.forEach((l) => l());
    return { ok: true, category };
  },
};
