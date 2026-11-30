import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { canManagePolicy, grazuRequest, type GrazuSession } from "./grazu-api";
import type {
  AccessLevel,
  PolicyDocument,
  PolicyDocumentInput,
  PublicationStatus,
} from "./policy-api";

export const documentTypes = {
  undang_undang: "Undang-Undang",
  peraturan_pemerintah: "Peraturan Pemerintah",
  peraturan_presiden: "Peraturan Presiden",
  peraturan_menteri: "Peraturan Menteri",
  keputusan: "Keputusan",
  sop: "SOP",
  pedoman: "Pedoman",
  buku_saku: "Buku Saku",
  lainnya: "Lainnya",
};
export const processingLabels = {
  not_started: "Belum Dimulai",
  queued: "Antrean",
  processing: "Diproses",
  completed: "Selesai",
  failed: "Gagal",
  cancelled: "Dibatalkan",
  superseded: "Digantikan",
};
export interface MetadataInput extends PolicyDocumentInput {
  type: string;
  tags: string[];
  categoryIds?: string[];
  documentTypeId?: string;
}
export function metadataPayload(input: MetadataInput) {
  return {
    title: input.title,
    summary: input.description || null,
    categoryId: input.category_id,
    categoryIds: input.categoryIds,
    documentTypeId: input.documentTypeId,
    type: input.type,
    regulationNumber: input.document_number,
    regulationYear: input.document_year,
    issuingInstitution: input.issuing_institution,
    publicationDate: input.publication_date,
    effectiveDate: input.effective_date,
    officialSourceUrl: input.source_url,
    tags: input.tags,
    accessLevel: input.access_level,
  };
}
interface DocumentRow {
  id: string;
  title: string;
  categoryId: string;
  categoryName: string;
  type: string;
  regulationNumber: string | null;
  regulationYear: number | null;
  publicationStatus: PublicationStatus;
  accessLevel: AccessLevel;
  processingStatus: keyof typeof processingLabels;
  currentFilename: string | null;
  currentMimeType: string | null;
  readerVersionId: string | null;
  readerVersionNumber: number | null;
  readerFilename: string | null;
  readerMimeType: string | null;
  currentVersionId: string | null;
  currentVersionNumber: number | null;
  indexedVersionId: string | null;
  createdAt: string;
  updatedAt: string;
}
export interface MetadataRow extends PolicyDocument {
  category_name: string;
  processing_status: keyof typeof processingLabels;
  current_version_id: string | null;
  currentFilename: string | null;
  currentMimeType: string | null;
  readerVersionId: string | null;
  readerVersionNumber: number | null;
  readerFilename: string | null;
  readerMimeType: string | null;
}
export interface MetadataFilters {
  q?: string;
  categoryId?: string;
  publicationStatus?: string;
  accessLevel?: string;
  processingStatus?: string;
  page: number;
  pageSize: number;
}
export function metadataParameters(filters: MetadataFilters) {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== "") params.set(key, String(value));
  });
  return params.toString();
}
export const useMetadataCategories = (enabled: boolean) =>
  useQuery({
    queryKey: ["policy-metadata-categories"],
    enabled,
    retry: false,
    queryFn: () =>
      grazuRequest<{ items: { id: string; name: string; slug: string }[] }>(
        "/regulatory/categories",
      ),
  });
export type RegulatoryDocumentType = { id: string; code: string; name: string; isBuiltin: boolean };
export const useMetadataDocumentTypes = (enabled: boolean) =>
  useQuery({
    queryKey: ["policy-document-types"],
    enabled,
    retry: false,
    queryFn: () =>
      grazuRequest<{ items: RegulatoryDocumentType[] }>("/admin/regulatory/document-types"),
  });
export const useCreateMetadataCategory = () => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (name: string) =>
      grazuRequest<{ id: string; name: string }>("/admin/regulatory/categories", {
        method: "POST",
        body: JSON.stringify({
          name,
          slug: name
            .trim()
            .toLowerCase()
            .normalize("NFKD")
            .replace(/[\u0300-\u036f]/g, "")
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-|-$/g, ""),
        }),
      }),
    onSuccess: () => client.invalidateQueries({ queryKey: ["policy-metadata-categories"] }),
  });
};
export const useCreateMetadataDocumentType = () => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (name: string) =>
      grazuRequest<RegulatoryDocumentType>("/admin/regulatory/document-types", {
        method: "POST",
        body: JSON.stringify({ name }),
      }),
    onSuccess: () => client.invalidateQueries({ queryKey: ["policy-document-types"] }),
  });
};
export const useMetadataDocuments = (
  filters: MetadataFilters,
  session?: GrazuSession,
  mode: "admin" | "reader" = "admin",
  enabled = true,
) =>
  useQuery({
    queryKey: ["policy-metadata-documents", mode, session?.user.id, session?.permissions, filters],
    enabled: enabled && (mode === "reader" || canManagePolicy(session)),
    retry: false,
    refetchInterval: (query) =>
      query.state.data?.data.some(
        (row) => row.processing_status === "queued" || row.processing_status === "processing",
      )
        ? 3000
        : false,
    queryFn: async () => {
      const result = await grazuRequest<{
        items: DocumentRow[];
        total: number;
        page: number;
        pageSize: number;
      }>(`${mode === "admin" ? "/admin" : ""}/regulatory/documents?${metadataParameters(filters)}`);
      const data: MetadataRow[] = result.items.map((row) => ({
        currentFilename: row.currentFilename,
        currentMimeType: row.currentMimeType,
        readerVersionId: row.readerVersionId,
        readerVersionNumber: row.readerVersionNumber,
        readerFilename: row.readerFilename,
        readerMimeType: row.readerMimeType,
        id: row.id,
        title: row.title,
        category_id: row.categoryId,
        category_name: row.categoryName,
        publication_status: row.publicationStatus,
        access_level: row.accessLevel,
        document_number: row.regulationNumber,
        document_year: row.regulationYear,
        current_version: row.currentVersionNumber ?? 0,
        current_version_id: row.currentVersionId,
        indexed_version_id: row.indexedVersionId,
        processing_status: row.processingStatus,
        created_at: row.createdAt,
        updated_at: row.updatedAt,
        description: "",
        issuing_institution: null,
        publication_date: null,
        effective_date: null,
        source_url: null,
      }));
      return { data, total: result.total, page: result.page, page_size: result.pageSize };
    },
  });
export const useCreateMetadata = () => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: MetadataInput) =>
      grazuRequest<{ id: string }>("/admin/regulatory/documents", {
        method: "POST",
        body: JSON.stringify(metadataPayload(input)),
      }),
    onSuccess: async (saved) => {
      client.setQueryData(["policy-metadata-created"], saved.id);
      await Promise.all([
        client.invalidateQueries({ queryKey: ["policy-metadata-documents"] }),
        client.invalidateQueries({ queryKey: ["policy-metadata-summary"] }),
        client.invalidateQueries({ queryKey: ["policy-document", saved.id] }),
        client.invalidateQueries({ queryKey: ["policy-detail", saved.id] }),
      ]);
    },
  });
};
export const useUpdateMetadata = () => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: MetadataInput }) =>
      grazuRequest<MetadataDetail>(`/admin/regulatory/documents/${encodeURIComponent(id)}`, {
        method: "PATCH",
        body: JSON.stringify(metadataPayload(input)),
      }),
    onSuccess: async (_saved, { id }) => {
      await Promise.all([
        client.invalidateQueries({ queryKey: ["policy-metadata-detail", id] }),
        client.invalidateQueries({ queryKey: ["policy-metadata-documents"] }),
        client.invalidateQueries({ queryKey: ["policy-metadata-summary"] }),
      ]);
    },
  });
};

export async function policyFileSignature(file: File, notes: string): Promise<string> {
  const hash = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
  const contentHash = Array.from(new Uint8Array(hash), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
  return JSON.stringify([contentHash, file.name, notes.trim()]);
}
export interface PolicySummary {
  totalDocuments: number;
  publishedDocuments: number;
  needsReviewDocuments: number;
  retrievalReadyDocuments: number;
}
export const useMetadataSummary = (filters: MetadataFilters, session?: GrazuSession) => {
  const { page: _page, pageSize: _pageSize, ...summaryFilters } = filters;
  return useQuery({
    queryKey: ["policy-metadata-summary", session?.user.id, session?.permissions, summaryFilters],
    enabled: canManagePolicy(session),
    retry: false,
    queryFn: () =>
      grazuRequest<PolicySummary>(
        `/admin/regulatory/documents/summary?${metadataParameters({ ...summaryFilters, page: 1, pageSize: 1 })}`,
      ),
  });
};
export type LifecycleAction = "submit" | "publish" | "archive";
export const usePolicyLifecycle = () => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      action,
      expectedStatus,
      reason,
    }: {
      id: string;
      action: LifecycleAction;
      expectedStatus: PublicationStatus;
      reason: string;
    }) =>
      grazuRequest<{ id: string }>(`/admin/regulatory/documents/${id}/${action}`, {
        method: "POST",
        body: JSON.stringify({ expectedStatus, reason }),
      }),
    onSettled: async (_saved, _error, input) => {
      await Promise.all([
        client.invalidateQueries({ queryKey: ["policy-metadata-documents"] }),
        client.invalidateQueries({ queryKey: ["policy-metadata-summary"] }),
        client.invalidateQueries({ queryKey: ["policy-metadata-detail", input.id] }),
      ]);
    },
  });
};

export interface MetadataDetail {
  currentFile: PolicyFileVersion | null;
  readerFile: PolicyFileVersion | null;
  id: string;
  title: string;
  summary: string | null;
  categoryId: string;
  categoryIds: string[];
  categories?: { id: string; name: string }[];
  type: string;
  documentTypeName?: string;
  regulationNumber: string | null;
  regulationYear: number | null;
  issuingInstitution: string | null;
  publicationDate: string | null;
  effectiveDate: string | null;
  officialSourceUrl: string | null;
  tags: string[];
  accessLevel: AccessLevel;
  publicationStatus: PublicationStatus;
  processingStatus: keyof typeof processingLabels;
  currentVersionId: string | null;
  indexedVersionId: string | null;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}
export const useMetadataDetail = (
  id: string,
  session: GrazuSession | undefined,
  enabled: boolean,
) => {
  const manager = canManagePolicy(session);
  return useQuery({
    queryKey: [
      "policy-metadata-detail",
      id,
      manager ? "admin" : "reader",
      session?.user.id,
      session?.permissions,
    ],
    enabled,
    retry: false,
    queryFn: () =>
      grazuRequest<MetadataDetail>(
        `${manager ? "/admin" : ""}/regulatory/documents/${encodeURIComponent(id)}`,
      ),
  });
};

export interface PolicyFileVersion {
  versionId: string;
  documentId: string;
  versionNumber: number;
  originalFilename: string;
  mimeType: string;
  fileSize: number;
  sha256: string;
  processingStatus: keyof typeof processingLabels;
  changeNotes: string | null;
  createdAt: string;
}
export interface UploadVersionResult {
  documentId: string;
  versionId: string;
  versionNumber: number;
  originalFilename: string;
  mimeType: string;
  fileSize: number;
  sha256: string;
  ingestionJob: { id: string; status: string; progressPercent: number };
}
export const usePolicyVersions = (id: string, enabled: boolean) =>
  useQuery({
    queryKey: ["policy-metadata-versions", id],
    enabled,
    retry: false,
    queryFn: () =>
      grazuRequest<{ items: PolicyFileVersion[] }>(
        `/admin/regulatory/documents/${encodeURIComponent(id)}/versions`,
      ),
  });
export const useUploadPolicyVersion = () => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({
      documentId,
      file,
      changeNotes,
      expectedCurrentVersionId,
      key,
    }: {
      documentId: string;
      file: File;
      changeNotes: string;
      expectedCurrentVersionId: string;
      key: string;
    }) => {
      const body = new FormData();
      body.set("file", file);
      body.set("changeNotes", changeNotes);
      body.set("expectedCurrentVersionId", expectedCurrentVersionId);
      return grazuRequest<UploadVersionResult>(
        `/admin/regulatory/documents/${encodeURIComponent(documentId)}/versions`,
        { method: "POST", headers: { "Idempotency-Key": key }, body },
      );
    },
    onSettled: async (_saved, _error, input) => {
      await Promise.all([
        client.invalidateQueries({ queryKey: ["policy-metadata-documents"] }),
        client.invalidateQueries({ queryKey: ["policy-metadata-summary"] }),
        client.invalidateQueries({ queryKey: ["policy-metadata-detail", input.documentId] }),
        client.invalidateQueries({ queryKey: ["policy-jobs", input.documentId] }),
        client.invalidateQueries({ queryKey: ["policy-metadata-versions", input.documentId] }),
      ]);
    },
  });
};
export function validatePolicyFile(file: File | null): string | null {
  if (!file) return "Pilih berkas PDF atau DOCX.";
  if (!/\.(pdf|docx)$/i.test(file.name)) return "Hanya PDF dan DOCX yang didukung.";
  if (file.size < 1 || file.size > 20 * 1024 * 1024)
    return "Ukuran berkas harus antara 1 byte dan 20 MB.";
  return null;
}

export interface PolicyIngestionJob {
  id: string;
  documentId: string;
  versionId: string;
  status: string;
  stage: string;
  progressPercent: number;
  totalParts: number;
  completedParts: number;
  currentPart: number;
  attempt: number;
  maxAttempts: number;
  availableAt: string;
  updatedAt: string;
  cancelRequested: boolean;
  errorCode: string | null;
  errorMessage: string | null;
  extractionComplete: boolean;
  waitingForEmbedding: boolean;
  embeddingComplete: boolean;
  waitingForIndexing: boolean;
  completedEmbeddingUnits: number;
  completedEmbeddingBatches: number;
  totalEmbeddingBatches: number;
  expectedPoints: number;
  indexedPoints: number;
  verifiedPoints: number;
  completedAt: string | null;
  runnable: boolean;
  checkpointId: string | null;
  chunkCount: number;
  unitCount: number;
}
export const usePolicyJobs = (id: string, enabled: boolean) =>
  useQuery({
    queryKey: ["policy-jobs", id],
    enabled,
    retry: false,
    queryFn: ({ signal }) =>
      grazuRequest<{ items: PolicyIngestionJob[] }>(
        `/admin/regulatory/documents/${encodeURIComponent(id)}/jobs`,
        { signal },
      ),
    refetchInterval: (query) =>
      query.state.data?.items[0] &&
      (query.state.data.items[0].runnable || query.state.data.items[0].status === "processing")
        ? 3000
        : false,
  });
export const usePolicyJobAction = (documentId: string) => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (
      input:
        | { action: "cancel"; jobId: string }
        | { action: "reprocess"; versionId: string; reason: string; key: string },
    ): Promise<PolicyIngestionJob | { jobId: string }> =>
      input.action === "cancel"
        ? grazuRequest<PolicyIngestionJob>(
            `/admin/regulatory/ingestion-jobs/${encodeURIComponent(input.jobId)}/cancel`,
            { method: "POST", body: "{}" },
          )
        : grazuRequest<{ jobId: string }>(
            `/admin/regulatory/documents/${encodeURIComponent(documentId)}/reprocess`,
            {
              method: "POST",
              headers: { "Idempotency-Key": input.key },
              body: JSON.stringify({ versionId: input.versionId, reason: input.reason }),
            },
          ),
    onSettled: async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey: ["policy-jobs", documentId] }),
        client.invalidateQueries({ queryKey: ["policy-metadata-detail", documentId] }),
        client.invalidateQueries({ queryKey: ["policy-metadata-versions", documentId] }),
        client.invalidateQueries({ queryKey: ["policy-metadata-documents"] }),
        client.invalidateQueries({ queryKey: ["policy-metadata-summary"] }),
      ]);
    },
  });
};
