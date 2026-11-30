import { describe, expect, it } from "vitest";
import { resolveOwnedResource, type OwnedResourceData } from "@/lib/scope";

// Fixture subset of the fields resolveOwnedResource reads, cast to the store types.
const ownedProducts = [{ id: "UC-001", org: "org-a" }] as OwnedResourceData["products"];
const allProducts = [
  { id: "UC-001", org: "org-a" },
  { id: "UC-002", org: "org-b" },
] as OwnedResourceData["products"];

function data(products: OwnedResourceData["products"]): OwnedResourceData {
  return {
    products,
    repos: [
      { id: "repo-001", productId: "UC-001" },
      { id: "repo-002", productId: "UC-002" },
    ] as OwnedResourceData["repos"],
    runs: [
      { id: "run-001", endpointId: "EP-001" },
      { id: "run-002", endpointId: "EP-002" },
    ] as OwnedResourceData["runs"],
    endpoints: [
      { id: "EP-001", productId: "UC-001" },
      { id: "EP-002", productId: "UC-002" },
    ] as OwnedResourceData["endpoints"],
    assessments: [
      { id: "CMP-001", productId: "UC-001" },
      { id: "CMP-002", productId: "UC-002" },
    ] as OwnedResourceData["assessments"],
  };
}

describe("resolveOwnedResource ownership guard", () => {
  it("resolves a use case only from the scoped product list", () => {
    expect(resolveOwnedResource("use-case", "UC-001", data(ownedProducts))?.id).toBe("UC-001");
    expect(resolveOwnedResource("use-case", "UC-002", data(ownedProducts))).toBeNull();
    expect(resolveOwnedResource("use-case", "missing", data(allProducts))).toBeNull();
  });
  it("resolves a repository only when its product is visible", () => {
    expect(resolveOwnedResource("repository", "repo-001", data(ownedProducts))?.id).toBe(
      "repo-001",
    );
    expect(resolveOwnedResource("repository", "repo-002", data(ownedProducts))).toBeNull();
    expect(resolveOwnedResource("repository", "repo-002", data(allProducts))?.id).toBe("repo-002");
  });
  it("resolves a red-team run through its endpoint's product", () => {
    expect(resolveOwnedResource("redteam-run", "run-001", data(ownedProducts))?.id).toBe("run-001");
    expect(resolveOwnedResource("redteam-run", "run-002", data(ownedProducts))).toBeNull();
    expect(resolveOwnedResource("redteam-run", "run-002", data(allProducts))?.id).toBe("run-002");
  });
  it("resolves a compliance assessment only when its product is visible", () => {
    expect(resolveOwnedResource("compliance-assessment", "CMP-001", data(ownedProducts))?.id).toBe(
      "CMP-001",
    );
    expect(
      resolveOwnedResource("compliance-assessment", "CMP-002", data(ownedProducts)),
    ).toBeNull();
    expect(resolveOwnedResource("compliance-assessment", "CMP-002", data(allProducts))?.id).toBe(
      "CMP-002",
    );
  });
});
