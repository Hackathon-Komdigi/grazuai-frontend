import { useEffect, useSyncExternalStore } from "react";
import { logAudit } from "./audit";
import {
  getOrganizations,
  orgAdminActions,
  validateOrganization,
  type OrgErrors,
  type Organization,
} from "./admin-orgs";
import type { DemoRole, Grants } from "./demo-roles";

/**
 * Organization data change requests raised from Settings (frontend demo only).
 * Requests reference the shared organization master by `organizationId`; they never
 * copy the organization record, and verified master data is only replaced by review.
 */

export interface OrgIdentity {
  name: string;
  type: string;
  sector: string;
  regionScope: Organization["regionScope"];
  provinceCode: string | null;
  cityCode: string | null;
}
export interface OrgContact {
  contactEmail: string;
  contactPhone: string;
  website: string;
}
export interface OrgChangeRequest {
  id: string;
  organizationId: string;
  requestedBy: { id: string; name: string };
  changes: Partial<OrgIdentity>;
  status: "pending" | "cancelled";
  createdAt: string;
}

export interface OrgEditor {
  role: DemoRole;
  userId: string;
  name: string;
  organizationId: string | null;
  /** Mock-signup sessions manage their organization through onboarding, as on Organisasi Saya. */
  isSignupSession: boolean;
}

export const identityFieldLabels: Record<keyof OrgIdentity, string> = {
  name: "Nama Organisasi",
  type: "Jenis Organisasi",
  sector: "Sektor",
  regionScope: "Cakupan Wilayah",
  provinceCode: "Region / Provinsi",
  cityCode: "Kabupaten / Kota",
};

export const identityOf = (o: Organization): OrgIdentity => ({
  name: o.name,
  type: o.type,
  sector: o.sector,
  regionScope: o.regionScope,
  provinceCode: o.provinceCode ?? null,
  cityCode: o.cityCode ?? null,
});
export const contactOf = (o: Organization): OrgContact => ({
  contactEmail: o.contactEmail ?? "",
  contactPhone: o.contactPhone ?? "",
  website: o.website ?? "",
});

/** Settings access follows organization ownership and the existing administration grant. */
export function canAccessOrganizationSettings(
  role: DemoRole,
  grants: Grants,
  org: Organization | undefined,
): boolean {
  if (role === "superadmin") return grants.superadmin.has("organizations.manage");
  return role === "client" && !!org?.isActive;
}

/** Same rule as the existing Organisasi Saya page: the client edits its own active organization. */
export function canEditOwnOrganization(editor: OrgEditor, org: Organization | undefined): boolean {
  return (
    editor.role === "client" &&
    !editor.isSignupSession &&
    !!org &&
    org.isActive &&
    editor.organizationId === org.id
  );
}

/** Identity changes to a verified organization need review instead of a direct update. */
export const identityChangeNeedsReview = (o: Organization) => o.verificationStatus === "verified";

export function identityDiff(org: Organization, draft: OrgIdentity): Partial<OrgIdentity> {
  const cur = identityOf(org);
  const diff: Partial<OrgIdentity> = {};
  for (const k of Object.keys(cur) as (keyof OrgIdentity)[]) {
    const next = k === "name" ? draft.name.trim().replace(/\s+/g, " ") : draft[k];
    if (next !== cur[k]) (diff as Record<string, unknown>)[k] = next;
  }
  return diff;
}

export function validateIdentity(org: Organization, draft: OrgIdentity): OrgErrors {
  return validateOrganization({ ...org, ...draft }, getOrganizations(), org.id);
}
export function validateContact(org: Organization, draft: OrgContact): OrgErrors {
  const e = validateOrganization({ ...org, ...draft }, getOrganizations(), org.id);
  const out: OrgErrors = {};
  for (const k of ["contactEmail", "contactPhone", "website"] as const) if (e[k]) out[k] = e[k];
  return out;
}

const STORAGE_KEY = "grazu.org-change-requests.v1";
let requests: OrgChangeRequest[] = [];
let hydrated = false;
const listeners = new Set<() => void>();
const emit = (next: OrgChangeRequest[]) => {
  try {
    if (typeof window !== "undefined")
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    throw new Error("Permintaan belum tersimpan. Penyimpanan browser tidak tersedia atau penuh.");
  }
  requests = next;
  listeners.forEach((l) => l());
};
function hydrate() {
  if (hydrated || typeof window === "undefined") return;
  hydrated = true;
  try {
    const parsed = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "null");
    if (!Array.isArray(parsed)) return;
    requests = parsed.filter(
      (r): r is OrgChangeRequest =>
        !!r &&
        typeof r.id === "string" &&
        typeof r.organizationId === "string" &&
        (r.status === "pending" || r.status === "cancelled") &&
        typeof r.changes === "object",
    );
    listeners.forEach((l) => l());
  } catch {
    /* ignore corrupt storage */
  }
}

export const getOrgChangeRequests = () => (hydrate(), requests);
export function useOrgChangeRequests() {
  useEffect(hydrate, []);
  return useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    () => requests,
    () => [] as OrgChangeRequest[],
  );
}
export const pendingRequestFor = (list: OrgChangeRequest[], organizationId: string) =>
  list.find((r) => r.organizationId === organizationId && r.status === "pending");

function ownOrganization(editor: OrgEditor, organizationId: string) {
  const org = getOrganizations().find((o) => o.id === organizationId);
  if (!canEditOwnOrganization(editor, org))
    throw new Error("Anda tidak memiliki izin mengubah data organisasi ini.");
  return org!;
}

export const orgSettingsActions = {
  updateContact(editor: OrgEditor, organizationId: string, draft: OrgContact) {
    const org = ownOrganization(editor, organizationId);
    if (Object.keys(validateContact(org, draft)).length)
      throw new Error("Data kontak organisasi tidak valid.");
    orgAdminActions.update(org.id, { ...org, ...draft }, editor.name);
  },
  /** Applies directly while the organization is unverified; otherwise records a pending request. */
  submitIdentity(
    editor: OrgEditor,
    organizationId: string,
    draft: OrgIdentity,
  ): "applied" | "requested" {
    hydrate();
    const org = ownOrganization(editor, organizationId);
    if (Object.keys(validateIdentity(org, draft)).length)
      throw new Error("Data organisasi tidak valid.");
    const changes = identityDiff(org, draft);
    if (!Object.keys(changes).length) throw new Error("Tidak ada perubahan data organisasi.");
    if (!identityChangeNeedsReview(org)) {
      orgAdminActions.update(org.id, { ...org, ...draft }, editor.name);
      return "applied";
    }
    if (pendingRequestFor(requests, org.id))
      throw new Error("Masih ada permintaan perubahan yang menunggu review.");
    const max = requests.reduce((n, r) => Math.max(n, Number(r.id.replace(/\D/g, "")) || 0), 0);
    emit([
      ...requests,
      {
        id: `OCR-${String(max + 1).padStart(3, "0")}`,
        organizationId: org.id,
        requestedBy: { id: editor.userId, name: editor.name },
        changes,
        status: "pending",
        createdAt: new Date().toISOString(),
      },
    ]);
    logAudit({
      action: "Mengajukan perubahan data organisasi",
      target: org.name,
      category: "Organisasi",
      outcome: "Menunggu",
      actor: editor.name,
    });
    return "requested";
  },
  cancel(editor: OrgEditor, requestId: string) {
    hydrate();
    const req = requests.find((r) => r.id === requestId);
    if (!req || req.status !== "pending") return;
    ownOrganization(editor, req.organizationId);
    emit(requests.map((r) => (r.id === requestId ? { ...r, status: "cancelled" as const } : r)));
    logAudit({
      action: "Membatalkan permintaan perubahan organisasi",
      target: req.id,
      category: "Organisasi",
      actor: editor.name,
    });
  },
  resetForTests() {
    requests = [];
    hydrated = false;
    try {
      if (typeof window !== "undefined") window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      /* storage unavailable */
    }
    listeners.forEach((l) => l());
  },
};
