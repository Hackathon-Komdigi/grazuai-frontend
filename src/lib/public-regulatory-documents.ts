import { grazuRequest } from "@/lib/grazu-api";

export type PublicRegulatoryDocument = {
  id: string;
  title: string;
  type: string;
  regulationNumber: string | null;
  regulationYear: number | null;
  publicationStatus: string;
  accessLevel: string;
  readerVersionId: string | null;
};

export async function listPublicComplianceDocuments(signal?: AbortSignal) {
  const categories = await grazuRequest<{ items: { id: string; slug: string }[] }>(
    "/regulatory/categories",
    signal ? { signal } : {},
  );
  const category = categories.items.find((item) => item.slug === "kepatuhan-regulasi");
  if (!category) return [];

  const items: PublicRegulatoryDocument[] = [];
  let page = 1;
  let total = 0;
  do {
    const params = new URLSearchParams({
      categoryId: category.id,
      publicationStatus: "published",
      accessLevel: "public",
      page: String(page),
      pageSize: "100",
    });
    const result = await grazuRequest<{ items: PublicRegulatoryDocument[]; total: number }>(
      `/regulatory/documents?${params}`,
      signal ? { signal } : {},
    );
    items.push(
      ...result.items.filter(
        (item) => item.publicationStatus === "published" && item.accessLevel === "public",
      ),
    );
    total = result.total;
    if (result.items.length === 0) break;
    page += 1;
  } while ((page - 1) * 100 < total);
  return items;
}
