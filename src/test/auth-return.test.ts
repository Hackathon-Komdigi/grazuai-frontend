import { describe, expect, it } from "vitest";
import { safeAuthReturn } from "@/lib/auth-return";

describe("real sign-in return path", () => {
  it("preserves local protected destinations", () => {
    expect(safeAuthReturn("/admin/ai-models")).toBe("/admin/ai-models");
    expect(safeAuthReturn("/app/policy/new?from=list")).toBe("/app/policy/new?from=list");
  });
  it("rejects external, ambiguous and login-loop destinations", () => {
    for (const path of [
      "https://example.com",
      "//example.com",
      "/\\example.com",
      "/%2f%2fexample.com",
      "/app/%0aevil",
      "/app/%5cevil",
      "/signin",
      "/invite/organization/invalid",
      `/invite/organization/${"a".repeat(43)}`,
      "/app/../signin",
      "%bad",
      null,
    ])
      expect(safeAuthReturn(path)).toBe("/app/policy");
  });
});
