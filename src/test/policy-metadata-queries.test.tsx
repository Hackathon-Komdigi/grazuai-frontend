import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { useCreateMetadata, useMetadataDocuments } from "@/lib/policy-metadata-api";

const filters = { page: 1, pageSize: 10 };
const manager = { user: { id: "manager" }, permissions: ["policy.manage"] };

function setup() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return {
    client,
    wrapper: ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  };
}

afterEach(() => {
  cleanup();
  window.sessionStorage.clear();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("policy metadata queries", () => {
  it("does not request the admin listing for an ordinary reader", () => {
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    const { wrapper } = setup();
    renderHook(
      () => useMetadataDocuments(filters, { user: { id: "reader" }, permissions: ["policy.read"] }),
      { wrapper },
    );
    expect(fetch).not.toHaveBeenCalled();
  });

  it("saves multi-category draft metadata with the cookie session and refreshes the subscribed table", async () => {
    vi.stubEnv("VITE_GRAZU_API_URL", "/");
    document.cookie = "grazu_csrf=test-token";
    let saved = false;
    const row = {
      id: "saved-document",
      title: "Pedoman AI",
      categoryId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
      categoryName: "Pedoman",
      type: "pedoman",
      regulationNumber: null,
      regulationYear: null,
      publicationStatus: "draft",
      accessLevel: "registered",
      processingStatus: "not_started",
      currentVersionId: null,
      currentVersionNumber: null,
      indexedVersionId: null,
      createdAt: "2026-10-31",
      updatedAt: "2026-10-31",
    };
    const secondCategory = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
    const fetch = vi.fn(async (url: string, options: RequestInit) => {
      if (url.endsWith("/auth/session")) return Response.json({ data: {} });
      if (options.method === "POST") {
        expect(new Headers(options.headers).get("X-CSRF-Token")).toBe("test-token");
        expect(JSON.parse(String(options.body))).toMatchObject({
          title: row.title,
          categoryId: row.categoryId,
          categoryIds: [row.categoryId, secondCategory],
          type: "pedoman",
          tags: [],
        });
        saved = true;
        return Response.json({ data: row }, { status: 201 });
      }
      return Response.json({
        data: { items: saved ? [row] : [], total: saved ? 1 : 0, ...filters },
      });
    });
    vi.stubGlobal("fetch", fetch);
    const { client, wrapper } = setup();
    const { result } = renderHook(
      () => ({ table: useMetadataDocuments(filters, manager), create: useCreateMetadata() }),
      { wrapper },
    );
    await waitFor(() => expect(result.current.table.isSuccess).toBe(true));
    expect(result.current.table.data?.data).toEqual([]);
    await act(async () => {
      await result.current.create.mutateAsync({
        title: row.title,
        description: "",
        category_id: row.categoryId,
        categoryIds: [row.categoryId, secondCategory],
        type: "pedoman",
        tags: [],
        access_level: "registered",
        document_number: null,
        document_year: null,
        issuing_institution: null,
        publication_date: null,
        effective_date: null,
        source_url: null,
      });
    });
    await waitFor(() => expect(result.current.table.data?.data[0]?.id).toBe(row.id));
    expect(client.getQueryData(["policy-metadata-created"])).toBe(row.id);
    expect(result.current.table.data?.data[0]?.current_version_id).toBeNull();
    expect(fetch.mock.calls.filter(([, options]) => options.method === "POST")).toHaveLength(1);
    client.clear();
  });
});
