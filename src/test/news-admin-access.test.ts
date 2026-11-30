import { describe, expect, it } from "vitest";
import { canAccessDemoRoute } from "@/lib/demo-roles";

describe("Kelola Berita access", () => {
  it("allows the superadmin on news admin routes", () => {
    expect(canAccessDemoRoute("superadmin", "/admin/news")).toBe(true);
    expect(canAccessDemoRoute("superadmin", "/admin/news/N-001/edit")).toBe(true);
  });
  it("blocks admin and client roles from news admin routes", () => {
    expect(canAccessDemoRoute("admin", "/admin/news/new")).toBe(false);
    expect(canAccessDemoRoute("client", "/admin/news")).toBe(false);
  });
});
