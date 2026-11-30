import { resolveOrganization } from "./admin-orgs";
import { useSyncExternalStore } from "react";
import { normalizeRegion, validateRegion, type RegionScope } from "@/lib/regions";
import { getGrants, type DemoRole } from "@/lib/demo-roles";

export type RiskLevel = "Rendah" | "Sedang" | "Tinggi";
// Status alur registrasi — terpisah dari klasifikasi risiko dan hasil penilaian kepatuhan.
export type RegistrationStatus =
  "draft" | "registered" | "under_review" | "approved" | "rejected" | "needs_revision";
export const registrationStatusLabels = {
  draft: "Draf",
  registered: "Didaftarkan",
  under_review: "Sedang Direview",
  approved: "Sudah Direview - Disetujui",
  rejected: "Sudah Direview - Ditolak",
  needs_revision: "Sudah Direview - Perlu Perbaikan",
} as const;
export type RegistrationStatusLabel = (typeof registrationStatusLabels)[RegistrationStatus];
export const reviewedStatuses: RegistrationStatus[] = ["approved", "rejected", "needs_revision"];
export type WorkflowActor = { actorId: string; name: string; role: DemoRole; orgKey: string };
export type RegistrationReview = {
  status: RegistrationStatus;
  actorId: string;
  actor: string;
  note?: string | undefined;
  createdAt: string;
  revision: number;
};
export type UseCaseInformation = Omit<
  UseCase,
  | "id"
  | "status"
  | "registrationStatus"
  | "date"
  | "updatedAt"
  | "revision"
  | "reviewNote"
  | "lastReview"
  | "awaitingReview"
  | "revisions"
>;

export interface UseCase {
  id: string;
  name: string;
  canEdit?: boolean;
  history?: {
    id?: string;
    previousStatus: RegistrationStatus | null;
    newStatus: RegistrationStatus;
    actor: string;
    note?: string | null;
    createdAt: string;
  }[];
  /** Stable organization link key (legacy-compatible). */
  org: string;
  /** Stable organization master ID; resolved from `org` for legacy records. */
  organizationId?: string | undefined;
  description: string;
  systemType: string;
  devStatus: string;
  sector: string;
  priorityArea: string;
  province: string;
  city: string;
  /** Kode wilayah (identifier utama); opsional untuk kompatibilitas data lama. */
  provinceCode?: string | null;
  cityCode?: string | null;
  regionScope?: RegionScope | null;
  targetUsers: string;
  targetUserCategories?: string[];
  purpose: string;
  modelType: string;
  modelProvider: string;
  supportingRepositoryUrl?: string;
  dataSource: string;
  fineTuning?: "" | "Ya" | "Tidak";
  dataTypes: string;
  processedDataCategories?: string[];
  technicalCoordinatorName?: string;
  technicalCoordinatorEmail?: string;
  personalData: "Ya" | "Tidak";
  sensitiveData: "Ya" | "Tidak";
  risk: RiskLevel;
  impact: string;
  humanOversight: string;
  mitigation: string;
  securityPolicy: string;
  /** Compatibility label derived from registrationStatus for existing modules. */
  status: RegistrationStatusLabel;
  registrationStatus: RegistrationStatus;
  awaitingReview: boolean;
  lastReview?: RegistrationReview | undefined;
  revisions: {
    revision: number;
    information: UseCaseInformation;
    review?: RegistrationReview | undefined;
    reviewNote?: string | undefined;
    previousStatus: RegistrationStatus;
    savedAt: string;
  }[];
  date: string;
  /** Tanggal pembaruan terakhir (isi atau status). */
  updatedAt: string;
  /** Nomor revisi setelah review; 0 = belum pernah direview ulang. */
  revision: number;
  /** Catatan reviewer terakhir, bila ada. */
  reviewNote?: string | undefined;
}

export type RegistrationHistoryEvent = {
  id: string;
  useCaseId: string;
  previousStatus: RegistrationStatus | null;
  newStatus: RegistrationStatus;
  actorId: string;
  actor: string;
  note?: string | undefined;
  createdAt: string;
};

export const sectors = [
  "Pemerintahan",
  "Keuangan",
  "Kesehatan",
  "Pendidikan",
  "Pertanian",
  "Transportasi",
  "Energi",
  "Perdagangan",
];
export const riskLevels: RiskLevel[] = ["Rendah", "Sedang", "Tinggi"];
export const statuses: RegistrationStatusLabel[] = Object.values(registrationStatusLabels);
export const registrationStatuses = Object.keys(registrationStatusLabels) as RegistrationStatus[];
const now = () => new Date().toISOString();
export function formatRegistrationDate(value: string) {
  // Preserve legacy fixture values while avoiding browser-dependent Indonesian date parsing.
  const legacy = /^(\d{1,2}) (Jan|Feb|Mar|Apr|Mei|Jun|Jul|Agu|Sep|Okt|Nov|Des) (\d{4})$/.exec(
    value,
  );
  if (legacy) {
    const months = [
      "Jan",
      "Feb",
      "Mar",
      "Apr",
      "Mei",
      "Jun",
      "Jul",
      "Agu",
      "Sep",
      "Okt",
      "Nov",
      "Des",
    ];
    const date = new Date(
      Date.UTC(Number(legacy[3]), months.indexOf(legacy[2] ?? ""), Number(legacy[1])),
    );
    return date.toLocaleDateString("id-ID", { dateStyle: "medium", timeZone: "UTC" });
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" });
}
const statusCode = (label: RegistrationStatusLabel): RegistrationStatus =>
  registrationStatuses.find((code) => registrationStatusLabels[code] === label) ?? "registered";

const base = (
  u: Partial<UseCase> &
    Pick<
      UseCase,
      | "id"
      | "name"
      | "org"
      | "sector"
      | "province"
      | "city"
      | "risk"
      | "status"
      | "date"
      | "description"
    >,
): UseCase => ({
  systemType: "Sistem pendukung keputusan",
  devStatus: "Produksi",
  priorityArea: "Layanan publik",
  targetUsers: "Masyarakat umum",
  purpose: "Meningkatkan efisiensi dan kualitas layanan.",
  modelType: "Machine learning terawasi",
  modelProvider: "Dikembangkan internal",
  dataSource: "Data operasional internal",
  dataTypes: "Data terstruktur",
  personalData: "Tidak",
  sensitiveData: "Tidak",
  impact: "Dampak terbatas pada pengalaman pengguna.",
  humanOversight: "Petugas meninjau setiap keluaran sebelum digunakan.",
  mitigation: "Pemantauan kinerja model secara berkala.",
  securityPolicy: "Mengikuti kebijakan keamanan informasi organisasi.",
  revision: 0,
  revisions: [],
  registrationStatus: statusCode(u.status),
  awaitingReview: u.status === "Didaftarkan",
  ...u,
  updatedAt: u.updatedAt ?? u.date,
});

const initial: UseCase[] = [
  base({
    id: "UC-001",
    name: "Asisten Layanan Publik",
    org: "Kementerian Pelayanan Publik",
    sector: "Pemerintahan",
    province: "DKI Jakarta",
    city: "Jakarta Pusat",
    risk: "Rendah",
    status: "Didaftarkan",
    date: "09 Okt 2026",
    description: "Chatbot untuk menjawab pertanyaan masyarakat tentang layanan administrasi.",
    systemType: "Asisten percakapan",
    modelType: "Large language model",
    modelProvider: "Penyedia model komersial",
  }),
  base({
    id: "UC-002",
    name: "Deteksi Anomali Transaksi",
    org: "Bank Nusantara",
    sector: "Keuangan",
    province: "DKI Jakarta",
    city: "Jakarta Selatan",
    risk: "Tinggi",
    status: "Sedang Direview",
    date: "09 Okt 2026",
    description: "Deteksi pola transaksi mencurigakan untuk pencegahan penipuan.",
    personalData: "Ya",
    sensitiveData: "Ya",
    priorityArea: "Keamanan finansial",
    targetUsers: "Analis fraud internal",
  }),
  base({
    id: "UC-003",
    name: "Analisis Citra Medis",
    org: "RS Sehat Indonesia",
    sector: "Kesehatan",
    province: "Jawa Barat",
    city: "Bandung",
    risk: "Tinggi",
    status: "Sedang Direview",
    date: "08 Okt 2026",
    description: "Membantu radiolog mendeteksi kelainan pada citra rontgen dada.",
    modelType: "Computer vision",
    personalData: "Ya",
    sensitiveData: "Ya",
    targetUsers: "Dokter radiologi",
    priorityArea: "Kesehatan",
  }),
  base({
    id: "UC-004",
    name: "Rekomendasi Pembelajaran",
    org: "Universitas Cendekia",
    sector: "Pendidikan",
    province: "DI Yogyakarta",
    city: "Sleman",
    risk: "Sedang",
    status: "Sudah Direview - Perlu Perbaikan",
    date: "08 Okt 2026",
    reviewNote: "Silakan lengkapi informasi teknologi dan dataset fine-tuning.",
    description: "Rekomendasi materi kuliah sesuai capaian belajar mahasiswa.",
    personalData: "Ya",
    targetUsers: "Mahasiswa",
    priorityArea: "Pendidikan",
  }),
  base({
    id: "UC-005",
    name: "Prediksi Hasil Pertanian",
    org: "Agri Teknologi Indonesia",
    sector: "Pertanian",
    province: "Jawa Timur",
    city: "Malang",
    risk: "Rendah",
    status: "Sudah Direview - Disetujui",
    date: "07 Okt 2026",
    description: "Prakiraan hasil panen berdasarkan data cuaca dan citra satelit.",
    dataSource: "Data cuaca dan citra satelit publik",
    targetUsers: "Petani dan penyuluh",
    priorityArea: "Ketahanan pangan",
  }),
  base({
    id: "UC-006",
    name: "Optimasi Rute Logistik",
    org: "Nusa Logistik",
    sector: "Transportasi",
    province: "Sumatera Utara",
    city: "Medan",
    risk: "Rendah",
    status: "Didaftarkan",
    date: "06 Okt 2026",
    description: "Optimasi rute pengiriman untuk menekan waktu dan biaya distribusi.",
    devStatus: "Uji coba",
    targetUsers: "Tim operasional",
  }),
  base({
    id: "UC-007",
    name: "Prakiraan Beban Listrik",
    org: "Energi Daya Nusantara",
    sector: "Energi",
    province: "Kalimantan Timur",
    city: "Balikpapan",
    risk: "Sedang",
    status: "Sudah Direview - Ditolak",
    date: "05 Okt 2026",
    reviewNote: "Deklarasi mitigasi risiko belum memadai untuk beban kritikal.",
    description: "Prakiraan kebutuhan beban listrik harian per gardu induk.",
    modelType: "Model deret waktu",
    targetUsers: "Operator jaringan",
  }),
  base({
    id: "UC-008",
    name: "Penilaian Kredit UMKM",
    org: "Koperasi Digital Sejahtera",
    sector: "Perdagangan",
    province: "Sulawesi Selatan",
    city: "Makassar",
    risk: "Tinggi",
    status: "Didaftarkan",
    date: "04 Okt 2026",
    description: "Penilaian kelayakan kredit pelaku UMKM berbasis data transaksi.",
    personalData: "Ya",
    devStatus: "Pengembangan",
    targetUsers: "Pelaku UMKM",
  }),
];

const initialHistory: RegistrationHistoryEvent[] = [];

let state = initial;
let history = initialHistory;
const listeners = new Set<() => void>();
const subscribe = (l: () => void) => (listeners.add(l), () => listeners.delete(l));
const emit = () => listeners.forEach((l) => l());

export function useUseCases() {
  return useSyncExternalStore(
    subscribe,
    () => state,
    () => initial,
  );
}

export const getUseCases = () => state;
export const getUseCase = (id: string) => state.find((u) => u.id === id);

export function useRegistrationHistory(useCaseId: string) {
  const all = useSyncExternalStore(
    subscribe,
    () => history,
    () => initialHistory,
  );
  return all.filter((e) => e.useCaseId === useCaseId);
}
export const getRegistrationHistory = (useCaseId: string) =>
  history.filter((e) => e.useCaseId === useCaseId);

let historySeq = initialHistory.length;
function appendHistory(
  useCaseId: string,
  previousStatus: RegistrationStatus | null,
  newStatus: RegistrationStatus,
  actor: WorkflowActor,
  note?: string,
) {
  historySeq += 1;
  history = [
    {
      id: `RH-${String(historySeq).padStart(3, "0")}`,
      useCaseId,
      previousStatus,
      newStatus,
      actorId: actor.actorId,
      actor: actor.name,
      note,
      createdAt: now(),
    },
    ...history,
  ];
}

function resolveRegion(
  data: Pick<UseCase, "province" | "city" | "provinceCode" | "cityCode" | "regionScope">,
) {
  const n = normalizeRegion(data.province, data.city);
  const region = {
    provinceCode: data.provinceCode ?? n?.provinceCode ?? null,
    provinceName: data.province,
    cityCode: data.cityCode ?? n?.cityCode ?? null,
    cityName: data.city,
    scope: data.regionScope ?? n?.scope ?? null,
  };
  const err = validateRegion(region);
  if (err.province || err.city) throw new Error(err.province ?? err.city);
  return region;
}

export function addUseCase(
  data: UseCaseInformation,
  actor?: WorkflowActor,
  authoritative?: { id: string; name: string; registrationId: string },
): UseCase {
  if (actor) {
    if (!canCreateUseCase(actor.role))
      throw new Error("Anda tidak memiliki izin mendaftarkan use case.");
    if (actor.role === "client" && data.org !== actor.orgKey)
      throw new Error("Use case hanya dapat didaftarkan untuk organisasi Anda.");
  }
  const organization = authoritative
    ? { id: authoritative.id, key: authoritative.name, isActive: true }
    : resolveOrganization({
        organizationId: data.organizationId ?? null,
        org: data.org,
      });
  if (!organization)
    throw new Error("Organisasi tidak ditemukan. Pilih organisasi yang terdaftar.");
  if (!organization.isActive) throw new Error("Organisasi nonaktif tidak dapat dipilih.");
  const region = resolveRegion(data);
  const id = authoritative?.registrationId ?? `UC-${String(state.length + 1).padStart(3, "0")}`;
  const date = now();
  const record: UseCase = {
    ...data,
    org: organization.key,
    organizationId: organization.id,
    provinceCode: region.provinceCode,
    cityCode: region.cityCode,
    regionScope: region.scope,
    id,
    status: "Didaftarkan",
    date,
    updatedAt: date,
    revision: 0,
    registrationStatus: "registered",
    awaitingReview: true,
    revisions: [],
  };
  state = [record, ...state];
  appendHistory(
    id,
    null,
    "registered",
    actor ?? { actorId: data.org, name: data.org, role: "client", orgKey: data.org },
  );
  emit();
  return record;
}

/** Frontend-only rules shared by page gates and repository writes. */
export const canCreateUseCase = (role: DemoRole) =>
  getGrants()[role].has("usecases.create") && getGrants()[role].has("usecases.read");

export const isAuthoritativeOrganizationId = (value: string | undefined) =>
  Boolean(value && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value));

export function canEditUseCase(
  uc: UseCase,
  role: DemoRole,
  orgKey: string,
  activeOrganizationIds?: readonly string[],
): boolean {
  return (
    role === "client" &&
    getGrants()[role].has("usecases.update") &&
    getGrants()[role].has("usecases.read") &&
    (isAuthoritativeOrganizationId(uc.organizationId) && activeOrganizationIds
      ? activeOrganizationIds.includes(uc.organizationId!)
      : uc.org === orgKey) &&
    uc.registrationStatus !== "under_review"
  );
}
export const canReviewUseCase = (role: DemoRole) =>
  (role === "admin" || role === "superadmin") &&
  getGrants()[role].has("usecases.review") &&
  getGrants()[role].has("usecases.read");

/** Recheck the current record before a dialog commits, then reuse registration history. */
export function mutateUseCaseDocuments(id: string, actor: WorkflowActor, mutate: () => void) {
  const current = getUseCase(id);
  if (!current || !canEditUseCase(current, actor.role, actor.orgKey))
    throw new Error("Anda tidak memiliki izin mengubah dokumen use case ini.");
  mutate();
  updateUseCase(id, current, actor);
}

export function updateUseCase(id: string, data: UseCaseInformation, actor: WorkflowActor): UseCase {
  const current = getUseCase(id);
  if (!current) throw new Error("Use case tidak ditemukan.");
  if (!canEditUseCase(current, actor.role, actor.orgKey))
    throw new Error(
      current.registrationStatus === "under_review"
        ? "Data tidak dapat diubah selama proses review berlangsung."
        : "Anda tidak memiliki izin mengubah use case ini.",
    );
  if (data.org !== current.org) throw new Error("Organisasi pemilik use case tidak dapat diubah.");
  const region = resolveRegion(data);
  const wasReviewed = reviewedStatuses.includes(current.registrationStatus);
  const date = now();
  const {
    id: _id,
    status: _status,
    registrationStatus: _registrationStatus,
    date: _date,
    updatedAt: _updatedAt,
    revision: _revision,
    reviewNote: _note,
    lastReview: _review,
    awaitingReview: _awaiting,
    revisions: _revisions,
    ...previousInformation
  } = current;
  const next: UseCase = {
    ...current,
    ...data,
    org: current.org,
    organizationId: current.organizationId ?? resolveOrganization({ org: current.org })?.id,
    id: current.id,
    date: current.date,
    lastReview: current.lastReview,
    provinceCode: region.provinceCode,
    cityCode: region.cityCode,
    regionScope: region.scope,
    updatedAt: date,
    registrationStatus: "registered",
    status: registrationStatusLabels.registered,
    awaitingReview: true,
    reviewNote: wasReviewed ? undefined : current.reviewNote,
    revision: wasReviewed ? current.revision + 1 : current.revision,
    revisions: wasReviewed
      ? [
          ...current.revisions,
          {
            revision: current.revision,
            information: previousInformation,
            review: current.lastReview,
            reviewNote: current.reviewNote,
            previousStatus: current.registrationStatus,
            savedAt: date,
          },
        ]
      : current.revisions,
  };
  state = state.map((u) => (u.id === id ? next : u));
  appendHistory(
    id,
    current.registrationStatus,
    "registered",
    actor,
    wasReviewed
      ? `Revisi ${next.revision} diajukan dan menunggu siklus review baru.${current.reviewNote ? ` Catatan sebelumnya: ${current.reviewNote}` : ""}`
      : "Informasi use case diperbarui.",
  );
  emit();
  return next;
}
export type ReviewAction = "start" | "approve" | "reject" | "revise" | "reopen";
export function reviewUseCase(
  id: string,
  action: ReviewAction,
  actor: WorkflowActor,
  note?: string,
): UseCase {
  if (!canReviewUseCase(actor.role)) throw new Error("Anda tidak memiliki izin melakukan review.");
  const current = getUseCase(id);
  if (!current) throw new Error("Use case tidak ditemukan.");
  const transitions: Record<ReviewAction, { from: RegistrationStatus; to: RegistrationStatus }> = {
    start: { from: "registered", to: "under_review" },
    approve: { from: "under_review", to: "approved" },
    reject: { from: "under_review", to: "rejected" },
    revise: { from: "under_review", to: "needs_revision" },
    reopen: { from: "approved", to: "under_review" },
  };
  const t = transitions[action];
  if (current.registrationStatus !== t.from)
    throw new Error("Aksi tidak tersedia untuk status registrasi saat ini.");
  if (action === "revise" && !note?.trim())
    throw new Error("Catatan review wajib diisi saat meminta perbaikan.");
  const date = now();
  const next: UseCase = {
    ...current,
    registrationStatus: t.to,
    status: registrationStatusLabels[t.to],
    updatedAt: date,
    awaitingReview: false,
    reviewNote:
      action === "reopen"
        ? current.reviewNote
        : action === "start"
          ? undefined
          : note?.trim() || undefined,
    lastReview:
      action === "start" || action === "reopen"
        ? current.lastReview
        : {
            status: t.to,
            actorId: actor.actorId,
            actor: actor.name,
            note: note?.trim() || undefined,
            createdAt: date,
            revision: current.revision,
          },
  };
  state = state.map((u) => (u.id === id ? next : u));
  appendHistory(id, current.registrationStatus, t.to, actor, note?.trim() || undefined);
  emit();
  return next;
}

export function filterUseCases(
  list: UseCase[],
  q: string,
  sector: string,
  risk: string,
  status: string,
) {
  const s = q.trim().toLowerCase();
  return list.filter(
    (u) =>
      (!s || u.name.toLowerCase().includes(s) || u.org.toLowerCase().includes(s)) &&
      (!sector || u.sector === sector) &&
      (!risk || u.risk === risk) &&
      (!status ||
        u.registrationStatus === status ||
        registrationStatusLabels[u.registrationStatus] === status),
  );
}

export const riskClass = (r: string) =>
  r === "Rendah" ? "status-success" : r === "Sedang" ? "status-warning" : "status-danger";
export const statusClass = (s: string) =>
  s === "Sudah Direview - Disetujui"
    ? "status-success"
    : s === "Sudah Direview - Ditolak"
      ? "status-danger"
      : s === "Sedang Direview" || s === "Sudah Direview - Perlu Perbaikan"
        ? "status-warning"
        : "status-info";
