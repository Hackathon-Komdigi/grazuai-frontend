import { createFileRoute, Link } from "@tanstack/react-router";
import { pageHead } from "@/lib/grazu-navigation";
import { PolicyDocumentForm } from "@/components/grazu/policy-document-form";
import { canManagePolicy, useGrazuSession } from "@/lib/grazu-api";
import { useMetadataDetail } from "@/lib/policy-metadata-api";
import { Button } from "@/components/ui/button";
import { RequireGrazuPermission } from "@/components/grazu/require-grazu-permission";
import { FormSkeleton } from "@/components/grazu/loading";

export const Route = createFileRoute("/app/policy/$id_/edit")({
  head: () => pageHead("Edit Dokumen Regulasi", "Perbarui metadata dan versi dokumen regulasi."),
  component: () => (
    <RequireGrazuPermission permission="policy.manage">
      <EditRegulationPage />
    </RequireGrazuPermission>
  ),
});

function EditRegulationPage() {
  const { id } = Route.useParams();
  const session = useGrazuSession();
  const manager = session.isSuccess && canManagePolicy(session.data);
  const query = useMetadataDetail(id, manager ? session.data : undefined, manager);
  if (session.isPending || (manager && query.isPending)) return <FormSkeleton />;
  if (!manager || !query.data)
    return (
      <div role="alert" className="rounded-md border bg-card p-6 text-sm">
        <p className="font-medium">Dokumen tidak tersedia</p>
        <p className="mt-1 text-muted-foreground">
          {!manager
            ? "Penyuntingan memerlukan sesi dengan izin policy.manage."
            : query.error instanceof Error
              ? query.error.message
              : "Dokumen tidak ditemukan."}
        </p>
        {query.isError && (
          <Button variant="outline" className="mt-4 mr-2 h-11" onClick={() => void query.refetch()}>
            Coba lagi
          </Button>
        )}
        <Button asChild variant="outline" className="mt-4 h-11">
          <Link to="/app/policy">Kembali ke daftar</Link>
        </Button>
      </div>
    );
  return <PolicyDocumentForm key={query.data.id} document={query.data} />;
}
