import { beforeEach, describe, expect, it, vi } from "vitest";
import { listPublicComplianceDocuments } from "@/lib/public-regulatory-documents";

const request = vi.hoisted(() => vi.fn());
vi.mock("@/lib/grazu-api", () => ({ grazuRequest: request }));

beforeEach(() => request.mockReset());

describe("dokumen regulasi publik di Explore", () => {
  it("meminta kategori yang tepat dan hanya menampilkan dokumen terbit dengan akses publik", async () => {
    request
      .mockResolvedValueOnce({
        items: [
          { id: "other", slug: "etika-ai" },
          { id: "compliance", slug: "kepatuhan-regulasi" },
        ],
      })
      .mockResolvedValueOnce({
        total: 3,
        items: [
          { id: "public", publicationStatus: "published", accessLevel: "public" },
          { id: "registered", publicationStatus: "published", accessLevel: "registered" },
          { id: "draft", publicationStatus: "draft", accessLevel: "public" },
        ],
      });
    const result = await listPublicComplianceDocuments();
    expect(result.map((item) => item.id)).toEqual(["public"]);
    const url = request.mock.calls[1]?.[0] as string;
    expect(url).toContain("categoryId=compliance");
    expect(url).toContain("publicationStatus=published");
    expect(url).toContain("accessLevel=public");
  });

  it("tidak meminta dokumen jika kategori Kepatuhan Regulasi tidak tersedia", async () => {
    request.mockResolvedValueOnce({ items: [] });
    expect(await listPublicComplianceDocuments()).toEqual([]);
    expect(request).toHaveBeenCalledTimes(1);
  });
});
