import { createFileRoute, Link } from "@tanstack/react-router";
import { RegistrationWizard } from "@/components/grazu/registration-wizard";
import { Button } from "@/components/ui/button";
import { useQuery } from "@tanstack/react-query";
import { getRegisteredUseCase, toUseCase } from "@/lib/use-cases-api";
import { useGrazuSession } from "@/lib/grazu-api";
import { pageHead } from "@/lib/grazu-navigation";
export const Route = createFileRoute("/app/use-cases/$id/edit")({
  head: ({ params }) =>
    pageHead(`Edit Use Case ${params.id}`, "Perbarui informasi use case AI organisasi Anda."),
  component: EditUseCase,
});
function EditUseCase() {
  const { id } = Route.useParams();
  const session = useGrazuSession();
  const query = useQuery({
    queryKey: ["registered-use-case", session.data?.user.id, id],
    queryFn: ({ signal }) => getRegisteredUseCase(id, signal),
    enabled: session.isSuccess,
    retry: false,
  });
  if (query.isPending)
    return (
      <p role="status" className="py-12 text-sm text-muted-foreground">
        Memuat use case…
      </p>
    );
  if (
    query.isError &&
    query.error &&
    !("status" in query.error && [403, 404].includes(Number(query.error.status)))
  )
    return (
      <p role="alert" className="py-12 text-sm text-destructive">
        Use case belum dapat dimuat.{" "}
        <button className="underline" onClick={() => void query.refetch()}>
          Coba lagi
        </button>
      </p>
    );
  const uc = query.data ? toUseCase(query.data) : null;
  if (!uc || !uc.canEdit)
    return (
      <section className="py-12">
        <h1 className="text-xl font-semibold">Use case tidak dapat diubah</h1>
        <p className="mt-3 text-sm text-muted-foreground">
          {uc?.registrationStatus === "under_review"
            ? "Data tidak dapat diubah selama proses review berlangsung."
            : "Anda tidak memiliki akses untuk mengubah use case ini."}
        </p>
        <Button asChild variant="outline" className="mt-5">
          <Link to="/app/use-cases">Kembali ke registri</Link>
        </Button>
      </section>
    );
  return <RegistrationWizard key={uc.id} existing={uc} record={query.data} />;
}
