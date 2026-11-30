import { useEffect, useSyncExternalStore } from "react";
import { demoClientOrg } from "./assistant";
import { logAudit } from "./audit";
import { organizationSelectionError, resolveOrganization, seedOrganizations } from "./admin-orgs";

/** Browser-persisted mock directory. No real accounts or emails exist. */
export const userRoles = ["Superadmin", "Admin / Customer Service", "Client"] as const;
export const userStatuses = ["Aktif", "Nonaktif", "Menunggu Verifikasi"] as const;
export type UserRole = (typeof userRoles)[number];
export type UserStatus = (typeof userStatuses)[number];
export interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  /** Stable link key kept in sync with `organizationId` for legacy readers. */
  org: string;
  organizationId: string | null;
  status: UserStatus;
  joined: string;
  /** Stable signup identity, separate from the application role. */
  signupUserId?: string;
}
export type UserDraft = Omit<AdminUser, "id" | "joined">;

const seed: Omit<AdminUser, "organizationId">[] = [
  {
    id: "U-001",
    name: "Dimas Prakoso",
    email: "superadmin@demo.grazu.id",
    role: "Superadmin",
    org: "GRAZU-AI",
    status: "Aktif",
    joined: "2025-01-06",
  },
  {
    id: "U-002",
    name: "Ayulia Ningsih",
    email: "operator@demo.grazu.id",
    role: "Admin / Customer Service",
    org: "GRAZU-AI",
    status: "Aktif",
    joined: "2025-02-11",
  },
  {
    id: "U-003",
    name: "Rizky Maulana",
    email: "rizky.cs@demo.grazu.id",
    role: "Admin / Customer Service",
    org: "GRAZU-AI",
    status: "Nonaktif",
    joined: "2025-03-20",
  },
  {
    id: "U-004",
    name: "Anisa Putri",
    email: "anisa.putri@demo.grazu.id",
    role: "Client",
    org: demoClientOrg,
    status: "Aktif",
    joined: "2025-04-02",
  },
  {
    id: "U-005",
    name: "Bagus Hartono",
    email: "bagus.h@demo.grazu.id",
    role: "Client",
    org: demoClientOrg,
    status: "Aktif",
    joined: "2025-04-15",
  },
  {
    id: "U-006",
    name: "Citra Lestari",
    email: "citra.l@demo.grazu.id",
    role: "Client",
    org: demoClientOrg,
    status: "Menunggu Verifikasi",
    joined: "2025-05-08",
  },
  {
    id: "U-007",
    name: "Hendra Wijaya",
    email: "hendra.w@demo.grazu.id",
    role: "Client",
    org: "Bank Nusantara",
    status: "Aktif",
    joined: "2025-06-19",
  },
  {
    id: "U-008",
    name: "Sari Kusuma",
    email: "sari.k@demo.grazu.id",
    role: "Client",
    org: "Universitas Cendekia",
    status: "Menunggu Verifikasi",
    joined: "2025-07-23",
  },
];
/** Legacy name links migrate to IDs only on an unambiguous match; nothing is auto-created. */
const initial: AdminUser[] = seed.map((u) => ({
  ...u,
  organizationId: resolveOrganization({ org: u.org }, seedOrganizations)?.id ?? null,
}));

let users = initial;
let seq = initial.length;
const STORAGE_KEY = "grazu.users.v1";
let hydrated = false;
const listeners = new Set<() => void>();
const emit = (next: AdminUser[]) => {
  users = next;
  try {
    if (typeof window !== "undefined")
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    /* frontend storage unavailable */
  }
  listeners.forEach((l) => l());
};
function hydrate() {
  if (hydrated || typeof window === "undefined") return;
  hydrated = true;
  try {
    const parsed = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "null");
    if (!Array.isArray(parsed)) return;
    const ids = new Set<string>();
    const emails = new Set<string>();
    const valid: AdminUser[] = parsed.filter((u: AdminUser) => {
      if (
        !u ||
        typeof u.id !== "string" ||
        ids.has(u.id) ||
        typeof u.name !== "string" ||
        typeof u.email !== "string" ||
        emails.has(u.email.trim().toLowerCase()) ||
        !userRoles.includes(u.role) ||
        !userStatuses.includes(u.status) ||
        (u.organizationId !== null && typeof u.organizationId !== "string") ||
        typeof u.org !== "string"
      )
        return false;
      const organization = resolveOrganization(u);
      if (
        !organization ||
        !u.name.trim() ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(u.email.trim()) ||
        !Number.isFinite(Date.parse(u.joined))
      )
        return false;
      u.organizationId = organization.id;
      u.org = organization.key;
      ids.add(u.id);
      emails.add(u.email.trim().toLowerCase());
      return true;
    });
    users = [...valid, ...initial.filter((u) => !ids.has(u.id))];
    seq = users.reduce((n, u) => Math.max(n, Number(u.id.replace(/\D/g, "")) || 0), initial.length);
    listeners.forEach((l) => l());
  } catch {
    /* ignore corrupt storage */
  }
}
export const useAdminUsers = () => {
  useEffect(hydrate, []);
  return useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    () => users,
    () => initial,
  );
};
export const getAdminUsers = () => (hydrate(), users);
export const resetAdminUsers = () => {
  seq = initial.length;
  hydrated = true;
  emit(initial);
};

function linkOrganization(d: UserDraft) {
  const organization = d.organizationId
    ? resolveOrganization({ organizationId: d.organizationId })
    : undefined;
  if (!organization)
    throw new Error("Organisasi tidak ditemukan. Pilih organisasi yang terdaftar.");
  return { organizationId: organization.id, org: organization.key };
}

export const adminUserActions = {
  add(d: UserDraft, joined = "2026-10-11") {
    hydrate();
    const errors = validateUser(d, users);
    const error = Object.values(errors)[0];
    if (error) throw new Error(error);
    seq += 1;
    const user: AdminUser = {
      ...d,
      name: d.name.trim(),
      email: d.email.trim(),
      ...linkOrganization(d),
      id: `U-${String(seq).padStart(3, "0")}`,
      joined,
    };
    emit([...users, user]);
    logAudit({ action: "Menambahkan pengguna", target: user.name, category: "Pengguna" });
    return user;
  },
  update(id: string, d: UserDraft) {
    hydrate();
    const prev = users.find((u) => u.id === id);
    if (!prev) throw new Error("Pengguna tidak ditemukan.");
    const errors = validateUser(
      d,
      users.filter((u) => u.id !== id),
      prev.organizationId,
    );
    const error = Object.values(errors)[0];
    if (error) throw new Error(error);
    emit(
      users.map((u) =>
        u.id === id
          ? { ...u, ...d, name: d.name.trim(), email: d.email.trim(), ...linkOrganization(d) }
          : u,
      ),
    );
    if (prev)
      logAudit({
        action: prev.role !== d.role ? "Mengubah role pengguna" : "Mengubah data pengguna",
        target: d.name.trim(),
        category: "Pengguna",
      });
  },
  setStatus(id: string, status: UserStatus) {
    hydrate();
    const prev = users.find((u) => u.id === id);
    if (!prev || prev.status === status) return;
    emit(users.map((u) => (u.id === id ? { ...u, status } : u)));
    logAudit({
      action:
        status === "Nonaktif"
          ? "Menonaktifkan akun"
          : status === "Aktif"
            ? "Mengaktifkan akun"
            : "Mengubah status akun",
      target: prev.name,
      category: "Pengguna",
    });
  },
};

export function validateUser(
  d: UserDraft,
  others: AdminUser[] = [],
  retainedOrganizationId: string | null = null,
): Partial<Record<keyof UserDraft, string>> {
  const e: Partial<Record<keyof UserDraft, string>> = {};
  if (!d.name.trim()) e.name = "Nama lengkap wajib diisi.";
  if (!d.email.trim()) e.email = "Email wajib diisi.";
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email.trim()))
    e.email = "Format email tidak valid.";
  else if (others.some((u) => u.email.toLowerCase() === d.email.trim().toLowerCase()))
    e.email = "Email sudah digunakan pengguna lain.";
  if (!d.role) e.role = "Pilih role.";
  const orgError = organizationSelectionError(
    { organizationId: d.organizationId ?? "" },
    retainedOrganizationId,
  );
  if (orgError) e.organizationId = orgError;
  if (!d.status) e.status = "Pilih status akun.";
  return e;
}
