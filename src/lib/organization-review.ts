import { orgAdminActions, resolveOrganization, type VerificationStatus } from "./admin-orgs";
import { adminUserActions, getAdminUsers } from "./admin-users";
import { getMemberships } from "./memberships";
import { getOnboardingState, synchronizeOnboarding } from "./onboarding";

export interface OrganizationReviewer {
  id: string;
  name: string;
  permitted: boolean;
}

/** Frontend review orchestration only; the existing grant matrix supplies permission. */
export const organizationReviewActions = {
  decide(id: string, status: VerificationStatus, note: string, reviewer: OrganizationReviewer) {
    if (!reviewer.permitted) throw new Error("Anda tidak memiliki izin meninjau organisasi.");
    const org = resolveOrganization({ organizationId: id });
    if (!org) throw new Error("Organisasi tidak ditemukan.");
    const s = getOnboardingState();
    let memberUserId: string | undefined;
    const creator =
      org.creator ??
      (s.onboarding?.organizationId === id && s.onboarding.method === "create" ? s.user : null);
    const creatorAccount = creator
      ? getAdminUsers().find(
          (u) =>
            u.signupUserId === creator.id || u.email.toLowerCase() === creator.email.toLowerCase(),
        )
      : undefined;
    if (status === "verified" && creatorAccount && creatorAccount.organizationId !== org.id)
      throw new Error(
        "Pemohon sudah terdaftar di organisasi lain. Periksa penugasan melalui Manajemen Pengguna.",
      );
    if (status === "verified" && creatorAccount?.status === "Nonaktif")
      throw new Error("Akun pemohon nonaktif. Tinjau status akun melalui Manajemen Pengguna.");
    orgAdminActions.setVerification(id, status, note, reviewer.name, reviewer.id);
    if (status === "verified" && creator) {
      const existing = creatorAccount;
      const draft = {
        name: existing?.name ?? creator.name,
        email: existing?.email ?? creator.email,
        role: existing?.role ?? ("Client" as const),
        status: "Aktif" as const,
        organizationId: org.id,
        org: org.key,
        signupUserId: creator.id,
      };
      if (existing) {
        adminUserActions.update(existing.id, draft);
        memberUserId = existing.id;
      } else {
        memberUserId = adminUserActions.add(draft, new Date().toISOString().slice(0, 10)).id;
      }
    } else if (s.onboarding?.method === "join") {
      memberUserId = getMemberships().find(
        (r) => r.userId === s.user?.id && r.organizationId === id && r.status === "approved",
      )?.memberUserId;
    }
    if (s.onboarding?.organizationId === id) synchronizeOnboarding(memberUserId);
  },
};
