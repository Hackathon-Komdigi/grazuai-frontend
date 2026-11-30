import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { EthicsAssessmentTab } from "@/components/grazu/ethics-assessment-tab";
import { Button } from "@/components/ui/button";
import { useGrazuSession } from "@/lib/grazu-api";
import { pageHead } from "@/lib/grazu-navigation";
import { getRegisteredUseCase } from "@/lib/use-cases-api";
import { registrationStatusLabels } from "@/lib/use-cases";

export const Route = createFileRoute("/app/ethics/$id")({
  validateSearch: (search: Record<string, unknown>): { run?: string } =>
    typeof search["run"] === "string" ? { run: search["run"] } : {},
  head: () => pageHead("Detail Penilaian Etika AI", "Temuan dan riwayat penilaian etika use case."),
  component: EthicsDetailPage,
});

function EthicsDetailPage() {
  const { id } = Route.useParams();
  const { run } = Route.useSearch();
  const session = useGrazuSession();
  const record = useQuery({
    queryKey: ["registered-use-case", session.data?.user.id, id],
    queryFn: ({ signal }) => getRegisteredUseCase(id, signal),
    enabled: session.isSuccess,
    retry: false,
  });
  if (record.isPending) {
    return (
      <p role="status" className="py-12 text-sm text-muted-foreground">
        Memuat use case…
      </p>
    );
  }
  if (record.isError) {
    return (
      <div role="alert" className="rounded-md border bg-card p-5 text-sm">
        <p>Use case tidak tersedia atau Anda tidak memiliki akses.</p>
        <Button className="mt-3" variant="outline" onClick={() => void record.refetch()}>
          Coba lagi
        </Button>
      </div>
    );
  }
  return (
    <>
      <Link
        to="/app/ethics"
        search={{ product: id }}
        className="inline-flex min-h-11 items-center text-sm text-primary hover:underline focus-visible:ring-2 focus-visible:ring-primary"
      >
        ← Penilaian Etika AI
      </Link>
      <header className="mb-6 mt-2">
        <h1 className="text-2xl font-semibold">{record.data.title}</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {record.data.organizationName} · Detail Penilaian Etika AI
        </p>
      </header>
      <section className="mb-5 rounded-md border bg-card p-5">
        <h2 className="text-base font-semibold">Informasi produk</h2>
        <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-muted-foreground">Organisasi</dt>
            <dd className="mt-1 font-medium">{record.data.organizationName}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Sektor</dt>
            <dd className="mt-1 font-medium">{record.data.data?.sector || "Belum diisi"}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Status registrasi</dt>
            <dd className="mt-1 font-medium">
              {registrationStatusLabels[record.data.registrationStatus] ??
                record.data.registrationStatus}
            </dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="text-muted-foreground">Deskripsi</dt>
            <dd className="mt-1 whitespace-pre-line">
              {record.data.data?.description || "Belum diisi"}
            </dd>
          </div>
        </dl>
      </section>
      <EthicsAssessmentTab record={record.data} {...(run ? { requestedRun: run } : {})} />
    </>
  );
}
