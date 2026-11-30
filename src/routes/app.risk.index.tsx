import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ProductSelector } from "@/components/grazu/product-selector";
import { RiskAssessmentTab } from "@/components/grazu/risk-assessment-tab";
import { RiskOverviewDashboard } from "@/components/grazu/risk-overview-dashboard";
import { Button } from "@/components/ui/button";
import { useGrazuSession } from "@/lib/grazu-api";
import { pageHead } from "@/lib/grazu-navigation";
import { listRegisteredUseCases, toUseCase } from "@/lib/use-cases-api";
import { registrationStatusLabels } from "@/lib/use-cases";

export const Route = createFileRoute("/app/risk/")({
  validateSearch: (search: Record<string, unknown>) => ({
    ...(typeof search["product"] === "string" ? { product: search["product"] } : {}),
    ...(typeof search["search"] === "string" ? { search: search["search"] } : {}),
    ...(typeof search["organizationId"] === "string"
      ? { organizationId: search["organizationId"] }
      : {}),
    ...(typeof search["sector"] === "string" ? { sector: search["sector"] } : {}),
    ...(typeof search["riskLevel"] === "string" ? { riskLevel: search["riskLevel"] } : {}),
    ...(typeof search["status"] === "string" ? { status: search["status"] } : {}),
    ...(search["sort"] === "asc" || search["sort"] === "desc"
      ? { sort: search["sort"] as "asc" | "desc" }
      : {}),
    ...(typeof search["page"] === "number" && Number.isInteger(search["page"]) && search["page"] > 0
      ? { page: search["page"] }
      : {}),
  }),
  head: () =>
    pageHead(
      "Penilaian Risiko AI",
      "Hasil penilaian risiko berdasarkan data registrasi dan dokumen pendukung.",
    ),
  component: RiskDashboard,
});

function RiskDashboard() {
  const filters = Route.useSearch();
  const { product } = filters;
  const navigate = useNavigate();
  const session = useGrazuSession();
  const cases = useQuery({
    queryKey: ["registered-use-cases", session.data?.user.id],
    queryFn: ({ signal }) => listRegisteredUseCases(signal),
    enabled: session.isSuccess && Boolean(product),
    retry: false,
  });
  const registered = (cases.data?.items ?? []).filter(
    (item) => item.registrationStatus !== "draft",
  );
  const selected = registered.find((item) => item.id === product);
  const overview = selected ? toUseCase(selected) : undefined;
  if (!product) {
    return (
      <>
        <header className="mb-6">
          <h1 className="text-2xl font-semibold">Dashboard Penilaian Risiko AI</h1>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">
            Pantau tingkat risiko, hasil analisis, dan rekomendasi mitigasi pada use case kecerdasan
            artifisial organisasi Anda.
          </p>
          <p className="mt-2 text-xs text-muted-foreground">
            Penilaian ini merupakan tinjauan awal atas data registrasi dan dokumen pendukung;
            hasilnya memerlukan pemeriksaan manusia.
          </p>
        </header>
        <RiskOverviewDashboard
          filters={filters}
          onChange={(update) =>
            void navigate({ to: "/app/risk", search: { ...filters, ...update } })
          }
        />
      </>
    );
  }
  return (
    <>
      <header className="mb-6">
        <Button asChild variant="link" className="mb-3 px-0">
          <Link to="/app/risk">← Kembali ke Dashboard Risiko</Link>
        </Button>
        <h1 className="text-2xl font-semibold">Penilaian Risiko AI</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
          Tinjau hasil penilaian awal dari data registrasi dan dokumen pendukung use case.
        </p>
      </header>
      {cases.isPending ? (
        <p role="status" className="mb-6 text-sm">
          Memuat use case terdaftar…
        </p>
      ) : cases.isError ? (
        <div role="alert" className="mb-6 rounded-md border bg-card p-5 text-sm">
          <p>Daftar use case belum dapat dimuat. Periksa koneksi atau akses Anda.</p>
          <button className="mt-2 text-primary underline" onClick={() => void cases.refetch()}>
            Coba lagi
          </button>
        </div>
      ) : (
        <ProductSelector
          items={registered.map(toUseCase)}
          value={product}
          onChange={(id) => void navigate({ to: "/app/risk", search: id ? { product: id } : {} })}
        />
      )}
      {cases.isSuccess && registered.length === 0 ? (
        <p role="status" className="rounded-md border bg-card p-5 text-sm">
          Belum ada use case terdaftar yang dapat Anda akses.
        </p>
      ) : !product ? (
        <section className="border-y border-dashed py-16 text-center">
          <h2 className="font-semibold">Belum ada produk dipilih</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Pilih produk AI terdaftar untuk melihat hasil penilaian.
          </p>
        </section>
      ) : cases.isSuccess && !selected ? (
        <p role="alert" className="rounded-md border bg-card p-5 text-sm">
          Use case tidak tersedia atau Anda tidak memiliki akses.
        </p>
      ) : selected && overview ? (
        <div className="mt-6 space-y-5">
          <section className="rounded-md border bg-card p-5">
            <h2 className="text-base font-semibold">Informasi produk</h2>
            <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-muted-foreground">Nama produk</dt>
                <dd className="mt-1 font-medium">{selected.title}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Organisasi</dt>
                <dd className="mt-1 font-medium">{selected.organizationName}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Sektor</dt>
                <dd className="mt-1">{overview.sector || "Belum diisi"}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Status registrasi</dt>
                <dd className="mt-1">{registrationStatusLabels[selected.registrationStatus]}</dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-muted-foreground">Deskripsi</dt>
                <dd className="mt-1 whitespace-pre-line leading-6">
                  {overview.description || "Belum diisi"}
                </dd>
              </div>
            </dl>
          </section>
          <RiskAssessmentTab record={selected} />
        </div>
      ) : null}
    </>
  );
}
