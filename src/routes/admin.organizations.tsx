import { createFileRoute } from "@tanstack/react-router";
import { RealOrganizations } from "@/components/grazu/real-organizations";
import { pageHead } from "@/lib/grazu-navigation";

export const Route = createFileRoute("/admin/organizations")({
  head: () =>
    pageHead(
      "Organisasi",
      "Kelola data induk, verifikasi, dan status organisasi di platform GRAZU-AI.",
    ),
  component: RealOrganizations,
});
