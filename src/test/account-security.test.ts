import { describe, expect, it } from "vitest";
import {
  demoSecurityService,
  passwordStrength,
  validatePasswordDraft,
} from "@/lib/account-security";

describe("account security (demo)", () => {
  it("requires a new password of at least 12 characters", () => {
    expect(
      validatePasswordDraft({ current: "old", next: "Short1!", confirm: "Short1!" }).next,
    ).toBeDefined();
    expect(
      validatePasswordDraft({ current: "old", next: "LongEnough12!", confirm: "LongEnough12!" }),
    ).toEqual({});
  });
  it("rejects a confirmation that does not match", () => {
    expect(
      validatePasswordDraft({ current: "old", next: "LongEnough12!", confirm: "LongEnough13!" })
        .confirm,
    ).toBeDefined();
  });
  it("rates a short password as weak", () => {
    expect(passwordStrength("Ab1!").score).toBeLessThanOrEqual(1);
    expect(passwordStrength("Abcdefghij1!").score).toBe(4);
  });
  it("never reports a password change, MFA enrollment, or session revocation as completed", async () => {
    expect(
      (await demoSecurityService.changePassword({ currentPassword: "a", newPassword: "b" })).ok,
    ).toBe(false);
    expect((await demoSecurityService.startMfaEnrollment("totp")).ok).toBe(false);
    expect((await demoSecurityService.revokeSession("S2")).ok).toBe(false);
  });
  it("reports MFA as inactive", async () => {
    expect(await demoSecurityService.getMfaStatus("U-001")).toEqual({ ok: true, data: "inactive" });
  });
});
