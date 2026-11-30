import { beforeEach, describe, expect, it } from "vitest";
import {
  CATEGORY_NAME_MAX,
  newsCategoryActions,
  slugifyCategory,
  validateCategory,
  type NewsCategory,
} from "@/lib/news-categories";

const existing: NewsCategory[] = [
  { id: "cat-1", name: "Tata Kelola AI", slug: "tata-kelola-ai", createdAt: "2025-01-01" },
];

describe("slugifyCategory", () => {
  it("produces lowercase hyphenated ASCII slugs", () => {
    expect(slugifyCategory("Keamanan AI Nasional!")).toBe("keamanan-ai-nasional");
  });
});

describe("validateCategory", () => {
  it("rejects an empty name", () => {
    expect(validateCategory("  ", "valid-slug", existing).name).toBe("Nama kategori wajib diisi.");
  });

  it("rejects names longer than the limit", () => {
    expect(validateCategory("x".repeat(CATEGORY_NAME_MAX + 1), "valid", existing).name).toBe(
      `Nama kategori maksimal ${CATEGORY_NAME_MAX} karakter.`,
    );
  });

  it("rejects duplicate names case-insensitively", () => {
    expect(validateCategory("tata kelola ai", "beda", existing).name).toBe(
      "Kategori dengan nama tersebut sudah tersedia.",
    );
  });

  it("rejects an empty slug", () => {
    expect(validateCategory("Baru", " ", existing).slug).toBe("Slug kategori wajib diisi.");
  });

  it("rejects slugs with invalid characters", () => {
    expect(validateCategory("Baru", "Slug Besar!", existing).slug).toBe(
      "Slug hanya boleh berisi huruf kecil, angka, dan tanda hubung.",
    );
  });

  it("rejects duplicate slugs", () => {
    expect(validateCategory("Baru", "tata-kelola-ai", existing).slug).toBe(
      "Slug kategori sudah digunakan.",
    );
  });

  it("accepts a valid unique name and slug", () => {
    expect(validateCategory("Riset AI", "riset-ai", existing)).toEqual({});
  });
});

describe("newsCategoryActions.add", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("returns errors instead of adding a duplicate of a seed category", () => {
    const r = newsCategoryActions.add("Keamanan AI", "keamanan-ai");
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors.name).toBe("Kategori dengan nama tersebut sudah tersedia.");
  });

  it("trims input and auto-slugifies nothing silently", () => {
    const r = newsCategoryActions.add("  Kategori Uji  ", "kategori-uji");
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.category.name).toBe("Kategori Uji");
  });
});
