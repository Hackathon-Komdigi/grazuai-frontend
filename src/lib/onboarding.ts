import { useSyncExternalStore } from "react";
import {
  getOrganizations,
  orgAdminActions,
  resolveOrganization,
  type Organization,
  type OrganizationInput,
} from "./admin-orgs";
import {
  getMemberships,
  latestRequestFor,
  membershipActions,
  type MembershipRequest,
} from "./memberships";

/**
 * Post-signup organization onboarding (frontend demo only, persisted in localStorage).
 * A session exists only after a mock signup; existing demo accounts have none and are never gated.
 */
export type OnboardingStatus =
  "not_started" | "in_progress" | "pending_review" | "needs_revision" | "completed";
export interface OrganizationOnboarding {
  userId: string;
  method: "create" | "join" | null;
  organizationId: string | null;
  status: OnboardingStatus;
  /** Creator of an organization registered through onboarding. */
  createdByUserId?: string;
  /** Organization created by this user during onboarding; reused on resubmission so it is never duplicated. */
  createdOrganizationId?: string;
  submittedAt?: string;
  memberUserId?: string;
}
export interface SignupUser {
  id: string;
  name: string;
  email: string;
}
interface State {
  user: SignupUser | null;
  onboarding: OrganizationOnboarding | null;
}

const STORAGE_KEY = "grazu.onboarding.v1";
const initial: State = { user: null, onboarding: null };
let state: State = initial;
let hydrated = false;
const listeners = new Set<() => void>();
const emit = (next: State) => {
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
    const parsed = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "null") as State | null;
    if (parsed && parsed.user && typeof parsed.user.id === "string") {
      state = { user: parsed.user, onboarding: parsed.onboarding ?? null };
      listeners.forEach((l) => l());
    }
  } catch {
    /* ignore corrupt storage */
  }
}

export const useOnboarding = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      hydrate();
      return () => listeners.delete(l);
    },
    () => state,
    () => initial,
  );
export const getOnboardingState = () => (hydrate(), state);
export const resetOnboarding = () => {
  hydrated = true;
  emit(initial);
};

/**
 * Status shown to the user. A created organization completes onboarding only after an administrator
 * verifies it; a missing organization (invalid association) asks for revision. Membership requests
 * complete once approved and ask for revision when rejected.
 */
export function effectiveOnboardingStatus(
  o: OrganizationOnboarding | null,
  organizations: Organization[] = getOrganizations(),
  memberships: MembershipRequest[] = getMemberships(),
): OnboardingStatus {
  if (!o) return "not_started";
  if (!["pending_review", "needs_revision", "completed"].includes(o.status)) return o.status;
  const org = o.organizationId
    ? resolveOrganization({ organizationId: o.organizationId }, organizations)
    : undefined;
  if (!org) return "needs_revision";
  if (!org.isActive) return "pending_review";
  if (o.method === "create") {
    if (org.verificationStatus === "verified") return "completed";
    if (org.verificationStatus === "needs_revision" || org.verificationStatus === "rejected")
      return "needs_revision";
  }
  if (o.method === "join") {
    const req = latestRequestFor(o.userId, memberships);
    if (req?.organizationId === org.id) {
      if (req.status === "approved")
        return org.verificationStatus === "verified" ? "completed" : "pending_review";
      if (req.status === "rejected") return "needs_revision";
    }
  }
  return "pending_review";
}

/** True only for a mock-signup session whose organization association is not complete. */
export const isOnboardingRestricted = (
  s: State = getOnboardingState(),
  organizations = getOrganizations(),
  memberships = getMemberships(),
) =>
  Boolean(s.user) &&
  effectiveOnboardingStatus(s.onboarding, organizations, memberships) !== "completed";

/** Paths available while onboarding is incomplete: dashboard home, onboarding, and request status. */
export const onboardingAllowedPaths = ["/app", "/app/onboarding/organization", "/app/settings"];
export const canAccessDuringOnboarding = (pathname: string) =>
  onboardingAllowedPaths.includes(pathname.replace(/\/$/, "") || "/");

export const canEditOnboardingRequest = (o: OrganizationOnboarding | null) =>
  Boolean(o && (o.status === "pending_review" || o.status === "needs_revision"));

const stamp = () => new Date().toISOString();

/** Called after review writes; status and the stable directory link are saved together. */
export function synchronizeOnboarding(memberUserId?: string) {
  const s = getOnboardingState();
  if (!s.onboarding) return;
  const status = effectiveOnboardingStatus(s.onboarding);
  emit({
    ...s,
    onboarding: { ...s.onboarding, status, ...(memberUserId ? { memberUserId } : {}) },
  });
}

export const onboardingActions = {
  updateProfileName(name: string) {
    const s = getOnboardingState();
    if (!s.user || !name.trim()) throw new Error("Nama lengkap wajib diisi.");
    emit({ ...s, user: { ...s.user, name: name.trim() } });
  },
  /** Called after a successful mock signup; a repeated signup replaces the session. */
  signup(name: string, email: string): SignupUser {
    hydrate();
    const user: SignupUser = {
      id: `SU-${crypto.randomUUID()}`,
      name: name.trim(),
      email: email.trim(),
    };
    emit({
      user,
      onboarding: { userId: user.id, method: null, organizationId: null, status: "not_started" },
    });
    return user;
  },
  choose(method: "create" | "join") {
    const s = getOnboardingState();
    if (
      !s.user ||
      !s.onboarding ||
      canEditOnboardingRequest(s.onboarding) ||
      s.onboarding.status === "completed"
    )
      return;
    emit({ ...s, onboarding: { ...s.onboarding, method, status: "in_progress" } });
  },
  /** Return to the welcome choices without discarding an organization already created. */
  back() {
    const s = getOnboardingState();
    if (!s.onboarding || s.onboarding.status !== "in_progress") return;
    emit({ ...s, onboarding: { ...s.onboarding, method: null } });
  },
  /** Creates (or, on resubmission, updates) one pending organization owned by the current user. */
  submitCreate(input: OrganizationInput) {
    const s = getOnboardingState();
    if (!s.user || !s.onboarding) throw new Error("Sesi pendaftaran tidak ditemukan.");
    if (s.onboarding.status === "completed") throw new Error("Onboarding sudah selesai.");
    const data = { ...input, verificationStatus: "pending" as const, isActive: true };
    const own =
      s.onboarding.createdByUserId === s.user.id && s.onboarding.createdOrganizationId
        ? resolveOrganization({ organizationId: s.onboarding.createdOrganizationId })
        : undefined;
    const org = own
      ? orgAdminActions.update(own.id, data, s.user.name)
      : orgAdminActions.create(data, s.user.name, s.user);
    emit({
      ...s,
      onboarding: {
        userId: s.user.id,
        method: "create",
        organizationId: org.id,
        status: "pending_review",
        createdByUserId: s.user.id,
        createdOrganizationId: org.id,
        submittedAt: stamp(),
      },
    });
    return org;
  },
  /** Membership is requested, never granted, by selecting an organization. */
  submitJoin(organizationId: string) {
    const s = getOnboardingState();
    if (!s.user || !s.onboarding) throw new Error("Sesi pendaftaran tidak ditemukan.");
    if (s.onboarding.status === "completed") throw new Error("Onboarding sudah selesai.");
    const org = resolveOrganization({ organizationId });
    if (!org || !org.isActive)
      throw new Error("Organisasi tidak ditemukan. Pilih organisasi yang terdaftar.");
    emit({
      ...s,
      onboarding: {
        ...s.onboarding,
        userId: s.user.id,
        method: "join",
        organizationId: org.id,
        status: "pending_review",
        submittedAt: stamp(),
      },
    });
    membershipActions.request({
      userId: s.user.id,
      name: s.user.name,
      email: s.user.email,
      organizationId: org.id,
    });
    return org;
  },
  /** Reopen a submitted request for editing; the organization record is kept (no duplicates). */
  edit() {
    const s = getOnboardingState();
    if (!s.onboarding || !canEditOnboardingRequest(s.onboarding)) return;
    emit({ ...s, onboarding: { ...s.onboarding, status: "in_progress" } });
  },
};
