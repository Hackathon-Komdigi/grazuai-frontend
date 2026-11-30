import { useEffect, useSyncExternalStore } from "react";
import { logAudit } from "./audit";
import { acceptedFormats, maxDocuments, maxFileBytes } from "./documents";
import { datasetFormats, maxDatasetFileBytes } from "./datasets";
import type { DemoRole, Grants } from "./demo-roles";

/**
 * Platform-wide configuration (frontend demo only, persisted in localStorage).
 * This module is the shared configuration contract; other modules keep their own
 * validation constants in this phase, so saving here never silently changes
 * upload limits or registration behavior elsewhere.
 */

export interface PlatformSettings {
  general: {
    platformName: string;
    contactEmail: string;
    defaultTimezone: string;
    defaultLanguage: "id" | "en";
  };
  registration: {
    allowSignup: boolean;
    requireOrganizationVerification: boolean;
    allowUseCaseRegistration: boolean;
    requireUseCaseReview: boolean;
  };
  upload: {
    maxDocumentSizeMb: number;
    maxSupportingDocuments: number;
    maxDatasetSizeMb: number;
    allowedDocumentFormats: string[];
    allowedDatasetFormats: string[];
  };
  governance: {
    auditLogRetentionDays: number;
    documentRetentionDays: number;
    assessmentRetentionDays: number;
  };
}
export type PlatformCategory = keyof PlatformSettings;

export const platformCategories: PlatformCategory[] = [
  "general",
  "registration",
  "upload",
  "governance",
];
export const platformCategoryLabels: Record<PlatformCategory, string> = {
  general: "Umum",
  registration: "Registrasi",
  upload: "Unggah File",
  governance: "Tata Kelola Data",
};

const MB = 1024 * 1024;
export const supportedDocumentFormats: readonly string[] = acceptedFormats;
export const supportedDatasetFormats: readonly string[] = datasetFormats.map((f) =>
  f.toUpperCase(),
);

/** Initial values mirror the limits the application currently enforces. */
export const defaultPlatformSettings: PlatformSettings = {
  general: {
    platformName: "GRAZU-AI",
    contactEmail: "kontak@grazu.id",
    defaultTimezone: "Asia/Jakarta",
    defaultLanguage: "id",
  },
  registration: {
    allowSignup: true,
    requireOrganizationVerification: true,
    allowUseCaseRegistration: true,
    requireUseCaseReview: true,
  },
  upload: {
    maxDocumentSizeMb: Math.round(maxFileBytes / MB),
    maxSupportingDocuments: maxDocuments,
    maxDatasetSizeMb: Math.round(maxDatasetFileBytes / MB),
    allowedDocumentFormats: [...supportedDocumentFormats],
    allowedDatasetFormats: [...supportedDatasetFormats],
  },
  governance: {
    auditLogRetentionDays: 365,
    documentRetentionDays: 1825,
    assessmentRetentionDays: 1825,
  },
};

export const fieldLabels: Record<string, string> = {
  "general.platformName": "Nama Platform",
  "general.contactEmail": "Email Kontak Platform",
  "general.defaultTimezone": "Zona Waktu Default",
  "general.defaultLanguage": "Bahasa Default",
  "registration.allowSignup": "Izinkan Pendaftaran Akun Baru",
  "registration.requireOrganizationVerification": "Wajibkan Verifikasi Organisasi",
  "registration.allowUseCaseRegistration": "Izinkan Registrasi Use Case",
  "registration.requireUseCaseReview": "Wajibkan Review Use Case",
  "upload.maxDocumentSizeMb": "Batas Ukuran Dokumen",
  "upload.maxSupportingDocuments": "Batas Jumlah Dokumen",
  "upload.maxDatasetSizeMb": "Batas Ukuran Dataset",
  "upload.allowedDocumentFormats": "Format Dokumen yang Diizinkan",
  "upload.allowedDatasetFormats": "Format Dataset yang Diizinkan",
  "governance.auditLogRetentionDays": "Retensi Audit Log",
  "governance.documentRetentionDays": "Retensi Dokumen",
  "governance.assessmentRetentionDays": "Retensi Hasil Assessment",
};

export const numericRanges = {
  "upload.maxDocumentSizeMb": [1, 100],
  "upload.maxSupportingDocuments": [1, 20],
  "upload.maxDatasetSizeMb": [1, 500],
  "governance.auditLogRetentionDays": [90, 3650],
  "governance.documentRetentionDays": [30, 3650],
  "governance.assessmentRetentionDays": [30, 3650],
} as const;

// ---- Access (presentation rules over the demo permission matrix) ----

/** Categories Operator Layanan may inspect when granted `platform.settings.read`. */
export const operatorCategories: PlatformCategory[] = ["upload", "governance"];

export interface PlatformAccess {
  categories: PlatformCategory[];
  canEdit: boolean;
}
export function platformSettingsAccess(role: DemoRole, grants: Grants): PlatformAccess {
  // Organization representatives never reach platform-wide settings, whatever the matrix says.
  if (role === "guest" || role === "client") return { categories: [], canEdit: false };
  if (grants[role].has("platform.settings.manage"))
    return { categories: [...platformCategories], canEdit: true };
  if (grants[role].has("platform.settings.read"))
    return { categories: [...operatorCategories], canEdit: false };
  return { categories: [], canEdit: false };
}

// ---- Validation & diff ----

export type PlatformErrors = Partial<Record<string, string>>;

export function validatePlatformSettings(s: PlatformSettings): PlatformErrors {
  const e: PlatformErrors = {};
  const name = s.general.platformName.trim();
  if (name.length < 3 || name.length > 60)
    e["general.platformName"] = "Nama platform 3–60 karakter.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.general.contactEmail.trim()))
    e["general.contactEmail"] = "Format email tidak valid.";
  if (
    s.general.defaultTimezone !== "Asia/Jakarta" &&
    !/^Asia\/(Makassar|Jayapura)$/.test(s.general.defaultTimezone)
  )
    e["general.defaultTimezone"] = "Zona waktu tidak valid.";
  if (s.general.defaultLanguage !== "id")
    e["general.defaultLanguage"] = "Bahasa Inggris belum tersedia.";
  for (const [path, [min, max]] of Object.entries(numericRanges)) {
    const [group, key] = path.split(".") as [PlatformCategory, string];
    const value = (s[group] as unknown as Record<string, number>)[key];
    if (!Number.isInteger(value) || value! < min || value! > max)
      e[path] = `Masukkan bilangan bulat ${min}–${max}.`;
  }
  const formats = (list: string[], supported: readonly string[], path: string) => {
    if (!list.length) e[path] = "Pilih minimal satu format.";
    else if (!list.every((f) => supported.includes(f))) e[path] = "Format tidak didukung.";
  };
  formats(
    s.upload.allowedDocumentFormats,
    supportedDocumentFormats,
    "upload.allowedDocumentFormats",
  );
  formats(s.upload.allowedDatasetFormats, supportedDatasetFormats, "upload.allowedDatasetFormats");
  return e;
}

/** Field paths whose values differ between two settings objects. */
export function changedFields(prev: PlatformSettings, next: PlatformSettings): string[] {
  return Object.keys(fieldLabels).filter((path) => {
    const [group, key] = path.split(".") as [PlatformCategory, string];
    const a = (prev[group] as unknown as Record<string, unknown>)[key];
    const b = (next[group] as unknown as Record<string, unknown>)[key];
    return JSON.stringify(a) !== JSON.stringify(b);
  });
}

/** Human-readable impact of critical changes; empty when no confirmation is needed. */
export function criticalImpacts(prev: PlatformSettings, next: PlatformSettings): string[] {
  const out: string[] = [];
  const r0 = prev.registration;
  const r1 = next.registration;
  if (r0.allowSignup && !r1.allowSignup)
    out.push("Pengunjung baru tidak dapat membuat akun GRAZU-AI.");
  if (r0.requireOrganizationVerification && !r1.requireOrganizationVerification)
    out.push("Organisasi baru dapat menggunakan platform tanpa diverifikasi lebih dulu.");
  if (r0.allowUseCaseRegistration && !r1.allowUseCaseRegistration)
    out.push("Organisasi tidak dapat mendaftarkan use case AI baru.");
  if (r0.requireUseCaseReview && !r1.requireUseCaseReview)
    out.push("Use case baru dapat diproses tanpa review petugas.");
  const g0 = prev.governance;
  const g1 = next.governance;
  const shorter = (a: number, b: number, label: string) => {
    if (b < a)
      out.push(
        `${label} dipersingkat dari ${a} menjadi ${b} hari; data lama dapat dihapus lebih awal.`,
      );
  };
  shorter(g0.auditLogRetentionDays, g1.auditLogRetentionDays, "Retensi audit log");
  shorter(g0.documentRetentionDays, g1.documentRetentionDays, "Retensi dokumen");
  shorter(g0.assessmentRetentionDays, g1.assessmentRetentionDays, "Retensi hasil assessment");
  return out;
}

// ---- Store ----

const STORAGE_KEY = "grazu.platform-settings.v1";
let state: PlatformSettings = defaultPlatformSettings;
let hydrated = false;
const listeners = new Set<() => void>();

function clone(s: PlatformSettings): PlatformSettings {
  return JSON.parse(JSON.stringify(s)) as PlatformSettings;
}

function hydrate() {
  if (hydrated || typeof window === "undefined") return;
  hydrated = true;
  try {
    const parsed = JSON.parse(
      window.localStorage.getItem(STORAGE_KEY) ?? "null",
    ) as Partial<PlatformSettings> | null;
    if (!parsed || typeof parsed !== "object") return;
    const merged: PlatformSettings = {
      general: { ...defaultPlatformSettings.general, ...parsed.general },
      registration: { ...defaultPlatformSettings.registration, ...parsed.registration },
      upload: { ...defaultPlatformSettings.upload, ...parsed.upload },
      governance: { ...defaultPlatformSettings.governance, ...parsed.governance },
    };
    if (Object.keys(validatePlatformSettings(merged)).length) return;
    state = merged;
    listeners.forEach((l) => l());
  } catch {
    /* ignore corrupt storage */
  }
}

export const getPlatformSettings = () => (hydrate(), state);
export function usePlatformSettings(): PlatformSettings {
  useEffect(hydrate, []);
  return useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    () => state,
    () => defaultPlatformSettings,
  );
}

export interface PlatformEditor {
  role: DemoRole;
  grants: Grants;
  actor: string;
}

export const platformSettingsActions = {
  /** Saves only the categories the editor may change; returns the changed field paths. */
  save(next: PlatformSettings, editor: PlatformEditor): string[] {
    hydrate();
    const access = platformSettingsAccess(editor.role, editor.grants);
    if (!access.canEdit) throw new Error("Anda tidak memiliki izin mengubah pengaturan platform.");
    const errors = validatePlatformSettings(next);
    if (Object.keys(errors).length) throw new Error("Pengaturan platform tidak valid.");
    const changes = changedFields(state, next);
    if (!changes.length) return [];
    const value = clone(next);
    value.general.platformName = value.general.platformName.trim();
    value.general.contactEmail = value.general.contactEmail.trim();
    try {
      if (typeof window !== "undefined")
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(value));
    } catch {
      throw new Error("Perubahan belum tersimpan. Penyimpanan browser tidak tersedia atau penuh.");
    }
    state = value;
    listeners.forEach((l) => l());
    logAudit({
      action: "Memperbarui pengaturan platform",
      target: changes.map((c) => fieldLabels[c]).join(", "),
      category: "Konfigurasi",
      actor: editor.actor,
    });
    return changes;
  },
  /** Test helper: restores defaults without an audit entry. */
  resetForTests() {
    state = defaultPlatformSettings;
    hydrated = false;
    try {
      if (typeof window !== "undefined") window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      /* storage unavailable */
    }
    listeners.forEach((l) => l());
  },
};
