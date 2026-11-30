import { createFileRoute } from "@tanstack/react-router";
import { OrganizationWorkspace } from "@/components/grazu/organization-workspace";
import { pageHead } from "@/lib/grazu-navigation";

type OrganizationMode = "overview" | "create" | "search" | "requests" | "invitations" | "manage";
const modes = new Set<OrganizationMode>([
  "overview",
  "create",
  "search",
  "requests",
  "invitations",
  "manage",
]);

export const Route = createFileRoute("/app/organization")({
  validateSearch: (
    search: Record<string, unknown>,
  ): { mode?: OrganizationMode; organizationId?: string } => {
    const mode = search["mode"];
    const organizationId = search["organizationId"];
    return {
      ...(typeof mode === "string" && modes.has(mode as OrganizationMode)
        ? { mode: mode as OrganizationMode }
        : {}),
      ...(typeof organizationId === "string" && organizationId.length <= 80
        ? { organizationId }
        : {}),
    };
  },
  head: () => pageHead("Organisasi Saya", "Keanggotaan dan pengelolaan organisasi Anda."),
  component: OrganizationPage,
});

function OrganizationPage() {
  const { mode, organizationId } = Route.useSearch();
  return (
    <OrganizationWorkspace
      mode={mode ?? "overview"}
      {...(organizationId ? { organizationId } : {})}
    />
  );
}
