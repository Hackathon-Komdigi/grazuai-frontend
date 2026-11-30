import { useSyncExternalStore } from "react";
import { demoRoles, type DemoRole } from "./demo-roles";
import { slugifyCategory, validateCategory } from "./news-categories";

/** Regulatory document metadata (demo, in-memory). Binary files are never stored here. */
export type PublicationStatus = "draft" | "needs_review" | "published" | "archived";
export type AccessLevel = "public" | "registered" | "internal";
export type IndexingStatus =
  "not_indexed" | "queued" | "processing" | "indexed" | "failed" | "outdated";

export interface RegulatoryCategory {
  id: string;
  name: string;
  slug: string;
}
export interface RegulatoryDocument {
  id: string;
  title: string;
  description: string;
  internalNotes?: string;
  categoryId: string;
  publicationStatus: PublicationStatus;
  accessLevel: AccessLevel;
  indexingStatus: IndexingStatus;
  documentNumber?: string;
  documentYear?: number;
  issuingInstitution?: string;
  effectiveDate?: string;
  sourceUrl?: string;
  fileName?: string;
  fileSize?: number;
  fileMimeType?: string;
  /** Current revision number; the document id stays stable across file replacements. */
  version: number;
  /** Revision whose content is currently indexed; future chunks reference this id. */
  indexedRevisionId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface DocumentRevision {
  id: string;
  documentId: string;
  version: number;
  fileName: string;
  fileSize?: number;
  checksum?: string;
  createdAt: string;
  createdBy: string;
  changeNote?: string;
}

export type ReviewAction =
  | "create"
  | "update"
  | "submit"
  | "approve"
  | "return"
  | "withdraw"
  | "archive"
  | "restore"
  | "replace_file";
export interface RegulationHistoryEvent {
  id: string;
  documentId: string;
  action: ReviewAction;
  from?: PublicationStatus;
  to?: PublicationStatus;
  actor: string;
  note?: string;
  at: string;
}
export const reviewActionLabels: Record<ReviewAction, string> = {
  create: "Dokumen dibuat",
  update: "Metadata diperbarui",
  submit: "Diajukan untuk peninjauan",
  approve: "Disetujui & diterbitkan",
  return: "Dikembalikan untuk perbaikan",
  withdraw: "Dikembalikan ke draft",
  archive: "Diarsipkan",
  restore: "Dipulihkan dari arsip",
  replace_file: "File utama diganti",
};

const seedCategories = (): RegulatoryCategory[] =>
  [
    { id: "uu", name: "Undang-Undang" },
    { id: "pp", name: "Peraturan Pemerintah" },
    { id: "perpres", name: "Peraturan Presiden" },
    { id: "permen", name: "Peraturan Menteri" },
    { id: "keppres", name: "Keputusan Presiden" },
    { id: "kepmen", name: "Keputusan Menteri" },
    { id: "kebijakan", name: "Kebijakan" },
    { id: "sop", name: "SOP" },
    { id: "panduan", name: "Panduan" },
    { id: "buku-saku", name: "Buku Saku" },
  ].map((c) => ({ ...c, slug: c.id }));
export let regulatoryCategories: RegulatoryCategory[] = seedCategories();
const initialCategories = regulatoryCategories;
export const categoryName = (id: string) =>
  regulatoryCategories.find((c) => c.id === id)?.name ?? "Tanpa kategori";

export const categoryIdByName = (name: string) =>
  regulatoryCategories.find((c) => c.name === name)?.id ?? "";

export const publicationLabels: Record<PublicationStatus, string> = {
  draft: "Draft",
  needs_review: "Perlu Ditinjau",
  published: "Terbit",
  archived: "Diarsipkan",
};
export const accessLabels: Record<AccessLevel, string> = {
  public: "Publik",
  registered: "Pengguna Terdaftar",
  internal: "Internal",
};
export const indexingLabels: Record<IndexingStatus, string> = {
  not_indexed: "Belum Diindeks",
  queued: "Dalam Antrean",
  processing: "Diproses",
  indexed: "Terindeks",
  failed: "Gagal",
  outdated: "Perlu Diindeks Ulang",
};
export const publicationClass = (s: PublicationStatus) =>
  s === "published" ? "status-success" : s === "needs_review" ? "status-warning" : "status-info";
export const indexingClass = (s: IndexingStatus) =>
  s === "indexed"
    ? "status-success"
    : s === "failed"
      ? "status-danger"
      : s === "processing" || s === "queued" || s === "outdated"
        ? "status-warning"
        : "status-info";

const seedBase = (): Omit<RegulatoryDocument, "version">[] => [
  {
    id: "REG-001",
    title: "Pelindungan Data Pribadi",
    description: "Undang-undang yang mengatur pemrosesan dan pelindungan data pribadi.",
    categoryId: "uu",
    publicationStatus: "published",
    accessLevel: "public",
    indexingStatus: "indexed",
    documentNumber: "27",
    documentYear: 2022,
    issuingInstitution: "Pemerintah Republik Indonesia",
    effectiveDate: "2022-10-17",
    fileName: "uu-27-2022-pdp.pdf",
    fileSize: 1_843_200,
    createdAt: "2026-08-01T09:00:00Z",
    updatedAt: "2026-09-12T10:30:00Z",
  },
  {
    id: "REG-002",
    title: "Etika Kecerdasan Artifisial",
    description: "Surat edaran pedoman nilai etika dalam penyelenggaraan kecerdasan artifisial.",
    categoryId: "kebijakan",
    publicationStatus: "published",
    accessLevel: "public",
    indexingStatus: "indexed",
    documentNumber: "9",
    documentYear: 2023,
    issuingInstitution: "Kementerian Komunikasi dan Informatika",
    fileName: "se-9-2023-etika-ka.pdf",
    fileSize: 512_000,
    createdAt: "2026-08-02T09:00:00Z",
    updatedAt: "2026-09-20T08:00:00Z",
  },
  {
    id: "REG-003",
    title: "Rancangan Peraturan Presiden tentang Etika KA",
    description: "Rancangan regulasi etika kecerdasan artifisial; belum mengikat secara hukum.",
    internalNotes: "Menunggu verifikasi teks final.",
    categoryId: "perpres",
    publicationStatus: "needs_review",
    accessLevel: "internal",
    indexingStatus: "processing",
    documentYear: 2025,
    issuingInstitution: "Sekretariat Kabinet",
    createdAt: "2026-09-05T09:00:00Z",
    updatedAt: "2026-10-10T14:00:00Z",
  },
  {
    id: "REG-004",
    title: "Peta Jalan Kecerdasan Artifisial Nasional",
    description: "Rancangan arah strategis pengembangan kecerdasan artifisial nasional.",
    categoryId: "perpres",
    publicationStatus: "draft",
    accessLevel: "internal",
    indexingStatus: "not_indexed",
    documentYear: 2025,
    issuingInstitution: "Badan Riset dan Inovasi Nasional",
    createdAt: "2026-09-18T09:00:00Z",
    updatedAt: "2026-09-18T09:00:00Z",
  },
  {
    id: "REG-005",
    title: "Penyelenggaraan Sistem dan Transaksi Elektronik",
    description: "Peraturan pemerintah tentang penyelenggaraan sistem elektronik.",
    categoryId: "pp",
    publicationStatus: "published",
    accessLevel: "public",
    indexingStatus: "queued",
    documentNumber: "71",
    documentYear: 2019,
    issuingInstitution: "Pemerintah Republik Indonesia",
    fileName: "pp-71-2019.pdf",
    fileSize: 2_150_400,
    createdAt: "2026-08-10T09:00:00Z",
    updatedAt: "2026-10-01T11:00:00Z",
  },
  {
    id: "REG-006",
    title: "SOP Penilaian Risiko Produk AI",
    description: "Prosedur operasional penilaian risiko produk kecerdasan artifisial di GRAZU-AI.",
    categoryId: "sop",
    publicationStatus: "needs_review",
    accessLevel: "registered",
    indexingStatus: "failed",
    documentYear: 2026,
    issuingInstitution: "Tim Tata Kelola GRAZU-AI",
    fileName: "sop-penilaian-risiko.docx",
    fileSize: 245_760,
    createdAt: "2026-09-25T09:00:00Z",
    updatedAt: "2026-10-14T16:20:00Z",
  },
  {
    id: "REG-007",
    title: "Panduan Uji Red Teaming Model Bahasa",
    description: "Panduan teknis pelaksanaan uji keamanan adversarial pada model bahasa.",
    categoryId: "panduan",
    publicationStatus: "published",
    accessLevel: "registered",
    indexingStatus: "indexed",
    documentYear: 2026,
    issuingInstitution: "Tim Keamanan GRAZU-AI",
    fileName: "panduan-red-teaming.pdf",
    fileSize: 3_276_800,
    createdAt: "2026-07-20T09:00:00Z",
    updatedAt: "2026-08-30T09:00:00Z",
  },
  {
    id: "REG-008",
    title: "Buku Saku AI Bertanggung Jawab",
    description: "Ringkasan prinsip AI bertanggung jawab untuk penyelenggara layanan publik.",
    categoryId: "buku-saku",
    publicationStatus: "archived",
    accessLevel: "public",
    indexingStatus: "indexed",
    documentYear: 2024,
    issuingInstitution: "Kementerian Komunikasi dan Informatika",
    fileName: "buku-saku-ai.pdf",
    fileSize: 1_024_000,
    createdAt: "2026-06-01T09:00:00Z",
    updatedAt: "2026-07-01T09:00:00Z",
  },
];

const ACTOR_SEED = "Administrator Utama";
const revId = (docId: string, v: number) => `${docId}-v${v}`;
const seed = (): RegulatoryDocument[] =>
  seedBase().map((d) => ({
    ...d,
    version: d.fileName ? 1 : 0,
    ...(d.fileName && d.indexingStatus === "indexed" && { indexedRevisionId: revId(d.id, 1) }),
  }));
const seedRevisions = (list: RegulatoryDocument[]): DocumentRevision[] =>
  list
    .filter((d) => d.fileName)
    .map((d) => ({
      id: revId(d.id, 1),
      documentId: d.id,
      version: 1,
      fileName: d.fileName!,
      ...(d.fileSize && { fileSize: d.fileSize }),
      createdAt: d.createdAt,
      createdBy: ACTOR_SEED,
      changeNote: "Versi awal",
    }));
const seedHistory = (list: RegulatoryDocument[]): RegulationHistoryEvent[] =>
  list.flatMap((d) => {
    const ev: RegulationHistoryEvent[] = [
      {
        id: `${d.id}-h1`,
        documentId: d.id,
        action: "create",
        to: "draft",
        actor: ACTOR_SEED,
        at: d.createdAt,
      },
    ];
    if (d.publicationStatus !== "draft")
      ev.push({
        id: `${d.id}-h2`,
        documentId: d.id,
        action: "submit",
        from: "draft",
        to: "needs_review",
        actor: "Operator Layanan",
        at: d.createdAt,
      });
    if (d.publicationStatus === "published" || d.publicationStatus === "archived")
      ev.push({
        id: `${d.id}-h3`,
        documentId: d.id,
        action: "approve",
        from: "needs_review",
        to: "published",
        actor: ACTOR_SEED,
        at: d.updatedAt,
      });
    if (d.publicationStatus === "archived")
      ev.push({
        id: `${d.id}-h4`,
        documentId: d.id,
        action: "archive",
        from: "published",
        to: "archived",
        actor: ACTOR_SEED,
        at: d.updatedAt,
      });
    return ev;
  });

let docs = seed();
let revisions = seedRevisions(docs);
let history = seedHistory(docs);
/** Session-only object URLs for previews; binaries never enter the document store. */
const fileUrls = new Map<string, string>();
export const getRegulationFileUrl = (id: string) => fileUrls.get(id);
function rememberFile(id: string, file?: File) {
  if (!file || typeof URL === "undefined" || !URL.createObjectURL) return;
  const old = fileUrls.get(id);
  if (old) URL.revokeObjectURL(old);
  fileUrls.set(id, URL.createObjectURL(file));
}
export const getRegulationRevisions = (id: string) =>
  revisions.filter((r) => r.documentId === id).sort((a, b) => b.version - a.version);
export const getRegulationHistory = (id: string) =>
  history.filter((h) => h.documentId === id).sort((a, b) => b.at.localeCompare(a.at));
let hseq = 0;
function record(e: Omit<RegulationHistoryEvent, "id" | "at">) {
  history = [...history, { ...e, id: `H-${Date.now()}-${++hseq}`, at: new Date().toISOString() }];
}
const initial = docs;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
export const useRegulatoryDocuments = () =>
  useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    () => docs,
    () => initial,
  );
export const getRegulatoryDocuments = () => docs;
export const useRegulatoryCategories = () =>
  useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    () => regulatoryCategories,
    () => initialCategories,
  );
export const resetRegulatoryDocuments = () => {
  docs = seed();
  revisions = seedRevisions(docs);
  history = seedHistory(docs);
  regulatoryCategories = seedCategories();
  emit();
};
export { slugifyCategory };
export const ACCEPTED_REGULATION_FORMATS = ["PDF", "DOCX", "TXT"] as const;
/** Configurable frontend mock limit per document. */
export const REGULATION_MAX_FILE_BYTES = 20 * 1024 * 1024;
const MIMES: Record<string, string> = {
  PDF: "application/pdf",
  DOCX: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  TXT: "text/plain",
};
export function validateRegulationFile(
  name: string,
  size: number,
  mimeType?: string,
  maxBytes = REGULATION_MAX_FILE_BYTES,
): string | null {
  const ext = name.split(".").pop()?.toUpperCase() ?? "";
  if (!(ACCEPTED_REGULATION_FORMATS as readonly string[]).includes(ext))
    return "Format tidak didukung. Gunakan PDF, DOCX, atau TXT.";
  if (mimeType && mimeType.toLowerCase() !== MIMES[ext])
    return "Tipe file tidak sesuai dengan ekstensinya.";
  if (!Number.isFinite(size) || size <= 0) return "File kosong tidak dapat diunggah.";
  if (size > maxBytes)
    return `Ukuran file melebihi batas maksimal ${Math.round(maxBytes / 1024 / 1024)} MB.`;
  return null;
}

export type RegulationDraft = Omit<
  RegulatoryDocument,
  "id" | "createdAt" | "updatedAt" | "version" | "indexedRevisionId"
>;
export function validateRegulationDraft(d: Partial<RegulationDraft>) {
  const e: Partial<Record<keyof RegulationDraft, string>> = {};
  if (!d.title?.trim()) e.title = "Judul dokumen wajib diisi.";
  else if (d.title.trim().length > 200) e.title = "Judul maksimal 200 karakter.";
  if (!d.description?.trim()) e.description = "Deskripsi singkat wajib diisi.";
  else if (d.description.trim().length > 500) e.description = "Deskripsi maksimal 500 karakter.";
  if (!d.categoryId || !regulatoryCategories.some((c) => c.id === d.categoryId))
    e.categoryId = "Pilih kategori dokumen.";
  if (!d.publicationStatus || !Object.hasOwn(publicationLabels, d.publicationStatus))
    e.publicationStatus = "Pilih status publikasi.";
  if (!d.accessLevel || !Object.hasOwn(accessLabels, d.accessLevel))
    e.accessLevel = "Pilih tingkat akses.";
  if (!d.fileName) e.fileName = "Unggah file dokumen.";
  else {
    const error = validateRegulationFile(d.fileName, d.fileSize ?? 0, d.fileMimeType);
    if (error) e.fileName = error;
  }
  const year = d.documentYear;
  if (year !== undefined && (!Number.isInteger(year) || year < 1945 || year > 2100))
    e.documentYear = "Tahun terbit tidak valid.";
  if (d.sourceUrl && !/^https?:\/\/[^\s.]+\.[^\s]+$/i.test(d.sourceUrl))
    e.sourceUrl = "Gunakan tautan http(s) yang valid.";
  return e;
}

/** Fields safe for public/organization views and future vector payloads (never internalNotes). */
export function publicRegulationView(
  d: RegulatoryDocument,
): Omit<RegulatoryDocument, "internalNotes"> {
  const { internalNotes: _omit, ...rest } = d;
  return rest;
}

/** A document is consumable only when published and the viewer's access is sufficient. */
export function canConsumeRegulation(
  d: RegulatoryDocument,
  viewer: "guest" | "user" | "staff",
  hasPermission = false,
) {
  if (d.publicationStatus !== "published") return false;
  if (d.accessLevel === "public") return true;
  if (d.accessLevel === "registered") return viewer !== "guest" && hasPermission;
  return d.accessLevel === "internal" && viewer === "staff" && hasPermission;
}

export const regulationActions = {
  addCategory(
    name: string,
    slug: string,
  ):
    | { ok: true; category: RegulatoryCategory }
    | { ok: false; errors: { name?: string; slug?: string } } {
    const errors = validateCategory(
      name,
      slug,
      regulatoryCategories.map((c) => ({ ...c, createdAt: "" })),
    );
    if (errors.name || errors.slug) return { ok: false, errors };
    const category = { id: slug.trim(), name: name.trim(), slug: slug.trim() };
    regulatoryCategories = [...regulatoryCategories, category];
    emit();
    return { ok: true, category };
  },
  create(draft: RegulationDraft, role: DemoRole, file?: File): RegulatoryDocument {
    const errors = validateRegulationDraft(draft);
    const first = Object.values(errors)[0];
    if (first) throw new Error(first);
    const perm = regulationPermissions(role);
    if (!perm.create) throw new Error("Peran ini tidak dapat menambah dokumen.");
    if (
      (draft.publicationStatus === "published" || draft.publicationStatus === "archived") &&
      !perm.publish
    )
      throw new Error("Peran ini tidak berwenang menerbitkan dokumen.");
    const n = docs.reduce((m, d) => Math.max(m, Number(d.id.slice(4)) || 0), 0) + 1;
    const now = new Date().toISOString();
    const doc: RegulatoryDocument = {
      ...draft,
      id: `REG-${String(n).padStart(3, "0")}`,
      // This frontend workflow never starts indexing or a queue.
      indexingStatus: "not_indexed",
      version: 1,
      createdAt: now,
      updatedAt: now,
    };
    const actor = demoRoles[role].label;
    revisions = [
      ...revisions,
      {
        id: revId(doc.id, 1),
        documentId: doc.id,
        version: 1,
        fileName: draft.fileName!,
        ...(draft.fileSize && { fileSize: draft.fileSize }),
        createdAt: now,
        createdBy: actor,
        changeNote: "Versi awal",
      },
    ];
    record({ documentId: doc.id, action: "create", to: doc.publicationStatus, actor });
    rememberFile(doc.id, file);
    docs = [doc, ...docs];
    emit();
    return doc;
  },
  /**
   * Update metadata (publication status is controlled only by `transition`).
   * Replacing the file adds a revision, bumps the version and marks indexing outdated;
   * `indexedRevisionId` keeps pointing at the previously indexed revision.
   */
  update(
    id: string,
    patch: Omit<RegulationDraft, "publicationStatus" | "indexingStatus">,
    role: DemoRole,
    replacement?: {
      file: File | { name: string; size: number; type?: string };
      changeNote?: string;
    },
  ): RegulatoryDocument {
    const perm = regulationPermissions(role);
    if (!perm.edit) throw new Error("Peran ini tidak dapat mengubah dokumen.");
    const cur = docs.find((d) => d.id === id);
    if (!cur) throw new Error("Dokumen tidak ditemukan.");
    const now = new Date().toISOString();
    const actor = demoRoles[role].label;
    let next: RegulatoryDocument = {
      ...cur,
      title: patch.title,
      description: patch.description,
      categoryId: patch.categoryId,
      accessLevel: patch.accessLevel,
      updatedAt: now,
    };
    const optional = [
      "documentNumber",
      "documentYear",
      "issuingInstitution",
      "effectiveDate",
      "sourceUrl",
    ] as const;
    for (const k of [
      ...optional,
      ...(perm.viewInternalNotes ? (["internalNotes"] as const) : []),
    ]) {
      const v = patch[k];
      if (v === undefined || v === "") delete next[k];
      else (next as unknown as Record<string, unknown>)[k] = v;
    }
    if (replacement) {
      const f = replacement.file;
      const err = validateRegulationFile(f.name, f.size, f.type || undefined);
      if (err) throw new Error(err);
      const version = cur.version + 1;
      revisions = [
        ...revisions,
        {
          id: revId(id, version),
          documentId: id,
          version,
          fileName: f.name,
          fileSize: f.size,
          createdAt: now,
          createdBy: actor,
          ...(replacement.changeNote?.trim() && { changeNote: replacement.changeNote.trim() }),
        },
      ];
      next = {
        ...next,
        version,
        fileName: f.name,
        fileSize: f.size,
        ...(f.type ? { fileMimeType: f.type } : {}),
        indexingStatus: cur.indexingStatus === "not_indexed" ? "not_indexed" : "outdated",
      };
      if (!f.type) delete next.fileMimeType;
      record({
        documentId: id,
        action: "replace_file",
        actor,
        note: `Versi ${version}: ${f.name}${replacement.changeNote?.trim() ? ` — ${replacement.changeNote.trim()}` : ""}`,
      });
      if (typeof File !== "undefined" && f instanceof File) rememberFile(id, f);
    }
    const errors = validateRegulationDraft(next);
    const first = Object.values(errors)[0];
    if (first) throw new Error(first);
    record({ documentId: id, action: "update", actor });
    docs = docs.map((d) => (d.id === id ? next : d));
    emit();
    return next;
  },
  transition(id: string, action: WorkflowAction, role: DemoRole, note?: string) {
    const cur = docs.find((d) => d.id === id);
    if (!cur) throw new Error("Dokumen tidak ditemukan.");
    const rule = workflowRules[action];
    if (!rule.from.includes(cur.publicationStatus))
      throw new Error(
        `Aksi tidak tersedia untuk status ${publicationLabels[cur.publicationStatus]}.`,
      );
    if (!regulationPermissions(role)[rule.perm])
      throw new Error("Peran ini tidak berwenang melakukan aksi ini.");
    if (rule.noteRequired && !note?.trim()) throw new Error("Catatan peninjauan wajib diisi.");
    record({
      documentId: id,
      action,
      from: cur.publicationStatus,
      to: rule.to,
      actor: demoRoles[role].label,
      ...(note?.trim() && { note: note.trim() }),
    });
    const next = { ...cur, publicationStatus: rule.to, updatedAt: new Date().toISOString() };
    docs = docs.map((d) => (d.id === id ? next : d));
    emit();
    return next;
  },
  archive(id: string, role: DemoRole) {
    if (!regulationPermissions(role).archive)
      throw new Error("Peran ini tidak berwenang mengarsipkan dokumen.");
    return regulationActions.transition(id, "archive", role);
  },
  /** Mirror of the latest indexing job (src/lib/indexing.ts); never touches publication status. */
  setIndexingStatus(id: string, status: IndexingStatus, indexedRevisionId?: string) {
    docs = docs.map((d) =>
      d.id === id
        ? { ...d, indexingStatus: status, ...(indexedRevisionId && { indexedRevisionId }) }
        : d,
    );
    emit();
  },
};

export function regulationStats(list: RegulatoryDocument[]) {
  return {
    total: list.length,
    published: list.filter((d) => d.publicationStatus === "published").length,
    needsReview: list.filter((d) => d.publicationStatus === "needs_review").length,
    indexed: list.filter((d) => d.indexingStatus === "indexed").length,
  };
}

export type RegulationSort = "newest" | "oldest" | "title" | "updated";
export interface RegulationFilters {
  q?: string;
  categoryId?: string;
  publicationStatus?: string;
  accessLevel?: string;
  indexingStatus?: string;
  sort?: RegulationSort;
}
export function filterRegulations(list: RegulatoryDocument[], f: RegulationFilters) {
  const s = f.q?.trim().toLowerCase() ?? "";
  const out = list.filter(
    (d) =>
      (!s ||
        [
          d.title,
          d.description,
          d.issuingInstitution,
          d.documentNumber,
          String(d.documentYear ?? ""),
        ]
          .filter(Boolean)
          .some((v) => v?.toLowerCase().includes(s))) &&
      (!f.categoryId || d.categoryId === f.categoryId) &&
      (!f.publicationStatus || d.publicationStatus === f.publicationStatus) &&
      (!f.accessLevel || d.accessLevel === f.accessLevel) &&
      (!f.indexingStatus || d.indexingStatus === f.indexingStatus),
  );
  const sort = f.sort ?? "newest";
  return [...out].sort((a, b) =>
    sort === "title"
      ? a.title.localeCompare(b.title, "id")
      : sort === "oldest"
        ? a.createdAt.localeCompare(b.createdAt)
        : sort === "updated"
          ? b.updatedAt.localeCompare(a.updatedAt)
          : b.createdAt.localeCompare(a.createdAt),
  );
}

export type WorkflowAction = "submit" | "approve" | "return" | "withdraw" | "archive" | "restore";
type PermKey = keyof ReturnType<typeof regulationPermissions>;
export const workflowRules: Record<
  WorkflowAction,
  {
    from: PublicationStatus[];
    to: PublicationStatus;
    perm: PermKey;
    noteRequired?: boolean;
    label: string;
  }
> = {
  submit: { from: ["draft"], to: "needs_review", perm: "edit", label: "Ajukan Peninjauan" },
  approve: {
    from: ["needs_review"],
    to: "published",
    perm: "publish",
    label: "Setujui & Terbitkan",
  },
  return: {
    from: ["needs_review"],
    to: "draft",
    perm: "publish",
    noteRequired: true,
    label: "Kembalikan untuk Perbaikan",
  },
  withdraw: {
    from: ["needs_review", "published"],
    to: "draft",
    perm: "publish",
    label: "Kembalikan ke Draft",
  },
  archive: { from: ["published"], to: "archived", perm: "archive", label: "Arsipkan" },
  restore: {
    from: ["archived"],
    to: "draft",
    perm: "archive",
    noteRequired: true,
    label: "Pulihkan",
  },
};
export function availableWorkflowActions(d: RegulatoryDocument, role: DemoRole): WorkflowAction[] {
  const perm = regulationPermissions(role);
  return (Object.keys(workflowRules) as WorkflowAction[]).filter(
    (a) => workflowRules[a].from.includes(d.publicationStatus) && perm[workflowRules[a].perm],
  );
}

/** Presentation-only permissions (not real security). */
export function regulationPermissions(role: DemoRole) {
  return {
    view: true,
    create: role === "superadmin" || role === "admin",
    edit: role === "superadmin" || role === "admin",
    archive: role === "superadmin",
    publish: role === "superadmin",
    viewInternalNotes: role === "superadmin",
    viewAdminHistory: role === "superadmin" || role === "admin",
  };
}

// ---- Public library viewer simulation (presentation only; backend must enforce later) ----
export type PublicViewer = "guest" | "client" | "superadmin";
export const publicViewerLabels: Record<PublicViewer, string> = {
  guest: "Tamu",
  client: "Perwakilan Organisasi",
  superadmin: "Administrator Utama",
};
const viewerMap: Record<PublicViewer, "guest" | "user" | "staff"> = {
  guest: "guest",
  client: "user",
  superadmin: "staff",
};
/** Published documents the viewer may open, returned without internal notes. */
export function libraryDocumentsFor(list: RegulatoryDocument[], viewer: PublicViewer) {
  return list
    .filter((d) => canConsumeRegulation(d, viewerMap[viewer], viewer !== "guest"))
    .map(publicRegulationView);
}
let publicViewer: PublicViewer = "guest";
const viewerListeners = new Set<() => void>();
export const setPublicViewer = (v: PublicViewer) => {
  publicViewer = v;
  viewerListeners.forEach((l) => l());
};
export const usePublicViewer = () =>
  useSyncExternalStore(
    (l) => (viewerListeners.add(l), () => viewerListeners.delete(l)),
    () => publicViewer,
    () => "guest" as PublicViewer,
  );
/** Minimum library viewer able to open a document of this access level. */
export const libraryViewerFor = (a: AccessLevel): PublicViewer =>
  a === "public" ? "guest" : a === "registered" ? "client" : "superadmin";
const viewerRank: Record<PublicViewer, number> = { guest: 0, client: 1, superadmin: 2 };
/**
 * Citation links were already access-checked by retrieval; raise the demo library viewer so
 * the detail page matches the context that received the citation. Never lowers access.
 */
export function raiseLibraryViewer(a: AccessLevel) {
  const need = libraryViewerFor(a);
  if (viewerRank[need] > viewerRank[publicViewer]) setPublicViewer(need);
}
