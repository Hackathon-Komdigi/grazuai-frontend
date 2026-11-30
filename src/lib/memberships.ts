import { useEffect, useSyncExternalStore } from "react";
import { resolveOrganization } from "./admin-orgs";
import { logAudit } from "./audit";

/**
 * Organization membership requests (frontend demo only, persisted in localStorage).
 * Membership is separate from application roles: approving a request links the applicant to the
 * organization as "Client" (Perwakilan Organisasi) and never grants administrative roles.
 */
export type MembershipStatus = "pending" | "approved" | "rejected";
export const membershipLabel: Record<MembershipStatus, string> = {
  pending: "Menunggu Persetujuan",
  approved: "Disetujui",
  rejected: "Ditolak",
};
export interface MembershipRequest {
  id: string;
  /** Applicant identity (signup session ID or admin user ID). */
  userId: string;
  name: string;
  email: string;
  organizationId: string;
  status: MembershipStatus;
  requestedAt: string;
  reviewedAt?: string;
  reviewerId?: string;
  reviewerName?: string;
  reason?: string;
  /** Admin user record created or linked on approval. */
  memberUserId?: string;
}
export interface Reviewer {
  id: string;
  name: string;
  email?: string | undefined;
  /** Result of the existing permission rules (organizations.manage or users.manage). */
  permitted: boolean;
}

/** Permissions that may process membership requests under the existing grant model. */
export const membershipPermissions = ["organizations.manage", "users.manage"] as const;
export const canProcessMemberships = (grants: ReadonlySet<string>) =>
  membershipPermissions.some((p) => grants.has(p));

const seed: MembershipRequest[] = [
  {
    id: "MR-001",
    userId: "SU-seed-01",
    name: "Rina Kartika",
    email: "rina.kartika@banknusantara.co.id",
    organizationId: "ORG-004",
    status: "pending",
    requestedAt: "2026-10-12T03:15:00.000Z",
  },
  {
    id: "MR-002",
    userId: "SU-seed-02",
    name: "Fajar Hidayat",
    email: "fajar.hidayat@cendekia.ac.id",
    organizationId: "ORG-003",
    status: "pending",
    requestedAt: "2026-10-14T07:40:00.000Z",
  },
];

const STORAGE_KEY = "grazu.memberships.v1";
let state: MembershipRequest[] = seed;
let hydrated = false;
const listeners = new Set<() => void>();
const emit = (next: MembershipRequest[]) => {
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
    const parsed = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "null");
    if (Array.isArray(parsed)) {
      const ids = new Set<string>();
      const pendingUsers = new Set<string>();
      state = parsed.filter((r): r is MembershipRequest => {
        if (
          !r ||
          typeof r.id !== "string" ||
          ids.has(r.id) ||
          typeof r.userId !== "string" ||
          !r.userId ||
          typeof r.name !== "string" ||
          !r.name.trim() ||
          typeof r.email !== "string" ||
          !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(r.email) ||
          !Number.isFinite(Date.parse(r.requestedAt)) ||
          !resolveOrganization({ organizationId: r.organizationId }) ||
          !["pending", "approved", "rejected"].includes(r.status) ||
          (r.status === "pending" && pendingUsers.has(r.userId))
        )
          return false;
        ids.add(r.id);
        if (r.status === "pending") pendingUsers.add(r.userId);
        return true;
      });
      listeners.forEach((l) => l());
    }
  } catch {
    /* ignore corrupt storage */
  }
}
const subscribe = (l: () => void) => (listeners.add(l), () => void listeners.delete(l));
export function useMemberships() {
  useEffect(hydrate, []);
  return useSyncExternalStore(
    subscribe,
    () => state,
    () => seed,
  );
}
export const getMemberships = () => (hydrate(), state);
export const resetMemberships = () => {
  state = seed;
  hydrated = true;
  try {
    if (typeof window !== "undefined") window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* storage unavailable */
  }
  listeners.forEach((l) => l());
};
/** Latest request of a user (onboarding reads its outcome). */
export const latestRequestFor = (userId: string, list = getMemberships()) =>
  [...list].reverse().find((r) => r.userId === userId);

const nextId = () =>
  `MR-${String(state.reduce((n, r) => Math.max(n, Number(r.id.replace(/\D/g, "")) || 0), 0) + 1).padStart(3, "0")}`;

/** Store-level write used only by the review module, which owns user synchronization. */
export const _replaceRequest = (rec: MembershipRequest) =>
  emit(getMemberships().map((r) => (r.id === rec.id ? rec : r)));

export const membershipActions = {
  /** One pending request per user; resubmitting replaces the pending target instead of duplicating. */
  request(input: { userId: string; name: string; email: string; organizationId: string }) {
    hydrate();
    if (
      !input.userId.trim() ||
      !input.name.trim() ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email.trim())
    )
      throw new Error("Identitas pemohon tidak valid.");
    const org = resolveOrganization({ organizationId: input.organizationId });
    if (!org || !org.isActive)
      throw new Error("Organisasi tidak ditemukan. Pilih organisasi yang terdaftar.");
    const pending = state.find((r) => r.userId === input.userId && r.status === "pending");
    const rec: MembershipRequest = {
      ...(pending ?? { id: nextId(), status: "pending" as const }),
      ...input,
      requestedAt: new Date().toISOString(),
    };
    emit(pending ? state.map((r) => (r.id === pending.id ? rec : r)) : [...state, rec]);
    logAudit({
      action: "Mengajukan keanggotaan organisasi",
      target: `${rec.name} → ${org.name}`,
      category: "Organisasi",
      actor: rec.name,
    });
    return rec;
  },
};
