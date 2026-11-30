import { beforeEach, expect, it, vi } from "vitest";

beforeEach(() => {
  window.localStorage.clear();
  vi.resetModules();
});

it("hydrates custom organizations before allocating a new stable ID", async () => {
  const { seedOrganizations, getOrganizations, orgAdminActions } = await import("@/lib/admin-orgs");
  const base = seedOrganizations[0];
  if (!base) throw new Error("Missing seed");
  window.localStorage.setItem(
    "grazu.organizations.v1",
    JSON.stringify([
      ...seedOrganizations,
      { ...base, id: "ORG-020", key: "ORG-020", name: "Dinas Dua Puluh" },
    ]),
  );
  expect(getOrganizations().some((o) => o.id === "ORG-020")).toBe(true);
  const next = orgAdminActions.create({ ...base, name: "Dinas Berikutnya" });
  expect(next.id).toBe("ORG-021");
  expect(new Set(getOrganizations().map((o) => o.id)).size).toBe(getOrganizations().length);
});

it("normalizes persisted directory keys and rejects unknown IDs without losing valid edits", async () => {
  const { getAdminUsers } = await import("@/lib/admin-users");
  const seed = getAdminUsers();
  const base = seed.find((u) => u.id === "U-007");
  if (!base) throw new Error("Missing user");
  vi.resetModules();
  window.localStorage.setItem(
    "grazu.users.v1",
    JSON.stringify([
      { ...base, name: "Hendra Diperbarui", org: "Salah" },
      { ...base, id: "U-099", email: "invalid@contoh.id", organizationId: "ORG-missing" },
    ]),
  );
  const { getAdminUsers: reload } = await import("@/lib/admin-users");
  expect(reload().find((u) => u.id === "U-007")).toMatchObject({
    name: "Hendra Diperbarui",
    organizationId: "ORG-004",
    org: "Bank Nusantara",
  });
  expect(reload().some((u) => u.id === "U-099")).toBe(false);
});

it("preserves the directory and pending decision when a signup email belongs to another organization", async () => {
  const { getAdminUsers } = await import("@/lib/admin-users");
  const { onboardingActions } = await import("@/lib/onboarding");
  const { getMemberships } = await import("@/lib/memberships");
  const { membershipReviewActions } = await import("@/lib/membership-review");
  onboardingActions.signup("Anisa Tiruan", "anisa.putri@demo.grazu.id");
  onboardingActions.submitJoin("ORG-004");
  const req = getMemberships().at(-1);
  if (!req) throw new Error("Missing request");
  const original = getAdminUsers();
  expect(() =>
    membershipReviewActions.approve(req.id, { id: "U-001", name: "Dimas", permitted: true }),
  ).toThrow(/organisasi lain/);
  expect(getAdminUsers()).toEqual(original);
  expect(getMemberships().find((r) => r.id === req.id)?.status).toBe("pending");
});

it("does not reactivate an inactive account through membership approval", async () => {
  const { getAdminUsers } = await import("@/lib/admin-users");
  const { membershipActions } = await import("@/lib/memberships");
  const { membershipReviewActions } = await import("@/lib/membership-review");
  const req = membershipActions.request({
    userId: "U-003",
    name: "Rizky",
    email: "rizky.cs@demo.grazu.id",
    organizationId: "ORG-009",
  });
  expect(() =>
    membershipReviewActions.approve(req.id, { id: "U-001", name: "Dimas", permitted: true }),
  ).toThrow(/nonaktif/);
  expect(getAdminUsers().find((u) => u.id === "U-003")?.status).toBe("Nonaktif");
});

it("does not commit verification before detecting a creator directory conflict", async () => {
  const { onboardingActions } = await import("@/lib/onboarding");
  const { getOrganizations } = await import("@/lib/admin-orgs");
  const { getAdminUsers } = await import("@/lib/admin-users");
  const { organizationReviewActions } = await import("@/lib/organization-review");
  onboardingActions.signup("Anisa Tiruan", "anisa.putri@demo.grazu.id");
  const org = onboardingActions.submitCreate({
    name: "Organisasi Konflik",
    type: "Swasta",
    sector: "Pemerintahan",
    regionScope: "NATIONAL",
    provinceCode: "NATIONAL",
    cityCode: "NATIONAL",
    verificationStatus: "pending",
    isActive: true,
  });
  const original = getAdminUsers();
  expect(() =>
    organizationReviewActions.decide(org.id, "verified", "", {
      id: "U-001",
      name: "Dimas",
      permitted: true,
    }),
  ).toThrow(/organisasi lain/);
  expect(getOrganizations().find((o) => o.id === org.id)?.verificationStatus).toBe("pending");
  expect(getAdminUsers()).toEqual(original);
});

it("rejects duplicate directory email writes before mutating users", async () => {
  const { adminUserActions, getAdminUsers } = await import("@/lib/admin-users");
  const original = getAdminUsers();
  const base = original[0];
  if (!base) throw new Error("Missing seed");
  expect(() => adminUserActions.add({ ...base, email: " SUPERADMIN@demo.grazu.id " })).toThrow(
    /Email sudah/,
  );
  expect(getAdminUsers()).toEqual(original);
});

it("keeps profile rename in the master without reassigning existing users or products", async () => {
  const { organizationActions } = await import("@/lib/organization");
  const { getOrganizations } = await import("@/lib/admin-orgs");
  const { getAdminUsers } = await import("@/lib/admin-users");
  const { getUseCases } = await import("@/lib/use-cases");
  const users = getAdminUsers();
  const products = getUseCases();
  organizationActions.updateOrg({
    name: "Kementerian Diperbarui",
    type: "Kementerian/Lembaga",
    sector: "Pemerintahan",
    province: "DKI Jakarta",
    city: "Kota Administrasi Jakarta Pusat",
    website: "",
    description: "Instansi pelayanan publik yang diperbarui.",
  });
  expect(getOrganizations().find((o) => o.id === "ORG-001")).toMatchObject({
    name: "Kementerian Diperbarui",
    key: "Kementerian Pelayanan Publik",
  });
  expect(getAdminUsers()).toEqual(users);
  expect(getUseCases()).toEqual(products);
});

it("saves the reassigned representative profile to the displayed organization only", async () => {
  const { adminUserActions, getAdminUsers } = await import("@/lib/admin-users");
  const { organizationActions } = await import("@/lib/organization");
  const { getOrganizations } = await import("@/lib/admin-orgs");
  const user = getAdminUsers().find((u) => u.id === "U-004");
  if (!user) throw new Error("Missing representative");
  adminUserActions.update(user.id, { ...user, organizationId: "ORG-004" });
  const original = getOrganizations().find((o) => o.id === "ORG-001");
  organizationActions.updateOrg({
    name: "Bank Nusantara Diperbarui",
    type: "Swasta",
    sector: "Keuangan",
    province: "DKI Jakarta",
    city: "Kota Administrasi Jakarta Pusat",
    website: "",
    description: "Profil organisasi yang telah dipindahkan.",
  });
  expect(getOrganizations().find((o) => o.id === "ORG-004")).toMatchObject({
    name: "Bank Nusantara Diperbarui",
    key: "Bank Nusantara",
  });
  expect(getOrganizations().find((o) => o.id === "ORG-001")).toEqual(original);
});

it("scopes representative visibility and product-linked details to its own organization", async () => {
  const { getUseCases } = await import("@/lib/use-cases");
  const { scopeUseCases, belongsToVisibleProduct } = await import("@/lib/scope");
  const products = getUseCases();
  const visible = scopeUseCases(products, "client", "Kementerian Pelayanan Publik");
  expect(visible.length).toBeGreaterThan(0);
  expect(belongsToVisibleProduct("UC-001", visible)).toBe(true);
  expect(belongsToVisibleProduct("UC-002", visible)).toBe(false);
  expect(belongsToVisibleProduct(undefined, visible)).toBe(false);
  expect(scopeUseCases(products, "superadmin", "")).toEqual(products);
  expect(scopeUseCases(products, "admin", "")).toEqual(products);
});
it("hydrates only valid unique membership requests and prevents repeated pending submissions", async () => {
  const base = {
    id: "MR-021",
    userId: "SU-qa",
    name: "Pemohon QA",
    email: "qa@contoh.id",
    organizationId: "ORG-004",
    status: "pending",
    requestedAt: "2026-10-19T14:24:00.000Z",
  };
  window.localStorage.setItem(
    "grazu.memberships.v1",
    JSON.stringify([
      base,
      base,
      { ...base, id: "MR-022", organizationId: "ORG-missing" },
      { ...base, id: "MR-023", userId: "SU-other", email: null },
    ]),
  );
  const { getMemberships, membershipActions } = await import("@/lib/memberships");
  expect(getMemberships()).toHaveLength(1);
  membershipActions.request(base);
  membershipActions.request(base);
  expect(getMemberships()).toHaveLength(1);
  expect(getMemberships()[0]?.id).toBe("MR-021");
});
