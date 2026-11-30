import { membershipReviewActions } from "@/lib/membership-review";
import { beforeEach, describe, expect, it } from "vitest";
import { orgAdminActions, resetOrganizations, getOrganizations } from "@/lib/admin-orgs";
import { getAdminUsers, resetAdminUsers } from "@/lib/admin-users";
import {
  getMemberships,
  membershipActions,
  resetMemberships,
  canProcessMemberships,
} from "@/lib/memberships";
import {
  effectiveOnboardingStatus,
  onboardingActions,
  resetOnboarding,
  getOnboardingState,
} from "@/lib/onboarding";
import { defaultGrants } from "@/lib/demo-roles";

const admin = { id: "U-001", name: "Dimas Prakoso", permitted: true };

beforeEach(() => {
  window.localStorage.clear();
  resetOrganizations();
  resetAdminUsers();
  resetMemberships();
  resetOnboarding();
});

describe("organization verification", () => {
  it("requires a note for revision requests and rejections", () => {
    expect(() => orgAdminActions.setVerification("ORG-003", "needs_revision")).toThrow();
    expect(() => orgAdminActions.setVerification("ORG-003", "rejected", " ")).toThrow();
  });
  it("records verification decisions in review history", () => {
    orgAdminActions.setVerification("ORG-003", "rejected", "Dokumen tidak sah.", "Dimas Prakoso");
    const org = getOrganizations().find((o) => o.id === "ORG-003")!;
    expect(org.verificationStatus).toBe("rejected");
    expect(org.reviewHistory?.at(-1)).toMatchObject({
      status: "rejected",
      note: "Dokumen tidak sah.",
      actor: "Dimas Prakoso",
    });
  });
});

describe("membership requests", () => {
  it("only organization or user managers may process requests", () => {
    expect(canProcessMemberships(defaultGrants.client)).toBe(false);
    expect(() =>
      membershipReviewActions.approve("MR-001", { ...admin, permitted: false }),
    ).toThrow();
  });
  it("approval creates an active Client member linked by organization ID", () => {
    membershipReviewActions.approve("MR-001", admin);
    const user = getAdminUsers().find((u) => u.email === "rina.kartika@banknusantara.co.id")!;
    expect(user).toMatchObject({ role: "Client", status: "Aktif", organizationId: "ORG-004" });
    expect(getMemberships().find((r) => r.id === "MR-001")?.status).toBe("approved");
  });
  it("rejection requires a reason and creates no membership", () => {
    expect(() => membershipReviewActions.reject("MR-001", admin, "")).toThrow();
    const before = getAdminUsers().length;
    membershipReviewActions.reject("MR-001", admin, "Bukan pegawai.");
    expect(getAdminUsers().length).toBe(before);
    expect(getMemberships().find((r) => r.id === "MR-001")).toMatchObject({
      status: "rejected",
      reason: "Bukan pegawai.",
    });
  });
  it("blocks approving one's own request", () => {
    onboardingActions.signup("Sari", "sari@contoh.id");
    onboardingActions.choose("join");
    onboardingActions.submitJoin("ORG-004");
    const req = getMemberships().at(-1)!;
    expect(() =>
      membershipReviewActions.approve(req.id, { id: req.userId, name: "Sari", permitted: true }),
    ).toThrow();
  });
  it("approval completes and rejection reopens the applicant's onboarding", () => {
    onboardingActions.signup("Sari", "sari@contoh.id");
    onboardingActions.choose("join");
    onboardingActions.submitJoin("ORG-004");
    const req = getMemberships().at(-1)!;
    expect(effectiveOnboardingStatus(getOnboardingState().onboarding)).toBe("pending_review");
    membershipReviewActions.approve(req.id, admin);
    expect(effectiveOnboardingStatus(getOnboardingState().onboarding)).toBe("completed");

    onboardingActions.signup("Budi", "budi@contoh.id");
    onboardingActions.choose("join");
    onboardingActions.submitJoin("ORG-004");
    membershipReviewActions.reject(getMemberships().at(-1)!.id, admin, "Tidak dikenal.");
    expect(effectiveOnboardingStatus(getOnboardingState().onboarding)).toBe("needs_revision");
  });
});
