import { beforeEach, describe, expect, it } from "vitest";
import {
  defaultPlatformSettings,
  getPlatformSettings,
  platformCategories,
  platformSettingsAccess,
  platformSettingsActions,
} from "@/lib/platform-settings";
import {
  canAccessOrganizationSettings,
  canEditOwnOrganization,
  getOrgChangeRequests,
  identityChangeNeedsReview,
  identityOf,
  orgSettingsActions,
  pendingRequestFor,
  type OrgEditor,
} from "@/lib/organization-change-requests";
import { getOrganizations, resetOrganizations } from "@/lib/admin-orgs";
import { defaultGrants, type Grants } from "@/lib/demo-roles";

const editorFor = (
  role: "superadmin" | "admin" | "client",
  organizationId: string | null,
): {
  role: typeof role;
  grants: Grants;
  actor: string;
} & OrgEditor => ({
  role,
  grants: defaultGrants,
  userId: "u-test",
  name: "Penguji Settings",
  organizationId,
  isSignupSession: false,
  actor: "Penguji Settings",
});

describe("platform settings access", () => {
  beforeEach(() => platformSettingsActions.resetForTests());

  it("gives the superadmin every category with edit rights", () => {
    const access = platformSettingsAccess("superadmin", defaultGrants);
    expect(access.canEdit).toBe(true);
    expect([...access.categories].sort()).toEqual([...platformCategories].sort());
  });

  it("limits the operator to read-only operational categories", () => {
    const access = platformSettingsAccess("admin", defaultGrants);
    expect(access.canEdit).toBe(false);
    expect(access.categories).toEqual(["upload", "governance"]);
  });

  it("never gives organization representatives or guests platform settings", () => {
    for (const role of ["client", "guest"] as const) {
      const access = platformSettingsAccess(role, defaultGrants);
      expect(access.categories).toEqual([]);
      expect(access.canEdit).toBe(false);
    }
  });

  it("updates the shared frontend configuration for an authorized administrator", () => {
    const next = {
      ...defaultPlatformSettings,
      general: { ...defaultPlatformSettings.general, platformName: "GRAZU-AI Uji" },
    };
    expect(platformSettingsActions.save(next, editorFor("superadmin", null))).toEqual([
      "general.platformName",
    ]);
    expect(getPlatformSettings().general.platformName).toBe("GRAZU-AI Uji");
  });

  it("blocks saving without the manage grant, whatever the matrix says", () => {
    for (const role of ["client", "admin"] as const) {
      const editor = editorFor(role, null);
      expect(() =>
        platformSettingsActions.save(
          {
            ...defaultPlatformSettings,
            general: { ...defaultPlatformSettings.general, platformName: "GRAZU-Uji" },
          },
          editor,
        ),
      ).toThrow(/izin/i);
    }
  });
});

describe("organization settings change requests", () => {
  beforeEach(() => {
    platformSettingsActions.resetForTests();
    resetOrganizations();
    orgSettingsActions.resetForTests();
  });

  const verifiedOrg = () =>
    getOrganizations().find((o) => o.verificationStatus === "verified" && o.isActive)!;

  it("shows organization settings only for authorized administrators or clients with an active organization", () => {
    const org = verifiedOrg();
    expect(canAccessOrganizationSettings("client", defaultGrants, org)).toBe(true);
    expect(
      canAccessOrganizationSettings("client", defaultGrants, { ...org, isActive: false }),
    ).toBe(false);
    expect(canAccessOrganizationSettings("admin", defaultGrants, org)).toBe(false);
    expect(canAccessOrganizationSettings("superadmin", defaultGrants, undefined)).toBe(true);
  });

  it("lets only the owning client edit its own organization", () => {
    const org = verifiedOrg();
    expect(canEditOwnOrganization(editorFor("client", org.id), org)).toBe(true);
    expect(canEditOwnOrganization(editorFor("client", "org-lain"), org)).toBe(false);
    expect(canEditOwnOrganization(editorFor("superadmin", org.id), org)).toBe(false);
  });

  it("updates organization contact data in the shared master repository", () => {
    const org = verifiedOrg();
    const editor = editorFor("client", org.id);
    orgSettingsActions.updateContact(editor, org.id, {
      contactEmail: "kontak@organisasi.id",
      contactPhone: "02112345678",
      website: "https://organisasi.id",
    });
    expect(getOrganizations().find((item) => item.id === org.id)?.contactEmail).toBe(
      "kontak@organisasi.id",
    );
  });

  it("files a change request for a verified organization instead of editing the master", () => {
    const org = verifiedOrg();
    const editor = editorFor("client", org.id);
    expect(identityChangeNeedsReview(org)).toBe(true);
    const before = getOrganizations().find((o) => o.id === org.id)!.name;

    const result = orgSettingsActions.submitIdentity(editor, org.id, {
      ...identityOf(org),
      name: `${org.name} Uji`,
    });
    expect(result).toBe("requested");

    const pending = pendingRequestFor(getOrgChangeRequests(), org.id);
    expect(pending?.changes.name).toBe(`${org.name} Uji`);
    expect(getOrganizations().find((o) => o.id === org.id)!.name).toBe(before);

    orgSettingsActions.cancel(editor, pending!.id);
    expect(pendingRequestFor(getOrgChangeRequests(), org.id)).toBeUndefined();
  });

  it("rejects editors of other organizations", () => {
    const org = verifiedOrg();
    const editor = editorFor("client", "org-lain");
    expect(() => orgSettingsActions.submitIdentity(editor, org.id, identityOf(org))).toThrow(
      /izin/i,
    );
  });
});
