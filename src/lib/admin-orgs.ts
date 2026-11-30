import { useEffect, useSyncExternalStore } from "react";
import { defaultActor, logAudit } from "./audit";
import { getRegencies, provinceList, validateRegion, type RegionSelection } from "./regions";

/**
 * Organization master data (single shared repository, frontend demo only).
 * `id` is the stable identifier; `key` is the immutable link used by `UseCase.org` and `AdminUser.org`,
 * so renaming an organization never relinks users or products. Persisted to localStorage as a demo
 * convenience only — not a production database.
 */
export const verificationStatuses = ["pending", "verified", "needs_revision", "rejected"] as const;
export type VerificationStatus = (typeof verificationStatuses)[number];
export const verificationLabel: Record<VerificationStatus, string> = {
  pending: "Menunggu Verifikasi",
  verified: "Terverifikasi",
  needs_revision: "Perlu Perbaikan",
  rejected: "Ditolak",
};

export interface OrgReviewEvent {
  status: VerificationStatus;
  note: string;
  actor: string;
  actorId?: string | undefined;
  at: string;
}
export interface Organization {
  id: string;
  key: string;
  name: string;
  type: string;
  sector: string;
  regionScope: "GLOBAL" | "NATIONAL" | "REGIONAL";
  provinceCode?: string | null;
  cityCode?: string | null;
  address?: string;
  contactEmail?: string;
  contactPhone?: string;
  website?: string;
  verificationStatus: VerificationStatus;
  isActive: boolean;
  notes: string[];
  /** Verification decisions, oldest first (demo history). */
  reviewHistory?: OrgReviewEvent[];
  creator?: { id: string; name: string; email: string };
  createdAt: string;
  updatedAt: string;
}
export type OrganizationInput = Omit<
  Organization,
  "id" | "key" | "notes" | "reviewHistory" | "creator" | "createdAt" | "updatedAt"
>;
/** Revision requests and rejections must explain the decision. */
export const verificationNoteRequired = (s: VerificationStatus) =>
  s === "needs_revision" || s === "rejected";

const T0 = "2025-01-15T08:00:00.000Z";
type SeedRow = [string, string, string, string, string, VerificationStatus, string[]];
const seedRows: SeedRow[] = [
  [
    "Kementerian Pelayanan Publik",
    "Kementerian/Lembaga",
    "Pemerintahan",
    "31",
    "31.71",
    "verified",
    ["Dokumen legalitas lengkap."],
  ],
  ["RS Sehat Indonesia", "BUMN/BUMD", "Kesehatan", "31", "31.74", "verified", []],
  [
    "Universitas Cendekia",
    "Akademik",
    "Pendidikan",
    "34",
    "34.04",
    "pending",
    ["Menunggu surat penunjukan PIC."],
  ],
  ["Bank Nusantara", "Swasta", "Keuangan", "31", "31.71", "verified", []],
  ["Agri Teknologi Indonesia", "Swasta", "Pertanian", "32", "32.73", "verified", []],
  ["Nusa Logistik", "Swasta", "Transportasi", "35", "35.78", "pending", []],
  ["Energi Daya Nusantara", "BUMN/BUMD", "Energi", "31", "31.74", "verified", []],
  [
    "Koperasi Digital Sejahtera",
    "Organisasi Nirlaba",
    "Keuangan",
    "33",
    "33.74",
    "needs_revision",
    ["NPWP organisasi belum sesuai."],
  ],
  [
    "GRAZU-AI",
    "Kementerian/Lembaga",
    "Teknologi",
    "NATIONAL",
    "NATIONAL",
    "verified",
    ["Organisasi pengelola platform."],
  ],
];
export const seedOrganizations: Organization[] = seedRows.map(
  ([name, type, sector, provinceCode, cityCode, verificationStatus, notes], i) => ({
    id: `ORG-${String(i + 1).padStart(3, "0")}`,
    key: name,
    name,
    type,
    sector,
    regionScope: provinceCode === "NATIONAL" ? "NATIONAL" : "REGIONAL",
    provinceCode,
    cityCode,
    address: "",
    contactEmail: "",
    contactPhone: "",
    website: "",
    verificationStatus,
    isActive: true,
    notes,
    createdAt: T0,
    updatedAt: T0,
  }),
);
/** Organization type by link key (kept for integrity checks). */
export const orgTypeByKey: Record<string, string> = Object.fromEntries(
  seedOrganizations.map((o) => [o.key, o.type]),
);

const STORAGE_KEY = "grazu.organizations.v1";
let state: Organization[] = seedOrganizations;
let hydrated = false;
const listeners = new Set<() => void>();
const emit = (next: Organization[]) => {
  state = next;
  try {
    if (typeof window !== "undefined")
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    /* storage unavailable */
  }
  listeners.forEach((l) => l());
};
function hydrate() {
  if (hydrated || typeof window === "undefined") return;
  hydrated = true;
  try {
    const parsed = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "null") as
      Organization[] | null;
    if (Array.isArray(parsed)) {
      const ids = new Set<string>();
      const keys = new Set<string>();
      const valid = parsed.flatMap((o) => {
        if (!o || typeof o.id !== "string" || typeof o.key !== "string" || !o.key || ids.has(o.id))
          return [];
        const seed = seedOrganizations.find((s) => s.id === o.id);
        const rec = { ...seed, ...o, key: seed?.key ?? o.key };
        if (
          keys.has(rec.key) ||
          typeof rec.name !== "string" ||
          typeof rec.type !== "string" ||
          typeof rec.sector !== "string" ||
          !verificationStatuses.includes(rec.verificationStatus) ||
          !["GLOBAL", "NATIONAL", "REGIONAL"].includes(rec.regionScope) ||
          typeof rec.isActive !== "boolean" ||
          !Array.isArray(rec.notes) ||
          !rec.notes.every((n) => typeof n === "string") ||
          !Number.isFinite(Date.parse(rec.createdAt)) ||
          !Number.isFinite(Date.parse(rec.updatedAt))
        )
          return [];
        ids.add(rec.id);
        keys.add(rec.key);
        return [rec];
      });
      // Stored edits win; seed records missing from storage are restored, never duplicated.
      const missing = seedOrganizations.filter((s) => !valid.some((v) => v.id === s.id));
      state = [...valid, ...missing];
      listeners.forEach((l) => l());
    }
  } catch {
    /* ignore corrupt storage */
  }
}
const subscribe = (l: () => void) => (listeners.add(l), () => void listeners.delete(l));
export function useOrganizations() {
  useEffect(hydrate, []);
  return useSyncExternalStore(
    subscribe,
    () => state,
    () => seedOrganizations,
  );
}
export const getOrganizations = () => (hydrate(), state);
export const resetOrganizations = () => {
  state = seedOrganizations;
  hydrated = false;
  try {
    if (typeof window !== "undefined") window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* storage unavailable */
  }
  listeners.forEach((l) => l());
};

export const normalizeOrgName = (s: string) =>
  s.trim().replace(/\s+/g, " ").toLocaleLowerCase("id");

/** Explicit IDs are authoritative; legacy keys/names resolve only when unambiguous. */
export function resolveOrganization(
  reference: { organizationId?: string | null | undefined; org?: string | undefined },
  organizations = getOrganizations(),
) {
  if (reference.organizationId != null)
    return organizations.find((o) => o.id === reference.organizationId);
  const text = reference.org?.trim();
  if (!text) return undefined;
  const exact = organizations.find((o) => o.key === text || o.id === text);
  if (exact) return exact;
  const matches = organizations.filter((o) => normalizeOrgName(o.name) === normalizeOrgName(text));
  return matches.length === 1 ? matches[0] : undefined;
}

export function organizationSelectionError(
  reference: { organizationId?: string | null | undefined; org?: string | undefined },
  retainedId?: string | null,
) {
  const organization = resolveOrganization(reference);
  if (!organization)
    return reference.organizationId || reference.org
      ? "Organisasi tidak ditemukan. Pilih organisasi yang terdaftar."
      : "Pilih organisasi terlebih dahulu.";
  if (!organization.isActive && organization.id !== retainedId)
    return "Organisasi nonaktif tidak dapat dipilih.";
  return null;
}

export const organizationDisplayName = (reference: {
  organizationId?: string | null | undefined;
  org?: string | undefined;
}) => resolveOrganization(reference)?.name ?? (reference.org || "Organisasi tidak ditemukan");

export const regionNames = (o: Pick<Organization, "provinceCode" | "cityCode" | "regionScope">) => {
  if (o.regionScope === "GLOBAL") return { province: "Global - Internasional", city: "" };
  if (o.regionScope === "NATIONAL") return { province: "Indonesia - Nasional", city: "" };
  const p = provinceList.find((x) => x.code === o.provinceCode);
  const c = o.provinceCode
    ? getRegencies(o.provinceCode).find((x) => x.code === o.cityCode)
    : undefined;
  return { province: p?.name ?? "-", city: c?.name ?? "" };
};

export type OrgErrors = Partial<Record<keyof OrganizationInput | "province" | "city", string>>;
export function validateOrganization(
  input: OrganizationInput,
  existing: Organization[],
  selfId?: string,
): OrgErrors {
  const e: OrgErrors = {};
  const name = input.name.trim();
  if (!name) e.name = "Nama organisasi wajib diisi.";
  else if (name.length < 3) e.name = "Nama organisasi minimal 3 karakter.";
  else if (
    existing.some((o) => o.id !== selfId && normalizeOrgName(o.name) === normalizeOrgName(name))
  )
    e.name = "Nama organisasi sudah terdaftar.";
  if (!input.type.trim()) e.type = "Pilih jenis organisasi.";
  if (!input.sector.trim()) e.sector = "Pilih sektor.";
  const email = input.contactEmail?.trim();
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    e.contactEmail = "Format email tidak valid.";
  const phone = input.contactPhone?.replace(/[\s-]/g, "");
  if (phone && !/^(\+62|62|0)\d{8,13}$/.test(phone))
    e.contactPhone = "Nomor telepon harus diawali 0, 62, atau +62 (9–14 digit).";
  const web = input.website?.trim();
  if (web) {
    try {
      const url = new URL(web);
      if (
        !/^https?:$/.test(url.protocol) ||
        !url.hostname.includes(".") ||
        /\s/.test(web) ||
        url.username ||
        url.password
      )
        e.website = "Website harus berupa URL http:// atau https:// yang valid.";
    } catch {
      e.website = "Website harus berupa URL http:// atau https:// yang valid.";
    }
  }
  if ((input.address?.length ?? 0) > 300) e.address = "Alamat maksimal 300 karakter.";
  const sel: RegionSelection = {
    provinceCode: input.provinceCode ?? null,
    provinceName: null,
    cityCode: input.cityCode ?? null,
    cityName: null,
    scope: input.provinceCode ? input.regionScope : null,
  };
  Object.assign(e, validateRegion(sel));
  if (
    input.provinceCode &&
    input.provinceCode !== "GLOBAL" &&
    input.provinceCode !== "NATIONAL" &&
    input.regionScope !== "REGIONAL"
  )
    e.province = "Cakupan wilayah tidak sesuai dengan provinsi terpilih.";
  if (!verificationStatuses.includes(input.verificationStatus))
    e.verificationStatus = "Status verifikasi tidak valid.";
  if (typeof input.isActive !== "boolean") e.isActive = "Status organisasi tidak valid.";
  return e;
}

const clean = (i: OrganizationInput): OrganizationInput => ({
  ...i,
  name: i.name.trim().replace(/\s+/g, " "),
  address: i.address?.trim() ?? "",
  contactEmail: i.contactEmail?.trim() ?? "",
  contactPhone: i.contactPhone?.trim() ?? "",
  website: i.website?.trim() ?? "",
});

export const orgAdminActions = {
  create(
    input: OrganizationInput,
    actor = defaultActor,
    creator?: Organization["creator"],
  ): Organization {
    hydrate();
    if (Object.keys(validateOrganization(input, state)).length)
      throw new Error("Data organisasi tidak valid.");
    const max = state.reduce((n, o) => Math.max(n, Number(o.id.replace(/\D/g, "")) || 0), 0);
    const now = new Date().toISOString();
    const data = clean(input);
    const id = `ORG-${String(max + 1).padStart(3, "0")}`;
    const rec: Organization = {
      ...data,
      id,
      key: id,
      notes: [],
      ...(creator ? { creator } : {}),
      createdAt: now,
      updatedAt: now,
    };
    emit([...state, rec]);
    logAudit({ action: "Menambahkan organisasi", target: rec.name, category: "Organisasi", actor });
    return rec;
  },
  update(id: string, input: OrganizationInput, actor = defaultActor): Organization {
    hydrate();
    const cur = state.find((o) => o.id === id);
    if (!cur) throw new Error("Organisasi tidak ditemukan.");
    if (Object.keys(validateOrganization(input, state, id)).length)
      throw new Error("Data organisasi tidak valid.");
    // id, key, notes and createdAt are preserved so users and products stay linked.
    const rec: Organization = { ...cur, ...clean(input), updatedAt: new Date().toISOString() };
    emit(state.map((o) => (o.id === id ? rec : o)));
    logAudit({ action: "Memperbarui organisasi", target: rec.name, category: "Organisasi", actor });
    return rec;
  },
  setVerification(
    id: string,
    status: VerificationStatus,
    note?: string,
    actor = defaultActor,
    actorId?: string,
  ) {
    hydrate();
    if (!verificationStatuses.includes(status)) throw new Error("Status verifikasi tidak valid.");
    if (verificationNoteRequired(status) && !note?.trim())
      throw new Error("Catatan reviewer wajib diisi.");
    const cur = state.find((o) => o.id === id);
    if (!cur || (cur.verificationStatus === status && !note?.trim())) return;
    const notes = note?.trim() ? [...cur.notes, note.trim()] : cur.notes;
    const at = new Date().toISOString();
    const reviewHistory = [
      ...(cur.reviewHistory ?? []),
      { status, note: note?.trim() ?? "", actor, actorId, at },
    ];
    emit(
      state.map((o) =>
        o.id === id ? { ...o, verificationStatus: status, notes, reviewHistory, updatedAt: at } : o,
      ),
    );
    const label: Record<VerificationStatus, string> = {
      pending: "Mengembalikan ke antrean verifikasi",
      verified: "Memverifikasi organisasi",
      needs_revision: "Meminta perbaikan organisasi",
      rejected: "Menolak organisasi",
    };
    logAudit({ action: label[status], target: cur.name, category: "Organisasi", actor });
  },
  setActive(id: string, isActive: boolean) {
    hydrate();
    const cur = state.find((o) => o.id === id);
    if (!cur || cur.isActive === isActive) return;
    emit(
      state.map((o) => (o.id === id ? { ...o, isActive, updatedAt: new Date().toISOString() } : o)),
    );
    logAudit({
      action: isActive ? "Mengaktifkan organisasi" : "Menonaktifkan organisasi",
      target: cur.name,
      category: "Organisasi",
    });
  },
};
