/**
 * Policy (regulation) document API — MOCK ADAPTER.
 *
 * Mirrors the planned backend contract (snake_case payloads, paginated lists) but serves
 * in-memory demo data seeded from `regulations.ts`. Swap the function bodies for real
 * `fetch` calls when the backend exists; pages and the assistant only depend on these exports.
 */
import { useQuery } from "@tanstack/react-query";
import { getRegulatoryDocuments, regulatoryCategories } from "./regulations";

export type PublicationStatus = "draft" | "needs_review" | "published" | "archived";
export type AccessLevel = "public" | "registered" | "internal";
export type ProcessingStage =
  | "uploaded"
  | "queued"
  | "converting"
  | "markdown_ready"
  | "chunking"
  | "embedding"
  | "indexing"
  | "completed"
  | "failed"
  | "cancelled"
  | "superseded";

export interface PolicyCategory {
  id: string;
  name: string;
  slug: string;
}
export interface PolicyDocument {
  id: string;
  title: string;
  description: string;
  category_id: string;
  publication_status: PublicationStatus;
  access_level: AccessLevel;
  document_number: string | null;
  document_year: number | null;
  issuing_institution: string | null;
  publication_date: string | null;
  effective_date: string | null;
  source_url: string | null;
  current_version: number;
  indexed_version_id: string | null;
  created_at: string;
  updated_at: string;
}
export type PolicyDocumentDetail = PolicyDocument;
export interface PolicyVersion {
  id: string;
  document_id: string;
  version_number: number;
  original_filename: string;
  file_size: number;
  page_count: number | null;
  processing_status: ProcessingStage;
  is_active_indexed: boolean;
  change_note: string | null;
  created_at: string;
}
export interface IngestionJob {
  id: string;
  document_id: string;
  version_number: number;
  stage: ProcessingStage;
  status: "queued" | "processing" | "completed" | "failed" | "cancelled";
  progress: number;
  error_message: string | null;
  created_at: string;
}
export interface PolicyAudit {
  id: string;
  document_id: string;
  action: string;
  actor_id: string;
  review_note: string | null;
  created_at: string;
}
export interface Paginated<T> {
  data: T[];
  total: number;
  page: number;
  page_size: number;
}
export interface PolicyDocumentFilters {
  search?: string;
  publicationStatus?: string;
  accessLevel?: string;
  categoryIds?: string[];
  indexed?: boolean;
  page?: number;
  pageSize?: number;
}
export interface PolicyDocumentInput {
  title: string;
  description: string;
  category_id: string;
  access_level: AccessLevel;
  document_number: string | null;
  document_year: number | null;
  issuing_institution: string | null;
  publication_date: string | null;
  effective_date: string | null;
  source_url: string | null;
}
export interface PolicyFileInput {
  name: string;
  size: number;
  changeNote?: string;
  /** Uploaded file content; kept in memory so it can be previewed in the demo. */
  blob?: Blob;
}
export interface PolicyDocumentPreview {
  url: string;
  filename: string;
  mime_type: string;
  /** True when the file is a generated placeholder rather than an uploaded file. */
  is_placeholder: boolean;
}

// ---------- In-memory mock store ----------
const delay = (ms = 250) => new Promise((resolve) => setTimeout(resolve, ms));
const now = () => new Date().toISOString();
let seq = 1000;
const nextId = (prefix: string) => `${prefix}-${++seq}`;

let documents: PolicyDocument[] = [];
let versions: PolicyVersion[] = [];
let jobs: IngestionJob[] = [];
let audits: PolicyAudit[] = [];
let seeded = false;
/** Uploaded file per document (latest version). */
const uploadedFiles = new Map<string, { blob: Blob; name: string }>();
const previewUrls = new Map<string, string>();

function seed() {
  if (seeded) return;
  seeded = true;
  for (const d of getRegulatoryDocuments()) {
    const indexed = d.indexingStatus === "indexed";
    const versionId = `${d.id}-v${d.version}`;
    documents.push({
      id: d.id,
      title: d.title,
      description: d.description,
      category_id: d.categoryId,
      publication_status: d.publicationStatus,
      access_level: d.accessLevel,
      document_number: d.documentNumber ?? null,
      document_year: d.documentYear ?? null,
      issuing_institution: d.issuingInstitution ?? null,
      publication_date: d.createdAt.slice(0, 10),
      effective_date: d.effectiveDate ?? null,
      source_url: d.sourceUrl ?? null,
      current_version: d.version,
      indexed_version_id: indexed ? versionId : null,
      created_at: d.createdAt,
      updated_at: d.updatedAt,
    });
    for (let v = 1; v <= d.version; v++) {
      versions.push({
        id: `${d.id}-v${v}`,
        document_id: d.id,
        version_number: v,
        original_filename: d.fileName ?? `${d.id}.pdf`,
        file_size: d.fileSize ?? 512_000,
        page_count: 24 + v * 3,
        processing_status: v === d.version ? (indexed ? "completed" : "queued") : "superseded",
        is_active_indexed: indexed && v === d.version,
        change_note: v === 1 ? "Unggahan awal" : "Pembaruan isi dokumen",
        created_at: d.createdAt,
      });
    }
    jobs.push({
      id: `job-${d.id}`,
      document_id: d.id,
      version_number: d.version,
      stage: indexed ? "completed" : "queued",
      status: indexed ? "completed" : "queued",
      progress: indexed ? 100 : 0,
      error_message: null,
      created_at: d.updatedAt,
    });
    audits.push({
      id: `audit-${d.id}`,
      document_id: d.id,
      action: "create",
      actor_id: "superadmin@grazu.id",
      review_note: "Dokumen dibuat (data demo).",
      created_at: d.createdAt,
    });
  }
}

const findDocument = (id: string) => {
  seed();
  const document = documents.find((item) => item.id === id);
  if (!document) throw new Error("Dokumen tidak ditemukan.");
  return document;
};
const addAudit = (documentId: string, action: string, note: string | null) =>
  audits.unshift({
    id: nextId("audit"),
    document_id: documentId,
    action,
    actor_id: "demo-user@grazu.id",
    review_note: note,
    created_at: now(),
  });

/** Test helper: restore seed data. */
export function resetPolicyMock() {
  documents = [];
  versions = [];
  jobs = [];
  audits = [];
  seeded = false;
  uploadedFiles.clear();
  previewUrls.forEach((url) => URL.revokeObjectURL?.(url));
  previewUrls.clear();
}

// ---------- Reads ----------
export async function listPolicyCategories(): Promise<Paginated<PolicyCategory>> {
  await delay(100);
  const data = regulatoryCategories.map((c) => ({ id: c.id, name: c.name, slug: c.slug }));
  return { data, total: data.length, page: 1, page_size: data.length };
}

export async function listPolicyDocuments(
  filters: PolicyDocumentFilters = {},
): Promise<Paginated<PolicyDocument>> {
  seed();
  await delay();
  const q = filters.search?.trim().toLowerCase();
  const filtered = documents
    .filter((d) =>
      q
        ? [d.title, d.description, d.document_number, d.issuing_institution]
            .filter(Boolean)
            .some((value) => value!.toLowerCase().includes(q))
        : true,
    )
    .filter((d) => !filters.publicationStatus || d.publication_status === filters.publicationStatus)
    .filter((d) => !filters.accessLevel || d.access_level === filters.accessLevel)
    .filter((d) => !filters.categoryIds?.length || filters.categoryIds.includes(d.category_id))
    .filter((d) =>
      filters.indexed === undefined ? true : Boolean(d.indexed_version_id) === filters.indexed,
    )
    .sort((a, b) => b.updated_at.localeCompare(a.updated_at));
  const page = filters.page ?? 1;
  const pageSize = filters.pageSize ?? 10;
  return {
    data: filtered.slice((page - 1) * pageSize, page * pageSize),
    total: filtered.length,
    page,
    page_size: pageSize,
  };
}

export async function getPolicyDocument(id: string): Promise<PolicyDocumentDetail> {
  await delay();
  return { ...findDocument(id) };
}
export async function listPolicyVersions(id: string): Promise<Paginated<PolicyVersion>> {
  await delay(100);
  const data = versions
    .filter((v) => v.document_id === id)
    .sort((a, b) => b.version_number - a.version_number);
  return { data, total: data.length, page: 1, page_size: data.length };
}
export async function listPolicyIngestionJobs(id: string): Promise<Paginated<IngestionJob>> {
  await delay(100);
  const data = jobs.filter((j) => j.document_id === id);
  return { data, total: data.length, page: 1, page_size: data.length };
}
export async function listPolicyAudits(id: string): Promise<Paginated<PolicyAudit>> {
  await delay(100);
  const data = audits.filter((a) => a.document_id === id);
  return { data, total: data.length, page: 1, page_size: data.length };
}

export const usePolicyCategories = () =>
  useQuery({ queryKey: ["policy-categories"], queryFn: listPolicyCategories, staleTime: 60_000 });
export const usePolicyDocuments = (filters: PolicyDocumentFilters) =>
  useQuery({
    queryKey: ["policy-documents", filters],
    queryFn: () => listPolicyDocuments(filters),
    staleTime: 15_000,
  });
export const usePolicyDocument = (id: string) =>
  useQuery({
    queryKey: ["policy-document", id],
    queryFn: () => getPolicyDocument(id),
    retry: false,
  });

// ---------- Writes ----------
export async function transitionPolicyDocument(
  id: string,
  action: "submit" | "publish" | "archive",
  note: string,
): Promise<PolicyDocument> {
  await delay();
  const document = findDocument(id);
  const next: Record<typeof action, PublicationStatus> = {
    submit: "needs_review",
    publish: "published",
    archive: "archived",
  };
  document.publication_status = next[action];
  document.updated_at = now();
  addAudit(id, action, note);
  return { ...document };
}

function addVersion(document: PolicyDocument, file: PolicyFileInput) {
  if (file.blob) {
    uploadedFiles.set(document.id, { blob: file.blob, name: file.name });
    const old = previewUrls.get(document.id);
    if (old) URL.revokeObjectURL(old);
    previewUrls.delete(document.id);
  }
  versions.forEach((v) => {
    if (v.document_id === document.id) {
      v.is_active_indexed = false;
      v.processing_status = "superseded";
    }
  });
  document.current_version += 1;
  document.indexed_version_id = null;
  versions.push({
    id: `${document.id}-v${document.current_version}`,
    document_id: document.id,
    version_number: document.current_version,
    original_filename: file.name,
    file_size: file.size,
    page_count: null,
    processing_status: "queued",
    is_active_indexed: false,
    change_note: file.changeNote ?? null,
    created_at: now(),
  });
  jobs = jobs.filter((j) => j.document_id !== document.id);
  jobs.unshift({
    id: nextId("job"),
    document_id: document.id,
    version_number: document.current_version,
    stage: "queued",
    status: "queued",
    progress: 0,
    error_message: null,
    created_at: now(),
  });
}

export async function createPolicyDocument(
  input: PolicyDocumentInput,
  file?: PolicyFileInput,
): Promise<PolicyDocument> {
  seed();
  await delay();
  const ts = now();
  const document: PolicyDocument = {
    ...input,
    id: nextId("reg"),
    publication_status: "draft",
    current_version: 0,
    indexed_version_id: null,
    created_at: ts,
    updated_at: ts,
  };
  documents.unshift(document);
  if (file) addVersion(document, file);
  addAudit(document.id, "create", "Dokumen dibuat.");
  return { ...document };
}

export async function updatePolicyDocument(
  id: string,
  input: PolicyDocumentInput,
  file?: PolicyFileInput,
): Promise<PolicyDocument> {
  await delay();
  const document = findDocument(id);
  Object.assign(document, input, { updated_at: now() });
  if (file) addVersion(document, file);
  addAudit(id, file ? "replace_file" : "update", file?.changeNote ?? "Metadata diperbarui.");
  return { ...document };
}

export async function reprocessPolicyDocument(
  id: string,
  versionNumber: number,
  note: string,
): Promise<IngestionJob> {
  await delay();
  findDocument(id);
  const job: IngestionJob = {
    id: nextId("job"),
    document_id: id,
    version_number: versionNumber,
    stage: "queued",
    status: "queued",
    progress: 0,
    error_message: null,
    created_at: now(),
  };
  jobs = [job, ...jobs.filter((j) => j.document_id !== id)];
  addAudit(id, "reprocess", note);
  return job;
}

export async function cancelIngestion(id: string, jobId: string): Promise<IngestionJob> {
  await delay(150);
  const job = jobs.find((j) => j.id === jobId && j.document_id === id);
  if (!job) throw new Error("Pekerjaan tidak ditemukan.");
  job.status = "cancelled";
  job.stage = "cancelled";
  addAudit(id, "cancel_ingestion", null);
  return { ...job };
}

const mimeFromName = (name: string) => {
  const ext = name.split(".").pop()?.toLowerCase();
  return ext === "pdf"
    ? "application/pdf"
    : ext === "docx"
      ? "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
      : ext === "txt"
        ? "text/plain"
        : "application/octet-stream";
};

/** Returns the latest file of a document; seeded documents get a generated placeholder PDF. */
export function getPolicyFileBlob(document: PolicyDocument): {
  blob: Blob;
  filename: string;
  mime_type: string;
  is_placeholder: boolean;
} {
  const uploaded = uploadedFiles.get(document.id);
  if (uploaded) {
    const mime = uploaded.blob.type || mimeFromName(uploaded.name);
    return { blob: uploaded.blob, filename: uploaded.name, mime_type: mime, is_placeholder: false };
  }
  const version = versions.find(
    (v) => v.document_id === document.id && v.version_number === document.current_version,
  );
  const base = (version?.original_filename ?? document.id).replace(/\.[^.]+$/, "");
  const bytes = buildPlaceholderPdf(document);
  return {
    blob: new Blob([bytes], { type: "application/pdf" }),
    filename: `${base}.pdf`,
    mime_type: "application/pdf",
    is_placeholder: true,
  };
}

export async function getPolicyDocumentPreview(id: string): Promise<PolicyDocumentPreview> {
  await delay(150);
  const document = findDocument(id);
  if (document.current_version === 0) throw new Error("Dokumen belum memiliki berkas.");
  const file = getPolicyFileBlob(document);
  let url = previewUrls.get(id);
  if (!url) {
    url = URL.createObjectURL(file.blob);
    previewUrls.set(id, url);
  }
  return {
    url,
    filename: file.filename,
    mime_type: file.mime_type,
    is_placeholder: file.is_placeholder,
  };
}

export async function getAuthorizedAdminDownload(
  id: string,
  _versionNumber: number,
): Promise<{ url: string; expires_at: string }> {
  const preview = await getPolicyDocumentPreview(id);
  return { url: preview.url, expires_at: new Date(Date.now() + 5 * 60_000).toISOString() };
}

// ---------- Placeholder PDF (demo only) ----------
const pdfText = (value: string) =>
  value
    .normalize("NFKD")
    .replace(/[^\x20-\x7e]/g, "")
    .replace(/[\\()]/g, (c) => `\\${c}`);
const wrap = (text: string, width = 85) => {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/).filter(Boolean)) {
    if ((line + " " + word).trim().length > width) {
      lines.push(line);
      line = word;
    } else line = `${line} ${word}`.trim();
  }
  if (line) lines.push(line);
  return lines;
};

type PdfLine = { text: string; size: number; bold?: boolean; gap?: number };

/** Builds a small multi-page PDF (Helvetica, A4) describing the document. */
export function buildPlaceholderPdf(document: PolicyDocument): Uint8Array<ArrayBuffer> {
  const meta = [
    document.document_number && `Nomor: ${document.document_number}`,
    document.document_year && `Tahun: ${document.document_year}`,
    document.issuing_institution && `Instansi: ${document.issuing_institution}`,
    document.effective_date && `Tanggal berlaku: ${document.effective_date}`,
  ].filter(Boolean) as string[];
  const cover: PdfLine[] = [
    { text: "MODE DEMO - DOKUMEN CONTOH", size: 9, gap: 28 },
    ...wrap(document.title.toUpperCase(), 48).map((text) => ({ text, size: 18, bold: true, gap: 24 })),
    { text: "", size: 11, gap: 10 },
    ...meta.map((text) => ({ text, size: 11, gap: 18 })),
    { text: "", size: 11, gap: 14 },
    { text: "Ringkasan", size: 13, bold: true, gap: 20 },
    ...wrap(document.description || "Tidak ada ringkasan.").map((text) => ({ text, size: 11, gap: 16 })),
  ];
  const articles: PdfLine[] = [{ text: "BAB I - KETENTUAN UMUM", size: 13, bold: true, gap: 26 }];
  for (let i = 1; i <= 4; i++) {
    articles.push({ text: `Pasal ${i}`, size: 12, bold: true, gap: 22 });
    wrap(
      `Isi pasal ${i} merupakan teks contoh untuk keperluan demonstrasi pratinjau dokumen "${document.title}". Berkas asli akan ditampilkan setelah dokumen diunggah melalui formulir atau layanan backend tersedia.`,
    ).forEach((text) => articles.push({ text, size: 11, gap: 16 }));
  }
  const pages = [cover, articles];

  const objects: string[] = [];
  const add = (body: string) => objects.push(body) - 1 + 1; // 1-based object number
  add("<< /Type /Catalog /Pages 2 0 R >>");
  add(""); // pages, filled later
  const font = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>");
  const fontBold = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>");
  const pageIds: number[] = [];
  pages.forEach((lines, index) => {
    let y = 790;
    const ops = lines
      .map((line) => {
        const op = `BT /${line.bold ? "F2" : "F1"} ${line.size} Tf 60 ${y} Td (${pdfText(line.text)}) Tj ET`;
        y -= line.gap ?? 16;
        return op;
      })
      .concat(`BT /F1 9 Tf 60 40 Td (Halaman ${index + 1} dari ${pages.length}) Tj ET`)
      .join("\n");
    const content = add(`<< /Length ${ops.length} >>\nstream\n${ops}\nendstream`);
    pageIds.push(
      add(
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents ${content} 0 R /Resources << /Font << /F1 ${font} 0 R /F2 ${fontBold} 0 R >> >> >>`,
      ),
    );
  });
  objects[1] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pageIds.length} >>`;

  let out = "%PDF-1.4\n";
  const offsets: number[] = [];
  objects.forEach((body, i) => {
    offsets.push(out.length);
    out += `${i + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xref = out.length;
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  out += offsets.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("");
  out += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  const bytes = new Uint8Array(new ArrayBuffer(out.length));
  for (let i = 0; i < out.length; i++) bytes[i] = out.charCodeAt(i) & 0xff;
  return bytes;
}

// ---------- Regulatory chat (RAG) ----------
export interface ChatHistoryItem {
  role: "user" | "assistant";
  content: string;
}
export interface ChatRequest {
  query: string;
  history: ChatHistoryItem[];
}
export interface BackendCitation {
  document_id: string;
  document_version_id: string;
  chunk_id: string;
  document_title: string;
  version_number: number;
  reference: string;
  source_url: string | null;
  access_level: AccessLevel;
  article: string | null;
  clause: string | null;
  source_pages: number[];
}
export interface ChatEvidence {
  citation: BackendCitation;
  excerpt: string;
}
export interface ChatResponse {
  answer: string;
  notice: string;
  generation_status: "completed" | "evidence_only" | "no_evidence";
  citations: BackendCitation[];
  evidence: ChatEvidence[];
}

export const buildChatRequest = (query: string, history: ChatHistoryItem[]): ChatRequest => ({
  query: query.trim(),
  history: history.slice(-10),
});

/** Mock RAG: keyword match over published, indexed demo documents. */
export async function streamRegulatoryChat(
  request: ChatRequest,
  signal?: AbortSignal,
): Promise<ChatResponse> {
  seed();
  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(resolve, 700);
    signal?.addEventListener("abort", () => {
      clearTimeout(timer);
      reject(new DOMException("Aborted", "AbortError"));
    });
  });
  const terms = request.query
    .toLowerCase()
    .split(/\W+/)
    .filter((t) => t.length > 3);
  const matches = documents
    .filter((d) => d.publication_status === "published" && d.indexed_version_id)
    .map((d) => {
      const haystack = `${d.title} ${d.description}`.toLowerCase();
      return { d, score: terms.filter((t) => haystack.includes(t)).length };
    })
    .filter((m) => m.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);
  const notice = "MODE DEMO — Jawaban disusun dari data dummy, bukan layanan AI produksi.";
  if (!matches.length)
    return {
      answer:
        "Belum ditemukan dokumen regulasi terbit yang relevan dengan pertanyaan ini dalam data demo.",
      notice,
      generation_status: "no_evidence",
      citations: [],
      evidence: [],
    };
  const evidence: ChatEvidence[] = matches.map(({ d }, index) => ({
    citation: {
      document_id: d.id,
      document_version_id: d.indexed_version_id!,
      chunk_id: `${d.indexed_version_id}-c${index + 1}`,
      document_title: d.title,
      version_number: d.current_version,
      reference: `Hal. ${index + 2}`,
      source_url: d.source_url,
      access_level: d.access_level,
      article: null,
      clause: null,
      source_pages: [index + 2],
    },
    excerpt: d.description,
  }));
  const answer = [
    "Berdasarkan dokumen regulasi yang tersedia (data demo):",
    ...matches.map(({ d }, index) => `${index + 1}. **${d.title}** — ${d.description}`),
  ].join("\n");
  return {
    answer,
    notice,
    generation_status: "completed",
    citations: evidence.map((e) => e.citation),
    evidence,
  };
}
