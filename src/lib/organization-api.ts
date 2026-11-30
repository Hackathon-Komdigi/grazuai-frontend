import { useQuery } from "@tanstack/react-query";
import { grazuRequest, useGrazuSession } from "./grazu-api";
import type { OrganizationFormValues } from "./organization-form-api";

export interface OrganizationMembership {
  organizationId: string;
  name: string;
  membershipRole: string;
  status: string;
  aiCredit: number;
  verificationStatus?: "pending" | "verified" | "rejected" | null;
}
export interface PendingJoinRequest {
  id: string;
  organizationId: string;
  organizationName: string;
  status: "pending";
}
export interface OrganizationSummary {
  hasActiveMembership: boolean;
  memberships: OrganizationMembership[];
  pendingJoinRequests: PendingJoinRequest[];
  pendingInvitations: {
    id: string;
    organizationId: string;
    organizationName: string;
    status: string;
  }[];
  needsOrganizationOnboarding: boolean;
}
export interface SearchOrganization {
  id: string;
  name: string;
  type: string;
}
export interface JoinRequest {
  id: string;
  organizationId: string;
  organizationName: string;
  status: "pending" | "approved" | "rejected" | "cancelled";
  message: string;
  createdAt: string;
  reviewedAt: string | null;
}
export interface OrganizationProfile {
  id: string;
  name: string;
  type: string;
  status: string;
  verificationStatus: "pending" | "verified" | "rejected" | null;
  sector: string | null;
  province: string | null;
  city: string | null;
  district: string | null;
  village: string | null;
  provinceCode: string | null;
  cityCode: string | null;
  districtCode: string | null;
  villageCode: string | null;
  address: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  website: string | null;
}
export interface OrganizationMember {
  userId: string;
  displayName: string;
  email?: string;
  membershipRole: string;
  status: string;
  joinedAt?: string | null;
}
export interface EligibleOrganizationUser {
  id: string;
  displayName: string;
  email: string;
}
export interface AdminJoinRequest {
  id: string;
  requesterUserId: string;
  requesterName: string;
  message: string;
  status: JoinRequest["status"];
  createdAt: string;
  reviewedAt: string | null;
}
export type OrganizationCreateInput = OrganizationFormValues;
export interface OrganizationCreated {
  organization: OrganizationProfile;
  membership: {
    organizationId: string;
    userId: string;
    membershipRole: "organization_admin";
    status: "active";
  };
}
export interface OrganizationInvitation {
  id: string;
  organizationId?: string;
  organizationName?: string;
  email?: string;
  membershipRole?: string;
  status: "pending" | "clicked" | "accepted" | "expired" | "revoked";
  expiresAt: string;
  createdAt?: string;
}
export interface ResolvedOrganizationInvitation {
  id: string;
  organizationId: string;
  organizationName: string;
  status: OrganizationInvitation["status"];
  expiresAt: string;
  requiresAuthentication: boolean;
}
export function organizationInvitations(id: string, signal?: AbortSignal) {
  return grazuRequest<{ items: OrganizationInvitation[] }>(
    `/organizations/${encodeURIComponent(id)}/invitations`,
    signal ? { signal } : {},
  );
}
export function myOrganizationInvitations(signal?: AbortSignal) {
  return grazuRequest<{ items: OrganizationInvitation[] }>(
    "/organizations/my/invitations",
    signal ? { signal } : {},
  );
}
export function createOrganizationInvitation(id: string, email: string) {
  return grazuRequest<
    OrganizationInvitation & { inviteUrl: string; token: string; delivery: string }
  >(`/organizations/${encodeURIComponent(id)}/invitations`, {
    method: "POST",
    body: JSON.stringify({ email, membershipRole: "organization_member" }),
  });
}
export function revokeOrganizationInvitation(id: string, invitationId: string) {
  return grazuRequest<{ id: string; status: string }>(
    `/organizations/${encodeURIComponent(id)}/invitations/${encodeURIComponent(invitationId)}/revoke`,
    { method: "POST", body: JSON.stringify({}) },
  );
}
export function resolveOrganizationInvitation(token: string, signal?: AbortSignal) {
  return grazuRequest<ResolvedOrganizationInvitation>(
    `/organization-invitations/resolve?${new URLSearchParams({ token })}`,
    signal ? { signal } : {},
  );
}
export function acceptOrganizationInvitation(token: string) {
  return grazuRequest<{
    invitationId: string;
    organizationId: string;
    membershipRole: string;
    status: string;
  }>("/organization-invitations/accept", { method: "POST", body: JSON.stringify({ token }) });
}
export function useOrganizationSummary() {
  const session = useGrazuSession();
  const userId = session.authState === "authenticated" ? session.data?.user.id : undefined;
  const query = useQuery({
    queryKey: ["organization-summary", userId],
    enabled: Boolean(userId),
    queryFn: ({ signal }) => grazuRequest<OrganizationSummary>("/organizations/my", { signal }),
    retry: false,
    staleTime: 15_000,
  });
  return {
    ...query,
    authState: session.authState,
    authError: session.error,
    refetchAuth: session.refetch,
  };
}
export function searchOrganizations(query: string, signal?: AbortSignal, offset = 0) {
  const params = new URLSearchParams({ q: query, limit: "20", offset: String(offset) });
  return grazuRequest<{
    items: SearchOrganization[];
    total: number;
    limit: number;
    offset: number;
  }>(`/organizations/search?${params}`, signal ? { signal } : {});
}
export function createOrganization(input: OrganizationCreateInput) {
  return grazuRequest<OrganizationCreated>("/organizations", {
    method: "POST",
    body: JSON.stringify(input),
  });
}
export function requestOrganizationMembership(organizationId: string, message = "") {
  return grazuRequest<{ id: string; status: string }>(
    `/organizations/${encodeURIComponent(organizationId)}/join-requests`,
    { method: "POST", body: JSON.stringify({ message }) },
  );
}
export function myJoinRequests(signal?: AbortSignal) {
  return grazuRequest<{ items: JoinRequest[] }>(
    "/organizations/my/join-requests",
    signal ? { signal } : {},
  );
}
export function organizationProfile(id: string, signal?: AbortSignal) {
  return grazuRequest<OrganizationProfile>(
    `/organizations/${encodeURIComponent(id)}`,
    signal ? { signal } : {},
  );
}
export function organizationMembers(id: string, signal?: AbortSignal) {
  return grazuRequest<{ items: OrganizationMember[] }>(
    `/organizations/${encodeURIComponent(id)}/members`,
    signal ? { signal } : {},
  );
}
export function eligibleOrganizationUsers(id: string, q: string, signal?: AbortSignal) {
  const query = new URLSearchParams({ q, limit: "20" });
  return grazuRequest<{ items: EligibleOrganizationUser[] }>(
    `/organizations/${encodeURIComponent(id)}/eligible-users?${query}`,
    signal ? { signal } : {},
  );
}
export function addOrganizationMembers(
  id: string,
  userIds: string[],
  membershipRole: "organization_admin" | "organization_member",
) {
  return grazuRequest<{ changed: number }>(`/organizations/${encodeURIComponent(id)}/members`, {
    method: "POST",
    body: JSON.stringify({ userIds, membershipRole }),
  });
}
export function changeOrganizationMemberRole(
  id: string,
  userId: string,
  membershipRole: "organization_admin" | "organization_member",
) {
  return grazuRequest<{ changed: boolean }>(
    `/organizations/${encodeURIComponent(id)}/members/${encodeURIComponent(userId)}`,
    { method: "PATCH", body: JSON.stringify({ membershipRole }) },
  );
}
export function revokeOrganizationMember(id: string, userId: string) {
  return grazuRequest<{ changed: boolean }>(
    `/organizations/${encodeURIComponent(id)}/members/${encodeURIComponent(userId)}`,
    { method: "DELETE" },
  );
}
export function organizationJoinRequests(id: string, signal?: AbortSignal) {
  return grazuRequest<{ items: AdminJoinRequest[] }>(
    `/organizations/${encodeURIComponent(id)}/join-requests`,
    signal ? { signal } : {},
  );
}
export function reviewOrganizationJoinRequest(
  id: string,
  requestId: string,
  action: "approve" | "reject",
) {
  return grazuRequest<{ id: string; status: string }>(
    `/organizations/${encodeURIComponent(id)}/join-requests/${encodeURIComponent(requestId)}/${action}`,
    { method: "POST", body: "{}" },
  );
}
