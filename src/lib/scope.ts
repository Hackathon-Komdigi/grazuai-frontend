import { accessibleProducts } from "./assistant";
import { useDemoRole } from "./demo-roles";
import { useOrganization } from "./organization";
import { isAuthoritativeOrganizationId, useUseCases } from "./use-cases";
import { useGrazuSession } from "./grazu-api";
import type { UseCase } from "./use-cases";
import type { DemoRole } from "./demo-roles";
import { useRepos, type Repository } from "./devsecops";
import { useRedTeam, type Endpoint, type Run } from "./red-teaming";
import { useCompliance, type Assessment } from "./compliance";

/** Frontend visibility only; production ownership must also be enforced server-side. */
export function scopeUseCases(products: UseCase[], role: DemoRole, organizationKey: string) {
  return role === "client"
    ? products.filter((p) => p.org === organizationKey)
    : accessibleProducts(products, role);
}

export function belongsToVisibleProduct(productId: string | undefined, products: UseCase[]) {
  return products.some((p) => p.id === productId);
}

/** Products visible to the current demo role; the client role only sees its own organization's products. */
export function useScopedUseCases() {
  const { role } = useDemoRole();
  const { org } = useOrganization();
  const products = useUseCases();
  const session = useGrazuSession();
  if (role === "client") {
    const active = new Set(
      session.isSuccess
        ? (session.data.organizations
            ?.filter((item) => item.status === "active")
            .map((item) => item.id) ?? [])
        : [],
    );
    return products.filter((product) =>
      isAuthoritativeOrganizationId(product.organizationId)
        ? active.has(product.organizationId!)
        : product.org === org.key,
    );
  }
  return scopeUseCases(products, role, org.key);
}

// ---- Ownership guard: detail routes may only resolve resources their role can see ----

export type OwnedResourceKind = "use-case" | "redteam-run" | "repository" | "compliance-assessment";

export interface OwnedResourceData {
  products: UseCase[];
  repos: Repository[];
  runs: Run[];
  endpoints: Endpoint[];
  assessments: Assessment[];
}

export type OwnedResource = UseCase | Run | Repository | Assessment;

/** Resolves a detail resource only when its product is visible to the current role; otherwise null. */
export function resolveOwnedResource(
  kind: OwnedResourceKind,
  id: string,
  data: OwnedResourceData,
): OwnedResource | null {
  const productVisible = (productId: string | undefined) =>
    belongsToVisibleProduct(productId, data.products);
  switch (kind) {
    case "use-case":
      return data.products.find((p) => p.id === id) ?? null;
    case "repository": {
      const repo = data.repos.find((r) => r.id === id);
      return repo && productVisible(repo.productId) ? repo : null;
    }
    case "redteam-run": {
      const run = data.runs.find((r) => r.id === id);
      const endpoint = run && data.endpoints.find((e) => e.id === run.endpointId);
      return run && productVisible(endpoint?.productId) ? run : null;
    }
    case "compliance-assessment": {
      const assessment = data.assessments.find((a) => a.id === id);
      return assessment && productVisible(assessment.productId) ? assessment : null;
    }
  }
}

type OwnedResourceFor<K extends OwnedResourceKind> = K extends "use-case"
  ? UseCase
  : K extends "redteam-run"
    ? Run
    : K extends "repository"
      ? Repository
      : Assessment;

/** Detail-route guard: non-owned or missing IDs resolve to null and render the not-found state. */
export function useOwnedResource<K extends OwnedResourceKind>(
  kind: K,
  id: string | undefined,
): OwnedResourceFor<K> | null {
  const products = useScopedUseCases();
  const repos = useRepos();
  const { runs, endpoints } = useRedTeam();
  const { assessments } = useCompliance();
  return resolveOwnedResource(kind, id ?? "", {
    products,
    repos,
    runs,
    endpoints,
    assessments,
  }) as OwnedResourceFor<K> | null;
}
