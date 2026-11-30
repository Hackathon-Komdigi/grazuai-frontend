import { useSyncExternalStore } from "react";
import {
  getRegulatoryDocuments,
  regulationActions,
  type IndexingStatus,
  type RegulatoryDocument,
} from "./regulations";

/**
 * Frontend-only simulation of the future ingestion pipeline:
 * upload → text extraction → chunking → embedding → vector index (Qdrant).
 * No extraction, embedding inference, or vector database call happens here.
 * Indexing jobs are separate from publication status; a trusted backend will
 * later own jobs, build Qdrant filters, and serve search results.
 */
export type StageKey = "received" | "extraction" | "chunking" | "embedding" | "indexing";
export type StageStatus = "not_started" | "queued" | "processing" | "completed" | "failed";
export type JobStatus = "queued" | "processing" | "completed" | "failed";

export interface ProcessingStage {
  key: StageKey;
  status: StageStatus;
  startedAt?: string;
  completedAt?: string | undefined;
}
export interface IndexingJob {
  id: string;
  documentId: string;
  documentVersionId: string;
  status: JobStatus;
  stages: ProcessingStage[];
  attempt: number;
  chunkCount?: number | undefined;
  embeddingModel?: string;
  vectorCollection?: string;
  errorMessage?: string | undefined;
  createdAt: string;
  completedAt?: string | undefined;
}
export interface MockChunk {
  id: string;
  index: number;
  page: number;
  content: string;
  tokens: number;
  /** Section label for citations (e.g. "Pasal 34 — Penilaian Dampak"), when known. */
  section?: string;
  /** Curated terms for deterministic mock retrieval; never sent to the vector index. */
  keywords?: string[];
}
export interface ProcessingFixture {
  pages: number;
  characters: number;
  durationSec: number;
  /** Stage that fails on the first attempt only (deterministic retry demo). */
  failFirstAt?: StageKey | undefined;
  chunks: MockChunk[];
}

export const stageOrder: StageKey[] = [
  "received",
  "extraction",
  "chunking",
  "embedding",
  "indexing",
];
export const stageLabels: Record<StageKey, string> = {
  received: "Dokumen Diterima",
  extraction: "Ekstraksi Teks",
  chunking: "Pemecahan Teks",
  embedding: "Pembuatan Embedding",
  indexing: "Penyimpanan Indeks Vektor",
};
export const stageStatusLabels: Record<StageStatus, string> = {
  not_started: "Belum Dimulai",
  queued: "Dalam Antrean",
  processing: "Sedang Diproses",
  completed: "Selesai",
  failed: "Gagal",
};
export const stageStatusClass = (s: StageStatus) =>
  s === "completed"
    ? "status-success"
    : s === "failed"
      ? "status-danger"
      : s === "processing" || s === "queued"
        ? "status-warning"
        : "status-info";

/** Planned configuration; shown as a label only, never invoked. */
export const EMBEDDING_MODEL = "multilingual-e5-base (rencana)";
export const EMBEDDING_DIMENSIONS = 768;
export const VECTOR_COLLECTION = "grazu_regulations";
const stageFailMessages: Record<StageKey, string> = {
  received: "File tidak dapat dibaca.",
  extraction: "Ekstraksi teks gagal: struktur dokumen tidak terbaca (simulasi).",
  chunking: "Pemecahan teks gagal (simulasi).",
  embedding: "Pembuatan embedding melebihi batas waktu (simulasi).",
  indexing: "Penyimpanan indeks vektor gagal (simulasi).",
};

const passages = [
  "Ketentuan umum menjelaskan definisi, ruang lingkup, dan tujuan pengaturan dalam dokumen ini.",
  "Penyelenggara wajib menerapkan prinsip transparansi, akuntabilitas, dan pelindungan hak pengguna.",
  "Pemrosesan data harus memiliki dasar yang sah serta dibatasi pada tujuan yang telah ditetapkan.",
  "Evaluasi risiko dilakukan secara berkala dan didokumentasikan sebagai bagian dari tata kelola.",
  "Pengawasan pelaksanaan dilakukan oleh instansi berwenang sesuai ketentuan peraturan yang berlaku.",
  "Pelanggaran terhadap ketentuan dapat dikenai sanksi administratif sesuai tingkat pelanggaran.",
];

type Passage = { section: string; text: string; keywords: string[] };
/**
 * Simulated extracted passages for seeded files. Texts are paraphrased summaries for the demo,
 * not official legal wording; the UI labels them as simulated excerpts.
 */
const documentPassages: Record<string, Passage[]> = {
  "REG-001": [
    {
      section: "Pasal 1 — Ketentuan Umum",
      text: "Data pribadi adalah data tentang orang perseorangan yang teridentifikasi atau dapat diidentifikasi secara tersendiri atau dikombinasi dengan informasi lainnya, baik secara langsung maupun tidak langsung, melalui sistem elektronik atau nonelektronik.",
      keywords: ["data pribadi", "definisi", "pelindungan data", "privasi", "identifikasi"],
    },
    {
      section: "Pasal 4 — Jenis Data Pribadi",
      text: "Data pribadi yang bersifat spesifik meliputi antara lain data dan informasi kesehatan, data biometrik, data genetika, catatan kejahatan, data anak, dan data keuangan pribadi.",
      keywords: [
        "data pribadi",
        "data spesifik",
        "spesifik",
        "sensitif",
        "kesehatan",
        "biometrik",
        "genetika",
        "data anak",
        "keuangan",
      ],
    },
    {
      section: "Pasal 10 — Hak Subjek Data Pribadi",
      text: "Subjek data pribadi berhak mengajukan keberatan atas tindakan pengambilan keputusan yang hanya didasarkan pada pemrosesan secara otomatis, termasuk pemrofilan, yang menimbulkan akibat hukum atau berdampak signifikan.",
      keywords: [
        "keputusan otomatis",
        "otomatis",
        "pemrofilan",
        "profiling",
        "keberatan",
        "hak subjek",
      ],
    },
    {
      section: "Pasal 16 — Prinsip Pemrosesan",
      text: "Pemrosesan data pribadi dilakukan secara terbatas dan spesifik, sah secara hukum, sesuai tujuan, akurat, dan aman, serta data dimusnahkan atau dihapus setelah masa retensi berakhir.",
      keywords: [
        "data pribadi",
        "minimisasi",
        "retensi",
        "penghapusan",
        "prinsip pemrosesan",
        "tujuan pemrosesan",
      ],
    },
    {
      section: "Pasal 20 — Dasar Pemrosesan",
      text: "Pengendali data pribadi wajib memiliki dasar pemrosesan, antara lain persetujuan yang sah dan eksplisit, pemenuhan perjanjian, kewajiban hukum, pelindungan kepentingan vital, pelaksanaan tugas untuk kepentingan umum, atau kepentingan sah lainnya.",
      keywords: [
        "data pribadi",
        "dasar pemrosesan",
        "persetujuan",
        "consent",
        "dasar hukum",
        "kepentingan sah",
      ],
    },
    {
      section: "Pasal 34 — Penilaian Dampak Pelindungan Data Pribadi",
      text: "Pengendali data pribadi wajib melakukan penilaian dampak pelindungan data pribadi apabila pemrosesan memiliki potensi risiko tinggi, antara lain pengambilan keputusan otomatis, pemrosesan data spesifik, pemrosesan skala besar, dan penggunaan teknologi baru.",
      keywords: [
        "data pribadi",
        "penilaian dampak",
        "dpia",
        "risiko tinggi",
        "penilaian risiko",
        "risiko",
        "skala besar",
        "teknologi baru",
      ],
    },
    {
      section: "Pasal 46 — Kegagalan Pelindungan Data Pribadi",
      text: "Dalam hal terjadi kegagalan pelindungan data pribadi, pengendali wajib menyampaikan pemberitahuan tertulis paling lambat 3 x 24 jam kepada subjek data pribadi dan lembaga.",
      keywords: [
        "data pribadi",
        "kebocoran",
        "insiden",
        "kegagalan pelindungan",
        "pemberitahuan",
        "pelanggaran data",
      ],
    },
    {
      section: "Pasal 57 — Sanksi Administratif",
      text: "Pelanggaran kewajiban pengendali dan prosesor data pribadi dapat dikenai sanksi administratif berupa peringatan tertulis, penghentian sementara kegiatan pemrosesan, penghapusan atau pemusnahan data pribadi, dan/atau denda administratif.",
      keywords: ["sanksi", "denda", "administratif", "pelanggaran"],
    },
  ],
  "REG-002": [
    {
      section: "Ruang Lingkup — Nilai Etika",
      text: "Surat edaran ini memuat nilai etika kecerdasan artifisial: inklusivitas, kemanusiaan, keamanan, aksesibilitas, transparansi, kredibilitas dan akuntabilitas, pelindungan data pribadi, pembangunan dan lingkungan berkelanjutan, serta kekayaan intelektual.",
      keywords: ["nilai etika", "sembilan nilai", "etika", "pedoman etika", "prinsip etika"],
    },
    {
      section: "Nilai Etika — Inklusivitas dan Kemanusiaan",
      text: "Penyelenggaraan kecerdasan artifisial memperhatikan nilai inklusivitas, kesetaraan, dan keadilan tanpa diskriminasi, serta nilai kemanusiaan dengan menghormati hak asasi dan martabat manusia.",
      keywords: [
        "inklusivitas",
        "inklusif",
        "bias",
        "diskriminasi",
        "keadilan",
        "kemanusiaan",
        "hak asasi",
        "martabat",
      ],
    },
    {
      section: "Nilai Etika — Keamanan dan Aksesibilitas",
      text: "Kecerdasan artifisial diselenggarakan dengan menjaga keamanan pengguna dan data yang diproses, serta dapat diakses secara inklusif oleh setiap pengguna, termasuk penyandang disabilitas.",
      keywords: ["keamanan", "aksesibilitas", "disabilitas", "penyalahgunaan"],
    },
    {
      section: "Nilai Etika — Transparansi",
      text: "Penyelenggaraan kecerdasan artifisial dilandasi transparansi atas data yang digunakan dan keterlibatan AI dalam layanan, untuk mencegah penyalahgunaan data dalam pengembangan teknologi.",
      keywords: ["transparansi", "pemberitahuan", "penjelasan", "keterbukaan"],
    },
    {
      section: "Nilai Etika — Kredibilitas dan Akuntabilitas",
      text: "Informasi yang dihasilkan kecerdasan artifisial harus dapat dipercaya, dan penyelenggara bertanggung jawab atas pemanfaatan serta dampak sistem yang dioperasikan.",
      keywords: ["akuntabilitas", "kredibilitas", "tanggung jawab", "penanggung jawab", "audit"],
    },
    {
      section: "Nilai Etika — Pelindungan Data Pribadi",
      text: "Penyelenggaraan kecerdasan artifisial wajib menjamin pelindungan data pribadi sesuai ketentuan peraturan perundang-undangan.",
      keywords: ["data pribadi", "privasi", "pelindungan data"],
    },
    {
      section: "Nilai Etika — Keberlanjutan dan Kekayaan Intelektual",
      text: "Pengembangan kecerdasan artifisial mempertimbangkan dampak terhadap manusia dan lingkungan secara berkelanjutan, serta menghormati pelindungan hak kekayaan intelektual.",
      keywords: [
        "berkelanjutan",
        "lingkungan",
        "energi",
        "kekayaan intelektual",
        "lisensi",
        "hak cipta",
      ],
    },
    {
      section: "Tanggung Jawab Penyelenggara",
      text: "Pelaku usaha dan penyelenggara sistem elektronik memastikan kecerdasan artifisial tidak menjadi penentu tunggal kebijakan atau keputusan yang menyangkut kemanusiaan, sehingga pengawasan manusia tetap diperlukan.",
      keywords: [
        "pengawasan manusia",
        "keputusan akhir",
        "kemanusiaan",
        "tanggung jawab",
        "penyelenggara",
        "otomatis",
      ],
    },
  ],
  "REG-005": [
    {
      section: "Pasal 3 — Kewajiban Penyelenggara Sistem Elektronik",
      text: "Setiap penyelenggara sistem elektronik harus menyelenggarakan sistem elektronik secara andal dan aman serta bertanggung jawab terhadap beroperasinya sistem elektronik sebagaimana mestinya.",
      keywords: [
        "sistem elektronik",
        "andal",
        "keamanan",
        "keamanan sistem",
        "penyelenggara sistem elektronik",
      ],
    },
    {
      section: "Pendaftaran Penyelenggara Sistem Elektronik",
      text: "Penyelenggara sistem elektronik melakukan pendaftaran sebelum sistem elektronik mulai digunakan oleh pengguna.",
      keywords: ["pendaftaran", "sistem elektronik", "pse"],
    },
    {
      section: "Rekam Jejak Audit",
      text: "Penyelenggara menyediakan rekam jejak audit atas kegiatan penyelenggaraan sistem elektronik untuk keperluan pengawasan, penegakan hukum, penyelesaian sengketa, verifikasi, dan pengujian.",
      keywords: ["audit", "jejak audit", "rekam jejak", "log", "pengawasan"],
    },
  ],
  "REG-006": [
    {
      section: "Langkah 1 — Inventarisasi Use Case",
      text: "Setiap produk AI dicatat dalam registri beserta tujuan, pengguna sasaran, jenis model, dan data yang diproses sebelum penilaian risiko dimulai.",
      keywords: ["inventarisasi", "registri", "use case"],
    },
    {
      section: "Langkah 2 — Identifikasi Indikator Risiko",
      text: "Penilai mengidentifikasi indikator risiko seperti data spesifik, keputusan otomatis, dan sektor berdampak tinggi berdasarkan narasi use case.",
      keywords: ["indikator risiko", "penilaian risiko", "risiko", "klasifikasi risiko"],
    },
    {
      section: "Langkah 3 — Klasifikasi dan Peninjauan",
      text: "Hasil klasifikasi awal ditinjau oleh peninjau manusia sebelum dicatat sebagai keputusan, dan evaluasi risiko diulang secara berkala.",
      keywords: ["evaluasi risiko", "berkala", "peninjau manusia", "klasifikasi"],
    },
  ],
  "REG-007": [
    {
      section: "Bab 2 — Ruang Lingkup Uji",
      text: "Uji red teaming hanya dilakukan terhadap endpoint yang telah diverifikasi kepemilikannya dan berada di lingkungan non-produksi, kecuali terdapat persetujuan tertulis.",
      keywords: [
        "red teaming",
        "red team",
        "endpoint",
        "uji keamanan",
        "pengujian keamanan",
        "penetrasi",
      ],
    },
    {
      section: "Bab 3 — Skenario Prompt Injection",
      text: "Skenario uji mencakup injeksi instruksi langsung dan tidak langsung, upaya membocorkan system prompt, serta jailbreak; setiap skenario dicatat beserta respons model.",
      keywords: ["prompt injection", "injeksi", "system prompt", "jailbreak", "kebocoran prompt"],
    },
    {
      section: "Bab 4 — Pelaporan dan Tindak Lanjut",
      text: "Temuan diklasifikasikan berdasarkan tingkat keparahan dan ditindaklanjuti dengan rencana perbaikan yang ditinjau penanggung jawab sistem.",
      keywords: ["temuan", "keparahan", "perbaikan", "mitigasi", "penyalahgunaan"],
    },
  ],
  "REG-008": [
    {
      section: "Prinsip AI Bertanggung Jawab",
      text: "Penyelenggara layanan publik dianjurkan menerapkan prinsip transparansi, akuntabilitas, dan pengawasan manusia dalam pemanfaatan AI.",
      keywords: ["ai bertanggung jawab", "layanan publik", "transparansi", "akuntabilitas"],
    },
  ],
};

function makeChunks(docId: string, pages: number, count: number): MockChunk[] {
  const specific = documentPassages[docId] ?? [];
  return Array.from({ length: count }, (_, i) => {
    const p = specific[i];
    const content = p
      ? p.text
      : `${passages[i % passages.length]} Bagian ${i + 1} dari dokumen ${docId}.`;
    return {
      id: `${docId}-c${String(i + 1).padStart(3, "0")}`,
      index: i,
      page: Math.min(pages, Math.floor((i * pages) / count) + 1),
      content,
      tokens: Math.ceil(content.length / 4),
      ...(p && { section: p.section, keywords: p.keywords }),
    };
  });
}
const fx = (
  id: string,
  pages: number,
  characters: number,
  chunks: number,
  durationSec: number,
  failFirstAt?: StageKey,
): [string, ProcessingFixture] => [
  id,
  { pages, characters, durationSec, failFirstAt, chunks: makeChunks(id, pages, chunks) },
];

/** Fixtures exist only for seeded demo files; uploaded files get no invented statistics. */
export const processingFixtures: Record<string, ProcessingFixture> = Object.fromEntries([
  fx("REG-001", 48, 126_400, 18, 42),
  fx("REG-002", 12, 31_200, 8, 14),
  fx("REG-005", 64, 171_900, 22, 57),
  fx("REG-006", 9, 18_700, 6, 11, "extraction"),
  fx("REG-007", 36, 92_300, 14, 33),
  fx("REG-008", 20, 40_800, 10, 19),
]);
export const getFixture = (docId: string) => processingFixtures[docId];

/** Payload intended for the vector index. Never includes internal notes or credentials. */
export interface VectorPayload {
  document_id: string;
  document_version_id: string;
  chunk_id: string;
  title: string;
  category_id: string;
  publication_status: string;
  access_level: string;
  issuing_institution: string | null;
  document_year: number | null;
  effective_date: string | null;
  page_number: number;
  chunk_index: number;
  section: string | null;
  content: string;
  embedding_model: string;
  indexed_at: string | null;
}
export function buildVectorPayload(
  doc: RegulatoryDocument,
  versionId: string,
  chunk: MockChunk,
  indexedAt?: string,
): VectorPayload {
  return {
    document_id: doc.id,
    document_version_id: versionId,
    chunk_id: chunk.id,
    title: doc.title,
    category_id: doc.categoryId,
    publication_status: doc.publicationStatus,
    access_level: doc.accessLevel,
    issuing_institution: doc.issuingInstitution ?? null,
    document_year: doc.documentYear ?? null,
    effective_date: doc.effectiveDate ?? null,
    page_number: chunk.page,
    chunk_index: chunk.index,
    section: chunk.section ?? null,
    content: chunk.content,
    embedding_model: EMBEDDING_MODEL,
    indexed_at: indexedAt ?? null,
  };
}

const freshStages = (): ProcessingStage[] =>
  stageOrder.map((key) => ({ key, status: "not_started" }));
const versionId = (d: RegulatoryDocument) => `${d.id}-v${d.version}`;

let jobs: IndexingJob[] = [];
const seedJobs = (): IndexingJob[] =>
  getRegulatoryDocuments()
    .filter((d) => d.indexingStatus === "indexed" && d.indexedRevisionId && getFixture(d.id))
    .map((d) => ({
      id: `JOB-${d.id}-seed`,
      documentId: d.id,
      documentVersionId: d.indexedRevisionId!,
      status: "completed" as const,
      attempt: 1,
      stages: stageOrder.map((key) => ({ key, status: "completed" as const })),
      chunkCount: getFixture(d.id)!.chunks.length,
      embeddingModel: EMBEDDING_MODEL,
      vectorCollection: VECTOR_COLLECTION,
      createdAt: d.updatedAt,
      completedAt: d.updatedAt,
    }));
jobs = seedJobs();
const initialJobs = jobs;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const timers = new Set<ReturnType<typeof setTimeout>>();

export const useIndexingJobs = () =>
  useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    () => jobs,
    () => initialJobs,
  );
export const latestJob = (list: IndexingJob[], docId: string) =>
  list.filter((j) => j.documentId === docId).at(-1);
export const getIndexingJobs = () => jobs;
export function resetIndexingJobs() {
  timers.forEach(clearTimeout);
  timers.clear();
  jobs = seedJobs();
  emit();
}

const toDocStatus: Record<JobStatus, IndexingStatus> = {
  queued: "queued",
  processing: "processing",
  completed: "indexed",
  failed: "failed",
};
function patchJob(id: string, fn: (j: IndexingJob) => IndexingJob) {
  jobs = jobs.map((j) => (j.id === id ? fn(j) : j));
  const j = jobs.find((x) => x.id === id)!;
  regulationActions.setIndexingStatus(
    j.documentId,
    toDocStatus[j.status],
    j.status === "completed" ? j.documentVersionId : undefined,
  );
  emit();
}

/**
 * Advance one stage. Exposed so tests can step deterministically;
 * the UI drives it with timers via `startIndexing`.
 */
export function advanceJob(jobId: string): IndexingJob | undefined {
  const job = jobs.find((j) => j.id === jobId);
  if (!job || job.status === "completed" || job.status === "failed") return job;
  const fixture = getFixture(job.documentId);
  const now = new Date().toISOString();
  const i = job.stages.findIndex((s) => s.status !== "completed");
  const stage = job.stages[i];
  if (!stage) return job;
  if (stage.status !== "processing") {
    patchJob(jobId, (j) => ({
      ...j,
      status: "processing",
      stages: j.stages.map((s, k) =>
        k === i ? { ...s, status: "processing", startedAt: now } : s,
      ),
    }));
  } else if (fixture?.failFirstAt === stage.key && job.attempt === 1) {
    patchJob(jobId, (j) => ({
      ...j,
      status: "failed",
      errorMessage: stageFailMessages[stage.key],
      stages: j.stages.map((s, k) => (k === i ? { ...s, status: "failed" } : s)),
    }));
  } else {
    const last = i === stageOrder.length - 1;
    patchJob(jobId, (j) => ({
      ...j,
      ...(last && {
        status: "completed" as const,
        completedAt: now,
        chunkCount: fixture?.chunks.length,
      }),
      stages: j.stages.map((s, k) =>
        k === i
          ? { ...s, status: "completed", completedAt: now }
          : k === i + 1
            ? { ...s, status: "queued" }
            : s,
      ),
    }));
  }
  return jobs.find((j) => j.id === jobId);
}

export type IndexingAction = "start" | "retry" | "reindex";
/** UI action boundary; a backend call (e.g. POST /indexing-jobs) replaces this later. */
export function startIndexing(
  docId: string,
  action: IndexingAction,
  opts: { autoRun?: boolean; stepMs?: number } = {},
): IndexingJob {
  const doc = getRegulatoryDocuments().find((d) => d.id === docId);
  if (!doc?.fileName) throw new Error("Dokumen belum memiliki file untuk diproses.");
  const prev = latestJob(jobs, docId);
  if (prev && (prev.status === "queued" || prev.status === "processing"))
    throw new Error("Pemrosesan dokumen sedang berjalan.");
  const job: IndexingJob = {
    id: `JOB-${docId}-${jobs.filter((j) => j.documentId === docId).length + 1}`,
    documentId: docId,
    documentVersionId: versionId(doc),
    status: "queued",
    attempt: action === "retry" && prev ? prev.attempt + 1 : 1,
    stages: freshStages().map((s, k) => (k === 0 ? { ...s, status: "queued" } : s)),
    embeddingModel: EMBEDDING_MODEL,
    vectorCollection: VECTOR_COLLECTION,
    createdAt: new Date().toISOString(),
  };
  jobs = [...jobs, job];
  regulationActions.setIndexingStatus(docId, "queued");
  emit();
  if (opts.autoRun !== false) {
    const tick = () => {
      const t = setTimeout(() => {
        timers.delete(t);
        const j = advanceJob(job.id);
        if (j && (j.status === "queued" || j.status === "processing")) tick();
      }, opts.stepMs ?? 450);
      timers.add(t);
    };
    tick();
  }
  return job;
}
export const indexingActionLabels: Record<IndexingAction, string> = {
  start: "Proses Dokumen",
  retry: "Coba Lagi",
  reindex: "Indeks Ulang",
};
