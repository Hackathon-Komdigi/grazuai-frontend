import { grazuRequest } from "./grazu-api";
import type { OrganizationMember, AdminJoinRequest } from "./organization-api";
import type { OrganizationFormValues } from "./organization-form-api";

export type VerificationStatus = "pending" | "verified" | "needs_revision" | "rejected";
export interface AdminOrganization {
  id: string;
  name: string;
  type: string;
  status: "active" | "inactive";
  verificationStatus: VerificationStatus | null;
  sector: string | null;
  province: string | null;
  city: string | null;
  district: string | null;
  village: string | null;
  address: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  website: string | null;
  provinceCode: string | null;
  cityCode: string | null;
  districtCode: string | null;
  villageCode: string | null;
  nationalScope: boolean;
  createdAt: string;
  updatedAt: string;
  memberCount: number;
  adminCount: number;
  pendingJoinRequestCount: number;
  productCount: number;
  aiCredit: number;
}
export interface OrganizationStats {
  pending: number;
  verified: number;
  needs_revision: number;
  rejected: number;
  unrecorded: number;
  pendingJoinRequests: number;
}
export interface AdminOrganizationPage {
  items: AdminOrganization[];
  total: number;
  limit: number;
  offset: number;
  stats: OrganizationStats;
}
export interface EligibleUser {
  id: string;
  displayName: string;
  email: string;
  status: string;
  roles: string[];
}
export interface OrganizationReview {
  id: string;
  status: VerificationStatus;
  note: string;
  actor: string;
  at: string;
}
export type AdminOrganizationCreate = OrganizationFormValues & {
  initialAdminUserIds: string[];
  initialAdminUserId?: string;
};
export type AdminOrganizationPatch = Partial<
  Omit<AdminOrganizationCreate, "initialAdminUserId" | "initialAdminUserIds">
> & {
  status?: "active" | "inactive";
  verificationStatus?: VerificationStatus;
  reviewNote?: string;
};
export function listAdminOrganizations(
  params: {
    q: string;
    verificationStatus: string;
    status: string;
    offset: number;
  },
  signal?: AbortSignal,
) {
  const query = new URLSearchParams({
    q: params.q,
    verificationStatus: params.verificationStatus,
    status: params.status,
    limit: "20",
    offset: String(params.offset),
  });
  return grazuRequest<AdminOrganizationPage>(
    `/admin/organizations?${query}`,
    signal ? { signal } : {},
  );
}
export function searchEligibleOrganizationAdmins(q: string, signal?: AbortSignal) {
  const query = new URLSearchParams({
    q,
    status: "active",
    eligibleOrganizationAdmin: "1",
    limit: "20",
    offset: "0",
  });
  return grazuRequest<{ items: EligibleUser[]; total: number }>(
    `/admin/users?${query}`,
    signal ? { signal } : {},
  );
}
export function createAdminOrganization(input: AdminOrganizationCreate) {
  return grazuRequest<{
    organization: AdminOrganization;
    membership: { membershipRole: string; status: string };
  }>("/admin/organizations", { method: "POST", body: JSON.stringify(input) });
}
export function patchAdminOrganization(id: string, input: AdminOrganizationPatch) {
  return grazuRequest<
    Pick<AdminOrganization, "id" | "name" | "type" | "status" | "verificationStatus">
  >(`/admin/organizations/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}
export function assignInitialAdmin(id: string, userId: string) {
  return grazuRequest<{ organizationId: string; userId: string }>(
    `/admin/organizations/${encodeURIComponent(id)}/initial-admin`,
    { method: "POST", body: JSON.stringify({ userId }) },
  );
}
export function adminOrganizationMembers(id: string, signal?: AbortSignal) {
  return grazuRequest<{ items: OrganizationMember[] }>(
    `/organizations/${encodeURIComponent(id)}/members`,
    signal ? { signal } : {},
  );
}
export function adminOrganizationRequests(id: string, signal?: AbortSignal) {
  return grazuRequest<{ items: AdminJoinRequest[] }>(
    `/organizations/${encodeURIComponent(id)}/join-requests`,
    signal ? { signal } : {},
  );
}
export function adminOrganizationReviews(id: string, signal?: AbortSignal) {
  return grazuRequest<{ items: OrganizationReview[] }>(
    `/admin/organizations/${encodeURIComponent(id)}/reviews`,
    signal ? { signal } : {},
  );
}
export function adminOrganizationUseCases(id: string, signal?: AbortSignal) {
  return grazuRequest<{ items: { id: string; name: string; status: string }[] }>(
    `/admin/organizations/${encodeURIComponent(id)}/use-cases`,
    signal ? { signal } : {},
  );
}
