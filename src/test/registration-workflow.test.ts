import { describe, expect, it } from "vitest";
import {
  addUseCase,
  canCreateUseCase,
  canEditUseCase,
  mutateUseCaseDocuments,
  filterUseCases,
  getUseCases,
  getRegistrationHistory,
  registrationStatuses,
  registrationStatusLabels,
  reviewUseCase,
  updateUseCase,
  type UseCase,
  type WorkflowActor,
} from "@/lib/use-cases";
import { grantActions } from "@/lib/demo-roles";
import {
  emptyDatasetSubmission,
  getDatasetRegistration,
  retainDatasetRegistration,
} from "@/lib/datasets";
import { documentActions, getDocuments } from "@/lib/documents";
const client: WorkflowActor = {
  actorId: "client-1",
  name: "Perwakilan",
  role: "client",
  orgKey: "Kementerian Pelayanan Publik",
};
const reviewer: WorkflowActor = {
  actorId: "reviewer-1",
  name: "Operator",
  role: "admin",
  orgKey: "",
};
function record(): UseCase {
  const source = getUseCases()[0];
  if (!source) throw new Error("Missing fixture");
  return addUseCase(
    {
      ...source,
      org: client.orgKey,
      name: "Produk uji registrasi",
      province: "DKI Jakarta",
      city: "Jakarta Pusat",
      provinceCode: null,
      cityCode: null,
      regionScope: null,
    },
    client,
  );
}
describe("frontend registration lifecycle", () => {
  it("rejects cross-organization creation without changing the registry", () => {
    const uc = record();
    const before = getUseCases();
    expect(() => addUseCase({ ...uc, org: "Other organization" }, client)).toThrow();
    expect(getUseCases()).toBe(before);
  });
  it("checks the current create permission at submission", () => {
    const uc = record();
    const before = getUseCases();
    try {
      grantActions.toggle("client", "usecases.create");
      expect(canCreateUseCase("client")).toBe(false);
      expect(() => addUseCase(uc, client)).toThrow();
      expect(getUseCases()).toBe(before);
    } finally {
      grantActions.reset();
    }
  });
  it("rechecks document write permissions and review locks before executing a stale dialog", () => {
    const uc = record();
    let mutations = 0;
    reviewUseCase(uc.id, "start", reviewer);
    expect(() =>
      mutateUseCaseDocuments(uc.id, client, () => {
        mutations += 1;
      }),
    ).toThrow();
    expect(mutations).toBe(0);
    expect(getRegistrationHistory(uc.id)).toHaveLength(2);
  });
  it("rejects document changes from another organization or a reviewer", () => {
    const uc = record();
    let mutations = 0;
    expect(() =>
      mutateUseCaseDocuments(uc.id, { ...client, orgKey: "Other organization" }, () => {
        mutations += 1;
      }),
    ).toThrow();
    expect(() =>
      mutateUseCaseDocuments(uc.id, reviewer, () => {
        mutations += 1;
      }),
    ).toThrow();
    expect(mutations).toBe(0);
  });
  it.each(["approve", "reject", "revise"] as const)(
    "document changes resubmit a %s record through the same lifecycle",
    (action) => {
      const uc = record();
      reviewUseCase(uc.id, "start", reviewer);
      reviewUseCase(uc.id, action, reviewer, "Previous review");
      let mutations = 0;
      mutateUseCaseDocuments(uc.id, client, () => {
        mutations += 1;
      });
      expect(mutations).toBe(1);
      const updated = getUseCases().find((row) => row.id === uc.id);
      expect(updated?.registrationStatus).toBe("registered");
      expect(updated?.revision).toBe(1);
      expect(getRegistrationHistory(uc.id)[0]?.newStatus).toBe("registered");
    },
  );
  it("supports six registration states independently of risk", () => {
    expect(registrationStatuses).toEqual([
      "draft",
      "registered",
      "under_review",
      "approved",
      "rejected",
      "needs_revision",
    ]);
    const uc = record();
    const started = reviewUseCase(uc.id, "start", reviewer);
    expect(started.registrationStatus).toBe("under_review");
    expect(started.risk).toBe(uc.risk);
    expect(started.status).toBe(registrationStatusLabels.under_review);
  });
  it.each(["registered", "approved", "rejected", "needs_revision"] as const)(
    "allows own organization edits in %s",
    (registrationStatus) => {
      const uc = record();
      expect(canEditUseCase({ ...uc, registrationStatus }, "client", client.orgKey)).toBe(true);
    },
  );
  it("rejects cross-organization edits and changing the organization association", () => {
    const uc = record();
    expect(canEditUseCase(uc, "client", "Other organization")).toBe(false);
    expect(() =>
      updateUseCase(
        uc.id,
        { ...uc, name: "Intrusion" },
        { ...client, orgKey: "Other organization" },
      ),
    ).toThrow();
    expect(() => updateUseCase(uc.id, { ...uc, org: "Other organization" }, client)).toThrow();
    expect(getUseCases().find((item) => item.id === uc.id)?.org).toBe(client.orgKey);
  });
  it("blocks edits during review at the repository boundary", () => {
    const uc = record();
    const started = reviewUseCase(uc.id, "start", reviewer);
    expect(canEditUseCase(started, "client", client.orgKey)).toBe(false);
    expect(() => updateUseCase(uc.id, { ...uc, name: "Blocked" }, client)).toThrow(
      "Data tidak dapat diubah selama proses review berlangsung.",
    );
  });
  it("denies representative review actions", () => {
    const uc = record();
    expect(() => reviewUseCase(uc.id, "start", client)).toThrow();
    expect(getRegistrationHistory(uc.id)).toHaveLength(1);
  });
  it("membuka kembali persetujuan untuk review ulang tanpa menghapus keputusan lama", () => {
    const uc = record();
    reviewUseCase(uc.id, "start", reviewer);
    const approved = reviewUseCase(uc.id, "approve", reviewer, "Persetujuan awal.");
    expect(() => reviewUseCase(uc.id, "reopen", client)).toThrow();
    const reopened = reviewUseCase(uc.id, "reopen", reviewer);
    expect(reopened.registrationStatus).toBe("under_review");
    expect(reopened.lastReview).toEqual(approved.lastReview);
    expect(reopened.reviewNote).toBe("Persetujuan awal.");
    expect(canEditUseCase(reopened, "client", client.orgKey)).toBe(false);
    expect(getRegistrationHistory(uc.id)[0]).toMatchObject({
      previousStatus: "approved",
      newStatus: "under_review",
    });
    expect(() => reviewUseCase(uc.id, "reopen", reviewer)).toThrow();
    const approvedAgain = reviewUseCase(uc.id, "approve", reviewer, "Keputusan diperbaiki.");
    expect(approvedAgain.registrationStatus).toBe("approved");
    expect(approvedAgain.reviewNote).toBe("Keputusan diperbaiki.");
  });
  it("respects existing edit and review grants", () => {
    const uc = record();
    try {
      grantActions.toggle("client", "usecases.update");
      expect(canEditUseCase(uc, "client", client.orgKey)).toBe(false);
      expect(() => updateUseCase(uc.id, uc, client)).toThrow();
      grantActions.toggle("admin", "usecases.review");
      expect(() => reviewUseCase(uc.id, "start", reviewer)).toThrow();
    } finally {
      grantActions.reset();
    }
  });
  it("requires a nonblank revision request note", () => {
    const uc = record();
    reviewUseCase(uc.id, "start", reviewer);
    expect(() => reviewUseCase(uc.id, "revise", reviewer, "  ")).toThrow();
    const result = reviewUseCase(uc.id, "revise", reviewer, "Lengkapi dataset.");
    expect(result.registrationStatus).toBe("needs_revision");
    expect(result.reviewNote).toBe("Lengkapi dataset.");
  });
  it.each(["approve", "reject", "revise"] as const)(
    "preserves the %s decision and submits a new revision",
    (action) => {
      const uc = record();
      reviewUseCase(uc.id, "start", reviewer);
      const reviewed = reviewUseCase(uc.id, action, reviewer, "Catatan keputusan lama.");
      const next = updateUseCase(uc.id, { ...uc, name: "Produk direvisi" }, client);
      expect(next.registrationStatus).toBe("registered");
      expect(next.awaitingReview).toBe(true);
      expect(next.revision).toBe(1);
      expect(next.lastReview).toEqual(reviewed.lastReview);
      expect(next.revisions[0]?.previousStatus).toBe(reviewed.registrationStatus);
      expect(next.revisions[0]?.information.name).toBe(uc.name);
      expect(
        getRegistrationHistory(uc.id).some(
          (event) =>
            event.newStatus === reviewed.registrationStatus &&
            event.note === "Catatan keputusan lama.",
        ),
      ).toBe(true);
      expect(getRegistrationHistory(uc.id)[0]?.actorId).toBe(client.actorId);
      reviewUseCase(uc.id, "start", reviewer);
      reviewUseCase(uc.id, "approve", reviewer);
      const again = updateUseCase(uc.id, { ...uc, name: "Revisi kedua" }, client);
      expect(again.revision).toBe(2);
      expect(again.revisions).toHaveLength(2);
    },
  );
  it("ordinary edits remain registered without incrementing review revision", () => {
    const uc = record();
    const updated = updateUseCase(
      uc.id,
      { ...uc, description: "Deskripsi yang diperbarui" },
      client,
    );
    expect(updated.registrationStatus).toBe("registered");
    expect(updated.revision).toBe(0);
    expect(getRegistrationHistory(uc.id)).toHaveLength(2);
  });
  it.each(registrationStatuses)(
    "filters by canonical %s independently of compatibility labels",
    (registrationStatus) => {
      const uc = record();
      const row = { ...uc, registrationStatus, status: registrationStatusLabels.registered };
      expect(filterUseCases([row], "", "", "", registrationStatus)).toEqual([row]);
      expect(
        filterUseCases([row], "", "", "", registrationStatusLabels[registrationStatus]),
      ).toEqual([row]);
      const other = registrationStatus === "approved" ? "rejected" : "approved";
      expect(filterUseCases([row], "", "", "", other)).toEqual([]);
    },
  );
  it("preserves decisions and notes for pre-existing reviewed fixtures without inventing review events", () => {
    const uc = getUseCases().find((row) => row.id === "UC-004");
    if (!uc) throw new Error("Missing reviewed fixture");
    const eventsBefore = getRegistrationHistory(uc.id).length;
    const updated = updateUseCase(
      uc.id,
      { ...uc, name: "Pembelajaran direvisi" },
      { ...client, orgKey: uc.org },
    );
    expect(updated.registrationStatus).toBe("registered");
    expect(updated.revisions[0]?.previousStatus).toBe("needs_revision");
    expect(updated.revisions[0]?.reviewNote).toBe(
      "Silakan lengkapi informasi teknologi dan dataset fine-tuning.",
    );
    expect(updated.revisions[0]?.review).toBeUndefined();
    expect(getRegistrationHistory(uc.id)).toHaveLength(eventsBefore + 1);
  });
  it("rejects decisions outside an active review cycle", () => {
    const uc = record();
    expect(() => reviewUseCase(uc.id, "approve", reviewer)).toThrow();
    reviewUseCase(uc.id, "start", reviewer);
    expect(() => reviewUseCase(uc.id, "start", reviewer)).toThrow();
    reviewUseCase(uc.id, "reject", reviewer);
    expect(() => reviewUseCase(uc.id, "revise", reviewer, "Lengkapi dataset.")).toThrow();
    expect(getRegistrationHistory(uc.id).map((event) => event.newStatus)).toEqual([
      "rejected",
      "under_review",
      "registered",
    ]);
  });
  it("preserves product-linked datasets, documents, and all edited fields", () => {
    const uc = record();
    retainDatasetRegistration(uc.id, "Tidak", emptyDatasetSubmission());
    const doc = documentActions.add(
      uc.id,
      {
        title: "Proposal pengujian",
        category: "Proposal utama",
        description: "",
        fileName: "workflow.txt",
        format: "TXT",
        size: 24,
      },
      client.name,
    );
    const dataset = getDatasetRegistration(uc.id);
    const updated = updateUseCase(
      uc.id,
      {
        ...uc,
        modelProvider: "Model baru",
        province: "Jawa Barat",
        city: "Kota Bandung",
        provinceCode: null,
        cityCode: null,
        regionScope: null,
      },
      client,
    );
    expect(updated.modelProvider).toBe("Model baru");
    expect(updated.province).toBe("Jawa Barat");
    expect(updated.org).toBe(uc.org);
    expect(getDatasetRegistration(uc.id)).toBe(dataset);
    expect(getDocuments().find((item) => item.id === doc.id)).toEqual(doc);
    expect(getUseCases().filter((item) => item.id === uc.id)).toHaveLength(1);
  });
});
