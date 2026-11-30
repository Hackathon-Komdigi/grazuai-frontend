import { createFileRoute } from "@tanstack/react-router";
import { pageHead } from "@/lib/grazu-navigation";
import { PolicyDocumentForm } from "@/components/grazu/policy-document-form";
import { RequireGrazuPermission } from "@/components/grazu/require-grazu-permission";

export const Route = createFileRoute("/app/policy/new")({
  head: () =>
    pageHead(
      "Tambah Dokumen Regulasi",
      "Simpan metadata draft regulasi dan pedoman tata kelola AI di GRAZU-AI.",
    ),
  component: () => (
    <RequireGrazuPermission permission="policy.manage">
      <PolicyDocumentForm />
    </RequireGrazuPermission>
  ),
});
