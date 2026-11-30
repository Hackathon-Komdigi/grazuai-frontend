import { beforeEach, expect, it } from "vitest";
import { getOrganizations, orgAdminActions, resetOrganizations } from "@/lib/admin-orgs";
import { getAdminUsers, resetAdminUsers } from "@/lib/admin-users";
import { getAuditEvents } from "@/lib/audit";
import { defaultGrants, canAccessWithOnboarding } from "@/lib/demo-roles";
import { getMemberships, membershipActions, resetMemberships } from "@/lib/memberships";
import { membershipReviewActions } from "@/lib/membership-review";
import { organizationReviewActions } from "@/lib/organization-review";
import {
  getOnboardingState,
  isOnboardingRestricted,
  onboardingActions,
  resetOnboarding,
} from "@/lib/onboarding";

const reviewer = {
  id: "U-001",
  name: "Dimas Prakoso",
  permitted: true,
  email: "superadmin@demo.grazu.id",
};
const input = {
  name: "Dinas Verifikasi Baru",
  type: "Swasta",
  sector: "Teknologi",
  regionScope: "NATIONAL" as const,
  provinceCode: "NATIONAL",
  cityCode: "NATIONAL",
  verificationStatus: "pending" as const,
  isActive: true,
};
function join(organizationId = "ORG-004") {
  const user = onboardingActions.signup("Pemohon Contoh", "pemohon@contoh.id");
  onboardingActions.choose("join");
  onboardingActions.submitJoin(organizationId);
  const req = getMemberships().find((r) => r.userId === user.id);
  if (!req) throw new Error("Missing request");
  return { user, req };
}
beforeEach(() => {
  window.localStorage.clear();
  resetOrganizations();
  resetAdminUsers();
  resetMemberships();
  resetOnboarding();
});

it("denies organization review without the existing organization permission", () => {
  expect(() =>
    organizationReviewActions.decide("ORG-003", "verified", "", { ...reviewer, permitted: false }),
  ).toThrow();
  expect(getOrganizations().find((o) => o.id === "ORG-003")?.verificationStatus).toBe("pending");
});
it("verifies the original creator even after another mock signup replaces the session", () => {
  const creator = onboardingActions.signup("Pembuat Pertama", "pertama@contoh.id");
  onboardingActions.choose("create");
  const org = onboardingActions.submitCreate(input);
  onboardingActions.signup("Pemohon Lain", "lain@contoh.id");
  organizationReviewActions.decide(org.id, "verified", "", reviewer);
  expect(getAdminUsers().find((u) => u.signupUserId === creator.id)).toMatchObject({
    organizationId: org.id,
    role: "Client",
    status: "Aktif",
  });
  expect(getOnboardingState().onboarding?.status).toBe("not_started");
});
it("requires revision notes before any organization state changes", () => {
  expect(() =>
    organizationReviewActions.decide("ORG-003", "needs_revision", "  ", reviewer),
  ).toThrow();
  expect(getOrganizations().find((o) => o.id === "ORG-003")?.verificationStatus).toBe("pending");
});
it("requires rejection notes before any organization state changes", () => {
  expect(() => organizationReviewActions.decide("ORG-003", "rejected", "", reviewer)).toThrow();
  expect(getOrganizations().find((o) => o.id === "ORG-003")?.verificationStatus).toBe("pending");
});
it("verification creates a stable creator membership and completes onboarding without granting admin", () => {
  const user = onboardingActions.signup("Pembuat Contoh", "pembuat@contoh.id");
  onboardingActions.choose("create");
  const org = onboardingActions.submitCreate(input);
  const originals = getAdminUsers();
  organizationReviewActions.decide(org.id, "verified", "Legalitas lengkap.", reviewer);
  const member = getAdminUsers().find((u) => u.signupUserId === user.id);
  expect(member).toMatchObject({
    organizationId: org.id,
    org: org.key,
    role: "Client",
    status: "Aktif",
  });
  expect(getAdminUsers().slice(0, originals.length)).toEqual(originals);
  expect(getOnboardingState().onboarding).toMatchObject({
    status: "completed",
    memberUserId: member?.id,
  });
  expect(
    getOrganizations()
      .find((o) => o.id === org.id)
      ?.reviewHistory?.at(-1),
  ).toMatchObject({
    actorId: "U-001",
    actor: reviewer.name,
    status: "verified",
    note: "Legalitas lengkap.",
  });
  expect(canAccessWithOnboarding("client", "/admin/organizations", defaultGrants, false)).toBe(
    false,
  );
});
it("organization revision synchronizes onboarding and preserves the reviewer reason", () => {
  onboardingActions.signup("Pembuat Contoh", "pembuat@contoh.id");
  onboardingActions.choose("create");
  const org = onboardingActions.submitCreate(input);
  organizationReviewActions.decide(org.id, "needs_revision", "Lengkapi surat PIC.", reviewer);
  expect(getOnboardingState().onboarding?.status).toBe("needs_revision");
  expect(getOrganizations().find((o) => o.id === org.id)?.notes).toContain("Lengkapi surat PIC.");
});
it("organization rejection preserves its reason and creates no creator member", () => {
  const user = onboardingActions.signup("Pembuat Contoh", "pembuat@contoh.id");
  onboardingActions.choose("create");
  const org = onboardingActions.submitCreate(input);
  organizationReviewActions.decide(org.id, "rejected", "Legalitas tidak valid.", reviewer);
  expect(getOnboardingState().onboarding?.status).toBe("needs_revision");
  expect(getAdminUsers().some((u) => u.signupUserId === user.id)).toBe(false);
  expect(
    getOrganizations()
      .find((o) => o.id === org.id)
      ?.reviewHistory?.at(-1)?.note,
  ).toBe("Legalitas tidak valid.");
});
it("approved membership waits for organization verification before enabling workflows", () => {
  const { req } = join("ORG-003");
  membershipReviewActions.approve(req.id, reviewer);
  expect(getOnboardingState().onboarding?.status).toBe("pending_review");
  expect(isOnboardingRestricted()).toBe(true);
  organizationReviewActions.decide("ORG-003", "verified", "", reviewer);
  expect(getOnboardingState().onboarding?.status).toBe("completed");
  expect(isOnboardingRestricted()).toBe(false);
});
it("approval links signup identity, directory selector and persisted onboarding", () => {
  const { user, req } = join();
  const approved = membershipReviewActions.approve(req.id, reviewer);
  expect(getAdminUsers().find((u) => u.id === approved.memberUserId)).toMatchObject({
    signupUserId: user.id,
    organizationId: "ORG-004",
    role: "Client",
  });
  expect(getOnboardingState().onboarding).toMatchObject({
    organizationId: "ORG-004",
    status: "completed",
    memberUserId: approved.memberUserId,
  });
  const stored = JSON.parse(window.localStorage.getItem("grazu.users.v1") ?? "[]");
  expect(stored.find((u: { id: string }) => u.id === approved.memberUserId)?.organizationId).toBe(
    "ORG-004",
  );
});
it("rejected membership synchronizes onboarding with no active member", () => {
  const { user, req } = join();
  membershipReviewActions.reject(req.id, reviewer, "Identitas tidak sesuai.");
  expect(getOnboardingState().onboarding?.status).toBe("needs_revision");
  expect(getMemberships().find((r) => r.id === req.id)?.reason).toBe("Identitas tidak sesuai.");
  expect(getAdminUsers().some((u) => u.signupUserId === user.id)).toBe(false);
});
it("blocks self approval even if the reviewer uses another ID with the same email", () => {
  const { req } = join();
  expect(() =>
    membershipReviewActions.approve(req.id, { ...reviewer, email: req.email }),
  ).toThrow();
  expect(() =>
    membershipReviewActions.reject(req.id, { ...reviewer, email: req.email }, "Alasan"),
  ).toThrow();
  expect(getMemberships().find((r) => r.id === req.id)?.status).toBe("pending");
});
it("cannot approve membership in an inactive organization", () => {
  orgAdminActions.setActive("ORG-004", false);
  expect(() => membershipReviewActions.approve("MR-001", reviewer)).toThrow();
  expect(getMemberships().find((r) => r.id === "MR-001")?.status).toBe("pending");
});
it("reuses an existing directory account and preserves its application role", () => {
  const req = membershipActions.request({
    userId: "U-002",
    name: "Ayulia Ningsih",
    email: "operator@demo.grazu.id",
    organizationId: "ORG-004",
  });
  const count = getAdminUsers().length;
  membershipReviewActions.approve(req.id, reviewer);
  expect(getAdminUsers()).toHaveLength(count);
  expect(getAdminUsers().find((u) => u.id === "U-002")?.role).toBe("Admin / Customer Service");
});
it("records creation and edits under the real applicant actor", () => {
  onboardingActions.signup("Pembuat Contoh", "pembuat@contoh.id");
  onboardingActions.choose("create");
  const org = onboardingActions.submitCreate(input);
  onboardingActions.edit();
  onboardingActions.submitCreate({ ...input, address: "Alamat baru" });
  expect(
    getAuditEvents()
      .slice(0, 2)
      .map((e) => [e.actor, e.target]),
  ).toEqual([
    ["Pembuat Contoh", org.name],
    ["Pembuat Contoh", org.name],
  ]);
});
it("records membership request, approval and rejection actor, target, action and timestamp", () => {
  const { req } = join();
  membershipReviewActions.approve(req.id, reviewer);
  membershipReviewActions.reject("MR-001", reviewer, "Tidak memenuhi syarat.");
  for (const action of [
    "Mengajukan keanggotaan organisasi",
    "Menyetujui keanggotaan organisasi",
    "Menolak permintaan keanggotaan",
  ]) {
    const event = getAuditEvents().find((e) => e.action === action);
    expect(event?.actor).toBeTruthy();
    expect(event?.target).toContain("Bank Nusantara");
    expect(event?.at).toBeTruthy();
  }
});
