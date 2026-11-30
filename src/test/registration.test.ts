import { describe, expect, it } from "vitest";
import {
  emptyRegistrationWorkflow,
  hasUnsavedRegistration,
  validateProposalFile,
} from "@/lib/registration";

describe("dual registration entry", () => {
  it("starts before the shared five-step wizard without a selected method or file", () => {
    expect(emptyRegistrationWorkflow()).toEqual({
      method: null,
      currentStep: 0,
      proposalFile: null,
    });
  });
  it("requires a proposal file to continue", () => {
    expect(validateProposalFile(null)).not.toBeNull();
  });
  it("accepts PDF, DOCX, TXT using existing document rules", () => {
    for (const [name, type] of [
      ["p.pdf", "application/pdf"],
      ["p.docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"],
      ["p.txt", "text/plain"],
    ] as const) {
      expect(validateProposalFile(new File(["proposal"], name, { type }))).toBeNull();
    }
    expect(validateProposalFile(new File(["data"], "p.csv", { type: "text/csv" }))).not.toBeNull();
    expect(
      validateProposalFile(new File(["data"], "p.pdf", { type: "text/plain" })),
    ).not.toBeNull();
  });
  it("enforces the exact 20 MB proposal boundary", () => {
    const proposal = new File(["proposal"], "p.txt", { type: "text/plain" });
    Object.defineProperty(proposal, "size", { value: 20 * 1024 * 1024, configurable: true });
    expect(validateProposalFile(proposal)).toBeNull();
    Object.defineProperty(proposal, "size", { value: 20 * 1024 * 1024 + 1 });
    expect(validateProposalFile(proposal)).not.toBeNull();
  });
  it("does not treat automatic organization fill as unsaved user input", () => {
    expect(hasUnsavedRegistration({ org: "Org A", name: "" }, "Org A", null, 0, false, false)).toBe(
      false,
    );
  });
  it("protects entered values, proposal, attachments, datasets, and agreement before discard", () => {
    expect(hasUnsavedRegistration({ name: "Produk" }, null, null, 0, false, false)).toBe(true);
    expect(hasUnsavedRegistration({}, null, new File(["a"], "p.txt"), 0, false, false)).toBe(true);
    expect(hasUnsavedRegistration({}, null, null, 1, false, false)).toBe(true);
    expect(hasUnsavedRegistration({}, null, null, 0, true, false)).toBe(true);
    expect(hasUnsavedRegistration({}, null, null, 0, false, true)).toBe(true);
  });
});
