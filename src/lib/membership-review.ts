import { resolveOrganization } from "./admin-orgs";
import { adminUserActions, getAdminUsers } from "./admin-users";
import { logAudit } from "./audit";
import {
  _replaceRequest,
  getMemberships,
  type MembershipRequest,
  type Reviewer,
} from "./memberships";
import { getOnboardingState, synchronizeOnboarding } from "./onboarding";

/**
 * Approve/reject membership requests and synchronize admin user records.
 * Kept apart from the request store so onboarding and role modules never import user records.
 */
function review(id: string, reviewer: Reviewer) {
  const req = getMemberships().find((r) => r.id === id);
  if (!req) throw new Error("Permintaan keanggotaan tidak ditemukan.");
  if (!reviewer.permitted)
    throw new Error("Anda tidak memiliki izin memproses permintaan keanggotaan.");
  const self = getAdminUsers().find((u) => u.id === reviewer.id);
  if (
    reviewer.id === req.userId ||
    reviewer.id === req.memberUserId ||
    self?.signupUserId === req.userId ||
    reviewer.email?.toLowerCase() === req.email.toLowerCase() ||
    (self && self.email.toLowerCase() === req.email.toLowerCase())
  )
    throw new Error("Anda tidak dapat memproses permintaan keanggotaan milik sendiri.");
  if (req.status !== "pending") throw new Error("Permintaan ini sudah diproses.");
  const org = resolveOrganization({ organizationId: req.organizationId });
  if (!org) throw new Error("Organisasi tidak ditemukan.");
  return { req, org };
}

export const membershipReviewActions = {
  approve(id: string, reviewer: Reviewer) {
    const { req, org } = review(id, reviewer);
    if (!org.isActive) throw new Error("Aktifkan organisasi sebelum menyetujui keanggotaan.");
    // Preserve an existing application role; newly created directory members are Clients.
    const existing = getAdminUsers().find((u) => u.email.toLowerCase() === req.email.toLowerCase());
    if (existing?.status === "Nonaktif")
      throw new Error("Akun pemohon nonaktif. Tinjau status akun melalui Manajemen Pengguna.");
    if (
      existing &&
      existing.organizationId !== org.id &&
      req.userId !== existing.id &&
      req.userId !== existing.signupUserId
    )
      throw new Error(
        "Email pemohon sudah terdaftar di organisasi lain. Periksa penugasan melalui Manajemen Pengguna.",
      );
    let memberUserId: string;
    if (existing) {
      adminUserActions.update(existing.id, {
        name: existing.name,
        email: existing.email,
        role: existing.role,
        org: org.key,
        organizationId: org.id,
        status: "Aktif",
        signupUserId: existing.signupUserId ?? req.userId,
      });
      memberUserId = existing.id;
    } else {
      memberUserId = adminUserActions.add({
        name: req.name,
        email: req.email,
        role: "Client",
        org: org.key,
        organizationId: org.id,
        status: "Aktif",
        signupUserId: req.userId,
      }).id;
    }
    const rec: MembershipRequest = {
      ...req,
      status: "approved",
      reviewedAt: new Date().toISOString(),
      reviewerId: reviewer.id,
      reviewerName: reviewer.name,
      memberUserId,
    };
    _replaceRequest(rec);
    if (getOnboardingState().user?.id === req.userId) synchronizeOnboarding(memberUserId);
    logAudit({
      action: "Menyetujui keanggotaan organisasi",
      target: `${req.name} → ${org.name}`,
      category: "Organisasi",
      actor: reviewer.name,
    });
    return rec;
  },
  reject(id: string, reviewer: Reviewer, reason: string) {
    if (!reason.trim()) throw new Error("Alasan penolakan wajib diisi.");
    const { req, org } = review(id, reviewer);
    const rec: MembershipRequest = {
      ...req,
      status: "rejected",
      reviewedAt: new Date().toISOString(),
      reviewerId: reviewer.id,
      reviewerName: reviewer.name,
      reason: reason.trim(),
    };
    _replaceRequest(rec);
    if (getOnboardingState().user?.id === req.userId) synchronizeOnboarding();
    logAudit({
      action: "Menolak permintaan keanggotaan",
      target: `${req.name} → ${org.name}`,
      category: "Organisasi",
      actor: reviewer.name,
    });
    return rec;
  },
};
