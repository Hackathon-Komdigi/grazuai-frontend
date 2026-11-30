import { afterEach, describe, expect, it, vi } from "vitest";
import {
  consumeOrganizationInvitationReturn,
  rememberOrganizationInvitation,
} from "@/lib/invitation-continuation";

afterEach(() => {
  window.sessionStorage.clear();
  vi.useRealTimers();
});
describe("organization invitation continuation", () => {
  it("keeps a valid token only in same-tab storage until sign-in consumes it", () => {
    const token = "a".repeat(43);
    rememberOrganizationInvitation(token);
    expect(consumeOrganizationInvitationReturn()).toBe(`/invite/organization/${token}`);
    expect(consumeOrganizationInvitationReturn()).toBeNull();
  });
  it("rejects stale and malformed continuation data", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-11-03T00:00:00Z"));
    rememberOrganizationInvitation("short");
    expect(consumeOrganizationInvitationReturn()).toBeNull();
    rememberOrganizationInvitation("b".repeat(43));
    vi.advanceTimersByTime(25 * 60 * 60 * 1000);
    expect(consumeOrganizationInvitationReturn()).toBeNull();
  });
});
