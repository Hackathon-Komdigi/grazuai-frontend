import { beforeEach, describe, expect, it } from "vitest";
import { getOrganizations, orgAdminActions, resetOrganizations } from "@/lib/admin-orgs";
import {
  effectiveOnboardingStatus,
  getOnboardingState,
  isOnboardingRestricted,
  onboardingActions,
  resetOnboarding,
} from "@/lib/onboarding";
import { canAccessWithOnboarding, defaultGrants } from "@/lib/demo-roles";

const input = {
  name: "Dinas Kominfo Contoh",
  type: "Kementerian/Lembaga",
  sector: "Pemerintahan",
  regionScope: "REGIONAL" as const,
  provinceCode: "31",
  cityCode: "31.71",
  address: "",
  contactEmail: "",
  contactPhone: "",
  website: "",
  verificationStatus: "pending" as const,
  isActive: true,
};

describe("post-signup onboarding", () => {
  beforeEach(() => {
    resetOrganizations();
    resetOnboarding();
  });

  it("existing users without a signup session are never restricted", () => {
    expect(isOnboardingRestricted()).toBe(false);
  });

  it("new organizations start pending and keep the creator", () => {
    const user = onboardingActions.signup("Budi", "budi@contoh.id");
    onboardingActions.choose("create");
    const org = onboardingActions.submitCreate({ ...input, verificationStatus: "verified" });
    expect(org.verificationStatus).toBe("pending");
    const o = getOnboardingState().onboarding!;
    expect(o.status).toBe("pending_review");
    expect(o.createdByUserId).toBe(user.id);
    expect(isOnboardingRestricted()).toBe(true);
  });

  it("repeated submissions do not duplicate the organization", () => {
    onboardingActions.signup("Budi", "budi@contoh.id");
    onboardingActions.choose("create");
    const count = getOrganizations().length;
    onboardingActions.submitCreate(input);
    onboardingActions.submitCreate(input);
    onboardingActions.edit();
    onboardingActions.submitCreate({ ...input, address: "Jl. Merdeka 1" });
    expect(getOrganizations().length).toBe(count + 1);
  });

  it("joining requests membership but stays pending", () => {
    onboardingActions.signup("Sari", "sari@contoh.id");
    onboardingActions.choose("join");
    onboardingActions.submitJoin("ORG-004");
    expect(effectiveOnboardingStatus(getOnboardingState().onboarding)).toBe("pending_review");
    expect(isOnboardingRestricted()).toBe(true);
  });

  it("onboarding completes only after an administrator verifies the organization", () => {
    onboardingActions.signup("Budi", "budi@contoh.id");
    onboardingActions.choose("create");
    const org = onboardingActions.submitCreate(input);
    orgAdminActions.setVerification(org.id, "verified");
    expect(isOnboardingRestricted()).toBe(false);
  });

  it("restricted clients keep the dashboard and onboarding but not organization modules", () => {
    expect(canAccessWithOnboarding("client", "/app", defaultGrants, true)).toBe(true);
    expect(
      canAccessWithOnboarding("client", "/app/onboarding/organization", defaultGrants, true),
    ).toBe(true);
    expect(canAccessWithOnboarding("client", "/app/use-cases/new", defaultGrants, true)).toBe(
      false,
    );
    expect(canAccessWithOnboarding("client", "/app/use-cases/new", defaultGrants, false)).toBe(
      true,
    );
  });
});
