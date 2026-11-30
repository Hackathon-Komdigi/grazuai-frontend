import { useLayoutEffect, useSyncExternalStore } from "react";
import { useGrazuSession } from "./grazu-api";
import { accountRole, accountRoleLabels } from "./real-access";
import { adminUserActions, getAdminUsers, useAdminUsers, type AdminUser } from "./admin-users";
import { demoRoles, useDemoRole, type DemoRole } from "./demo-roles";
import { resolveOrganization } from "./admin-orgs";
import {
  onboardingActions,
  useOnboarding,
  type OrganizationOnboarding,
  type SignupUser,
} from "./onboarding";

/**
 * Per-user settings for the demo session (frontend only, persisted in localStorage).
 * Profile identity resolves from the existing user directory and mock-signup session;
 * this store only holds phone/jabatan/avatar overrides, preferences, and notifications,
 * so it never becomes a second user directory.
 */

// ---- Current demo user resolution ----

export interface CurrentUser {
  id: string;
  name: string;
  email: string;
  role: DemoRole;
  roleLabel: string;
  /** Display organization name; "-" when unassociated. */
  org: string;
  organizationId: string | null;
  /** Directory entry when the identity exists there; mock-signup sessions are unlinked. */
  directoryId: string | null;
  isSignupSession: boolean;
}

const roleEmails: Partial<Record<Exclude<DemoRole, "guest">, string>> = {
  superadmin: "superadmin@demo.grazu.id",
  admin: "operator@demo.grazu.id",
  client: "anisa.putri@demo.grazu.id",
};

const roleUserIds: Partial<Record<Exclude<DemoRole, "guest">, string>> = {
  superadmin: "U-001",
  admin: "U-002",
  client: "U-004",
};

/** Default Jabatan suggestion per role; the real value lives in the settings store. */
export const defaultJabatan: Record<Exclude<DemoRole, "guest">, string> = {
  superadmin: "Administrator Platform",
  admin: "Admin",
  operations: "Operations",
  client: "Perwakilan Organisasi",
};

export function resolveCurrentUser(
  role: DemoRole,
  users: AdminUser[],
  signupUser: SignupUser | null,
  signupOrgName: string | null = null,
  signupOrganizationId: string | null = null,
): CurrentUser | null {
  if (role === "guest") return null;
  if (role === "client" && signupUser) {
    const linked = users.find((u) => u.email.toLowerCase() === signupUser.email.toLowerCase());
    const name = linked?.name ?? signupUser.name;
    return {
      id: linked?.id ?? signupUser.id,
      name,
      email: linked?.email ?? signupUser.email,
      role,
      roleLabel: demoRoles[role].label,
      org:
        (linked ? resolveOrganization(linked)?.name : null) ?? linked?.org ?? signupOrgName ?? "-",
      organizationId: linked?.organizationId ?? signupOrganizationId,
      directoryId: linked?.id ?? null,
      isSignupSession: !linked,
    };
  }
  const demoEmail = roleEmails[role];
  const u =
    users.find((u) => u.id === roleUserIds[role]) ??
    (demoEmail ? users.find((u) => u.email.toLowerCase() === demoEmail.toLowerCase()) : undefined);
  if (!u) return null;
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    role,
    roleLabel: demoRoles[role].label,
    org: resolveOrganization(u)?.name ?? u.org ?? "-",
    organizationId: u.organizationId,
    directoryId: u.id,
    isSignupSession: false,
  };
}

export function useCurrentUser(): CurrentUser | null {
  const session = useGrazuSession();
  if (!session.isSuccess) return null;
  const role = accountRole(session.data);
  if (role === "unassigned") return null;
  return {
    id: session.data.user.id,
    name: session.data.user.displayName ?? "",
    email: session.data.user.email ?? "",
    role,
    roleLabel: accountRoleLabels[role],
    org: session.data.organizations?.map((org) => org.name).join(", ") || "-",
    organizationId: session.data.organizations?.[0]?.id ?? null,
    directoryId: null,
    isSignupSession: false,
  };
}

// ---- Settings model ----

export type ThemeSetting = "light" | "dark" | "system";
export type DateFormatSetting = "numeric" | "long";
export type LanguageSetting = "id" | "en";

export interface Preferences {
  language: LanguageSetting;
  theme: ThemeSetting;
  timezone: string;
  dateFormat: DateFormatSetting;
}
export interface NotificationPref {
  inApp: boolean;
  email: boolean;
}
export type NotificationMap = Record<string, NotificationPref>;
export interface ProfileOverrides {
  phone: string;
  jabatan: string;
  /** Data URL of the selected photo; null shows the initials avatar. */
  avatar: string | null;
}
export interface UserSettings {
  profile: ProfileOverrides;
  preferences: Preferences;
  notifications: NotificationMap;
}

export const defaultPreferences: Preferences = {
  language: "id",
  theme: "light",
  timezone: "Asia/Jakarta",
  dateFormat: "numeric",
};

export const timezoneOptions = [
  { value: "Asia/Jakarta", label: "Asia/Jakarta (WIB)" },
  { value: "Asia/Makassar", label: "Asia/Makassar (WITA)" },
  { value: "Asia/Jayapura", label: "Asia/Jayapura (WIT)" },
] as const;

export const languageOptions = [
  { value: "id", label: "Bahasa Indonesia" },
  { value: "en", label: "English" },
] as const;

export const themeOptions = [
  { value: "light", label: "Terang" },
  { value: "dark", label: "Gelap" },
  { value: "system", label: "Mengikuti Sistem" },
] as const;

export const dateFormatOptions = [
  { value: "numeric", label: "DD/MM/YYYY" },
  { value: "long", label: "DD MMMM YYYY" },
] as const;

// ---- Notification catalog ----

export const notificationGroups = [
  {
    key: "registration",
    label: "Registrasi Use Case",
    items: [
      { key: "registration_status", label: "Perubahan status registrasi" },
      { key: "registration_revision", label: "Permintaan perbaikan" },
      { key: "registration_review", label: "Hasil review" },
    ],
  },
  {
    key: "assessment",
    label: "Assessment AI",
    items: [
      { key: "risk_assessment", label: "Penilaian risiko selesai" },
      { key: "ethics_evaluation", label: "Hasil evaluasi etika AI" },
      { key: "redteam_results", label: "Hasil pengujian AI Red Teaming" },
      { key: "security_findings", label: "Temuan keamanan baru" },
      { key: "compliance_evaluation", label: "Hasil evaluasi kepatuhan" },
    ],
  },
  {
    key: "organization",
    label: "Organisasi",
    items: [
      { key: "organization_verification", label: "Status verifikasi organisasi" },
      { key: "membership_requests", label: "Permintaan keanggotaan" },
      { key: "membership_changes", label: "Perubahan keanggotaan" },
    ],
  },
  {
    key: "administration",
    label: "Administrasi",
    adminOnly: true,
    items: [
      { key: "admin_organization_submissions", label: "Pengajuan organisasi baru" },
      { key: "admin_regulation_submissions", label: "Pengajuan dokumen regulasi" },
      { key: "admin_critical_activity", label: "Aktivitas administrasi penting" },
    ],
  },
] as const;

export const notificationKeys: string[] = notificationGroups.flatMap((g) =>
  g.items.map((i) => i.key),
);

const emailDefaultKeys = new Set([
  "registration_status",
  "security_findings",
  "organization_verification",
  "admin_critical_activity",
]);

export function defaultNotifications(): NotificationMap {
  return Object.fromEntries(
    notificationKeys.map((key) => [key, { inApp: true, email: emailDefaultKeys.has(key) }]),
  );
}

/** Administrasi preferences are only offered to administrator demo roles. */
export function visibleNotificationGroups(role: DemoRole) {
  return notificationGroups.filter(
    (g) => !("adminOnly" in g && g.adminOnly) || role === "admin" || role === "superadmin",
  );
}

// ---- Validation ----

export interface ProfileDraft {
  name: string;
  phone: string;
  jabatan: string;
  avatar: string | null;
}

export const phonePattern = /^\+?[0-9][0-9\s()-]{6,19}$/;

export function validateProfileDraft(d: ProfileDraft): Partial<Record<"name" | "phone", string>> {
  const e: Partial<Record<"name" | "phone", string>> = {};
  if (!d.name.trim()) e.name = "Nama lengkap wajib diisi.";
  const digits = d.phone.replace(/\D/g, "");
  if (
    d.phone.trim() &&
    (!phonePattern.test(d.phone.trim()) || digits.length < 7 || digits.length > 20)
  )
    e.phone = "Nomor telepon tidak valid. Gunakan 7–20 digit, contoh: +62 812 3456 7890.";
  return e;
}

export const avatarConstraints = {
  maxSizeBytes: 2 * 1024 * 1024,
  accept: "image/jpeg,image/png,image/webp",
  types: ["image/jpeg", "image/png", "image/webp"],
};

export function validateAvatarFile(file: File): string | null {
  if (!avatarConstraints.types.includes(file.type))
    return "Format foto harus JPEG, PNG, atau WebP.";
  if (file.size > avatarConstraints.maxSizeBytes) return "Ukuran foto maksimal 2 MB.";
  return null;
}

const themeValues = themeOptions.map((o) => o.value);
const languageValues = languageOptions.map((o) => o.value);
const dateValues = dateFormatOptions.map((o) => o.value);

export function validatePreferences(p: Preferences): string | null {
  if (!languageValues.includes(p.language)) return "Bahasa antarmuka tidak valid.";
  if (!themeValues.includes(p.theme)) return "Tema tampilan tidak valid.";
  if (!timezoneOptions.some((o) => o.value === p.timezone)) return "Zona waktu tidak valid.";
  if (!dateValues.includes(p.dateFormat)) return "Format tanggal tidak valid.";
  return null;
}

export function validateNotifications(map: NotificationMap): string | null {
  for (const [key, value] of Object.entries(map)) {
    if (!notificationKeys.includes(key)) return "Preferensi notifikasi tidak valid.";
    if (typeof value?.inApp !== "boolean" || typeof value?.email !== "boolean")
      return "Preferensi notifikasi tidak valid.";
  }
  return null;
}

// ---- Theme application (existing .dark token system in styles.css) ----

export function resolveEffectiveTheme(theme: ThemeSetting): "light" | "dark" {
  if (theme !== "system") return theme;
  if (typeof window === "undefined") return "light";
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

/** Applies the theme to <html> and returns a cleanup for the system listener. */
export function applyThemeToDocument(theme: ThemeSetting): () => void {
  if (typeof window === "undefined") return () => {};
  const apply = () =>
    document.documentElement.classList.toggle("dark", resolveEffectiveTheme(theme) === "dark");
  apply();
  if (theme !== "system") return () => {};
  const mq = window.matchMedia("(prefers-color-scheme: dark)");
  mq.addEventListener("change", apply);
  return () => mq.removeEventListener("change", apply);
}

// ---- Date formatting helper (applied where the frontend renders dates) ----

export function formatDateBySetting(value: string | Date, format: DateFormatSetting): string {
  const d = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return "";
  if (format === "long")
    return new Intl.DateTimeFormat("id-ID", {
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(d);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()}`;
}

export function initialsFromName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "??";
  return parts
    .slice(0, 2)
    .map((p) => p.charAt(0).toUpperCase())
    .join("");
}

// ---- Store ----

const defaultProfileOverrides: ProfileOverrides = { phone: "", jabatan: "", avatar: null };

function defaultSettings(): UserSettings {
  return {
    profile: { ...defaultProfileOverrides },
    preferences: { ...defaultPreferences },
    notifications: defaultNotifications(),
  };
}

const STORAGE_KEY = "grazu.user-settings.v1";
let storedByUser: Record<string, UserSettings> = {};
let hydrated = false;
const temporaryAvatars = new Map<string, string | null>();
const listeners = new Set<() => void>();
const cache = new Map<string, UserSettings>();

function mergedFor(userId: string): UserSettings {
  const hit = cache.get(userId);
  if (hit) return hit;
  const stored = storedByUser[userId];
  const value: UserSettings = {
    profile: {
      ...defaultProfileOverrides,
      ...(stored?.profile ?? {}),
      avatar: temporaryAvatars.get(userId) ?? null,
    },
    preferences: { ...defaultPreferences, ...(stored?.preferences ?? {}) },
    notifications: { ...defaultNotifications(), ...(stored?.notifications ?? {}) },
  };
  cache.set(userId, value);
  return value;
}

const emit = (next = storedByUser, avatarUpdate?: { userId: string; avatar: string | null }) => {
  try {
    if (typeof window !== "undefined")
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(next, (key, value) => (key === "avatar" ? null : value)),
      );
  } catch {
    throw new Error("Perubahan belum tersimpan. Penyimpanan browser tidak tersedia atau penuh.");
  }
  storedByUser = next;
  if (avatarUpdate) temporaryAvatars.set(avatarUpdate.userId, avatarUpdate.avatar);
  cache.clear();
  listeners.forEach((l) => l());
};

function hydrate() {
  if (hydrated || typeof window === "undefined") return;
  hydrated = true;
  try {
    const parsed = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "null");
    if (!parsed || typeof parsed !== "object") return;
    const valid: Record<string, UserSettings> = {};
    for (const [userId, value] of Object.entries(parsed as Record<string, UserSettings>)) {
      if (typeof userId !== "string" || !userId || !value || typeof value !== "object") continue;
      const profile = value.profile ?? {};
      const preferences = value.preferences ?? {};
      const notifications = value.notifications ?? {};
      valid[userId] = {
        profile: {
          phone: typeof profile.phone === "string" ? profile.phone : "",
          jabatan: typeof profile.jabatan === "string" ? profile.jabatan : "",
          avatar: null,
        },
        preferences: {
          language: languageValues.includes(preferences.language as LanguageSetting)
            ? (preferences.language as LanguageSetting)
            : defaultPreferences.language,
          theme: themeValues.includes(preferences.theme as ThemeSetting)
            ? (preferences.theme as ThemeSetting)
            : defaultPreferences.theme,
          timezone: timezoneOptions.some((o) => o.value === preferences.timezone)
            ? preferences.timezone
            : defaultPreferences.timezone,
          dateFormat: dateValues.includes(preferences.dateFormat as DateFormatSetting)
            ? (preferences.dateFormat as DateFormatSetting)
            : defaultPreferences.dateFormat,
        },
        notifications: Object.fromEntries(
          Object.entries(notifications).filter(
            ([key, v]) =>
              notificationKeys.includes(key) &&
              typeof v === "object" &&
              v !== null &&
              typeof (v as NotificationPref).inApp === "boolean" &&
              typeof (v as NotificationPref).email === "boolean",
          ),
        ),
      };
    }
    storedByUser = valid;
    cache.clear();
    listeners.forEach((l) => l());
  } catch {
    /* ignore corrupt storage */
  }
}

export function getSettingsFor(userId: string): UserSettings {
  hydrate();
  return mergedFor(userId);
}

export function useUserSettings(userId: string): UserSettings {
  useLayoutEffect(hydrate, []);
  return useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    () => mergedFor(userId),
    () => mergedFor(userId),
  );
}

export const userSettingsActions = {
  saveProfile(userId: string, profile: ProfileOverrides) {
    hydrate();
    const error = validateProfileDraft({ ...profile, name: "valid" });
    if (error.phone) throw new Error(error.phone);
    const next = {
      ...storedByUser,
      [userId]: {
        ...mergedFor(userId),
        profile: {
          phone: profile.phone.trim(),
          jabatan: profile.jabatan.trim(),
          avatar: typeof profile.avatar === "string" ? profile.avatar : null,
        },
      },
    };
    emit(next, { userId, avatar: profile.avatar });
  },
  savePreferences(userId: string, preferences: Preferences) {
    hydrate();
    const error = validatePreferences(preferences);
    if (error) throw new Error(error);
    const next = {
      ...storedByUser,
      [userId]: { ...mergedFor(userId), preferences: { ...preferences } },
    };
    emit(next);
  },
  saveNotifications(userId: string, notifications: NotificationMap) {
    hydrate();
    const error = validateNotifications(notifications);
    if (error) throw new Error(error);
    const next = {
      ...storedByUser,
      [userId]: { ...mergedFor(userId), notifications: { ...notifications } },
    };
    emit(next);
  },
  resetPreferences(userId: string) {
    hydrate();
    const next = {
      ...storedByUser,
      [userId]: { ...mergedFor(userId), preferences: { ...defaultPreferences } },
    };
    emit(next);
  },
  resetNotifications(userId: string) {
    hydrate();
    const next = {
      ...storedByUser,
      [userId]: { ...mergedFor(userId), notifications: defaultNotifications() },
    };
    emit(next);
  },
};

/** Test helper: clears persisted settings and restores factory state. */
export function resetUserSettings() {
  hydrated = true;
  temporaryAvatars.clear();
  emit({});
}

/** Writes profile name changes through to the shared user directory (single source of truth). */
export function syncProfileNameToDirectory(user: CurrentUser, name: string) {
  if (!name.trim()) throw new Error("Nama lengkap wajib diisi.");
  if (!user.directoryId) {
    onboardingActions.updateProfileName(name);
    return;
  }
  const directory = adminUserActions;
  const target = hydrateDirectory(user.directoryId);
  if (!target || target.name === name) return;
  directory.update(target.id, {
    name,
    email: target.email,
    role: target.role,
    org: target.org,
    organizationId: target.organizationId,
    status: target.status,
  });
}

function hydrateDirectory(id: string): AdminUser | undefined {
  // getAdminUsers hydrates the directory store before the update.
  return getAdminUsers().find((u) => u.id === id);
}
