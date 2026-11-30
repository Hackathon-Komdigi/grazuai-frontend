/**
 * Account security contracts and demo fixtures (frontend only).
 *
 * Nothing here changes credentials, enrolls MFA, or revokes sessions. The
 * `AccountSecurityService` interface is the seam for a future authentication
 * backend; the demo implementation always reports "unavailable" for write
 * operations so the UI never claims a security action completed.
 * Password values are never stored, logged, or persisted.
 */
import type { DemoRole } from "./demo-roles";

// ---- Password validation ----

export const passwordRules = { minLength: 12, maxLength: 128 } as const;

export interface PasswordDraft {
  current: string;
  next: string;
  confirm: string;
}
export type PasswordErrors = Partial<Record<keyof PasswordDraft, string>>;

export function validatePasswordDraft(d: PasswordDraft): PasswordErrors {
  const e: PasswordErrors = {};
  if (!d.current) e.current = "Kata sandi saat ini wajib diisi.";
  if (d.next.length < passwordRules.minLength)
    e.next = `Kata sandi baru minimal ${passwordRules.minLength} karakter.`;
  else if (d.next.length > passwordRules.maxLength)
    e.next = `Kata sandi baru maksimal ${passwordRules.maxLength} karakter.`;
  else if (d.current && d.next === d.current)
    e.next = "Kata sandi baru harus berbeda dari kata sandi saat ini.";
  if (!d.confirm) e.confirm = "Konfirmasi kata sandi baru wajib diisi.";
  else if (d.confirm !== d.next) e.confirm = "Konfirmasi tidak sama dengan kata sandi baru.";
  return e;
}

export type PasswordStrength = { score: 0 | 1 | 2 | 3 | 4; label: string };

/** Heuristic feedback only; final policy enforcement belongs to the server. */
export function passwordStrength(value: string): PasswordStrength {
  if (!value) return { score: 0, label: "Belum diisi" };
  let score = 0;
  if (value.length >= passwordRules.minLength) score++;
  if (/[a-z]/.test(value) && /[A-Z]/.test(value)) score++;
  if (/\d/.test(value)) score++;
  if (/[^A-Za-z0-9]/.test(value)) score++;
  if (value.length < passwordRules.minLength) score = Math.min(score, 1);
  const labels = ["Sangat Lemah", "Lemah", "Sedang", "Kuat", "Sangat Kuat"] as const;
  return { score: score as PasswordStrength["score"], label: labels[score] ?? labels[0] };
}

// ---- Future backend contract ----

export type SecurityActionResult<T = undefined> =
  { ok: true; data: T } | { ok: false; reason: "unavailable" | "invalid"; message: string };

export interface PasswordChangeRequest {
  currentPassword: string;
  newPassword: string;
}
export interface MfaEnrollmentChallenge {
  factorId: string;
  /** otpauth:// URI rendered as a QR code; produced only by the server. */
  otpauthUri: string;
}
export interface MfaVerificationRequest {
  factorId: string;
  code: string;
}
export interface MfaRecoveryRequest {
  recoveryCode: string;
}
export type MfaStatus = "inactive" | "pending" | "active";
export type MfaMethod = "totp";

export interface AccountSession {
  id: string;
  device: string;
  browser: string;
  approximateLocation: string;
  lastActiveAt: string;
  signedInAt: string;
  current: boolean;
}

export type SecurityEventType = "login" | "password_update" | "mfa_update" | "session_termination";
export interface SecurityEvent {
  id: string;
  type: SecurityEventType;
  description: string;
  occurredAt: string;
  context: string;
}

export interface AccountSecurityService {
  changePassword(req: PasswordChangeRequest): Promise<SecurityActionResult>;
  getMfaStatus(userId: string): Promise<SecurityActionResult<MfaStatus>>;
  startMfaEnrollment(method: MfaMethod): Promise<SecurityActionResult<MfaEnrollmentChallenge>>;
  verifyMfa(req: MfaVerificationRequest): Promise<SecurityActionResult>;
  recoverMfa(req: MfaRecoveryRequest): Promise<SecurityActionResult>;
  listSessions(userId: string): Promise<SecurityActionResult<AccountSession[]>>;
  revokeSession(sessionId: string): Promise<SecurityActionResult>;
}

const unavailable = (message: string) =>
  Promise.resolve({ ok: false as const, reason: "unavailable" as const, message });

/** Demo implementation: reads fixtures, never performs a security write. */
export const demoSecurityService: AccountSecurityService = {
  changePassword: () =>
    unavailable(
      "Kata sandi tidak diubah. Layanan autentikasi aman belum tersedia dalam mode demo.",
    ),
  getMfaStatus: () => Promise.resolve({ ok: true, data: "inactive" }),
  startMfaEnrollment: () =>
    unavailable("Pendaftaran MFA belum tersedia. Kode rahasia hanya dapat dibuat oleh server."),
  verifyMfa: () => unavailable("Verifikasi MFA belum tersedia dalam mode demo."),
  recoverMfa: () => unavailable("Pemulihan MFA belum tersedia dalam mode demo."),
  listSessions: (userId) => Promise.resolve({ ok: true, data: demoSessionsFor(userId) }),
  revokeSession: () =>
    unavailable("Sesi tidak diakhiri. Pengelolaan sesi memerlukan layanan autentikasi aman."),
};

// ---- Demo fixtures (generic sample data, not derived from the real browser) ----

const daysAgo = (d: number, h = 0) =>
  new Date(Date.UTC(2026, 9, 24, 9 - h, 0, 0) - d * 86_400_000).toISOString();

export function demoSessionsFor(userId: string): AccountSession[] {
  return [
    {
      id: `${userId}-S1`,
      device: "Laptop Windows",
      browser: "Chrome",
      approximateLocation: "DKI Jakarta, Indonesia (perkiraan)",
      lastActiveAt: daysAgo(0),
      signedInAt: daysAgo(0, 3),
      current: true,
    },
    {
      id: `${userId}-S2`,
      device: "Ponsel Android",
      browser: "Chrome Mobile",
      approximateLocation: "Jawa Barat, Indonesia (perkiraan)",
      lastActiveAt: daysAgo(1, 2),
      signedInAt: daysAgo(4),
      current: false,
    },
    {
      id: `${userId}-S3`,
      device: "MacBook",
      browser: "Safari",
      approximateLocation: "DI Yogyakarta, Indonesia (perkiraan)",
      lastActiveAt: daysAgo(6, 5),
      signedInAt: daysAgo(9),
      current: false,
    },
  ];
}

export const securityEventLabels: Record<SecurityEventType, string> = {
  login: "Login",
  password_update: "Pembaruan Kata Sandi",
  mfa_update: "Pembaruan MFA",
  session_termination: "Pengakhiran Sesi",
};

export function demoSecurityEventsFor(userId: string, role: DemoRole): SecurityEvent[] {
  const events: SecurityEvent[] = [
    {
      id: `${userId}-E1`,
      type: "login",
      description: "Login berhasil",
      occurredAt: daysAgo(0, 3),
      context: "Laptop Windows · Chrome",
    },
    {
      id: `${userId}-E2`,
      type: "session_termination",
      description: "Sesi di perangkat lain berakhir otomatis",
      occurredAt: daysAgo(2, 1),
      context: "Tablet · Firefox",
    },
    {
      id: `${userId}-E3`,
      type: "login",
      description: "Login berhasil",
      occurredAt: daysAgo(4),
      context: "Ponsel Android · Chrome Mobile",
    },
    {
      id: `${userId}-E4`,
      type: "password_update",
      description: "Kata sandi diperbarui",
      occurredAt: daysAgo(21),
      context: "Laptop Windows · Chrome",
    },
  ];
  if (role !== "client")
    events.push({
      id: `${userId}-E5`,
      type: "mfa_update",
      description: "Pengingat aktivasi MFA untuk akun administrator",
      occurredAt: daysAgo(30),
      context: "Sistem",
    });
  return events;
}
