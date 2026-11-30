import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { useOrganizationSummary } from "@/lib/organization-api";

export function OrganizationStatusSection() {
  const summary = useOrganizationSummary();
  if (summary.authState !== "authenticated") return null;
  if (summary.isPending)
    return (
      <section aria-label="Status organisasi" className="rounded-2xl border bg-card p-5">
        <p role="status" className="text-sm text-muted-foreground">
          Memuat status organisasi Anda…
        </p>
      </section>
    );
  if (summary.isError)
    return (
      <section aria-label="Status organisasi" className="rounded-2xl border bg-card p-5">
        <p role="alert" className="text-sm">
          Status organisasi belum dapat dimuat. Coba lagi untuk melihat keanggotaan dan pengajuan
          Anda.
        </p>
        <Button className="mt-3" variant="outline" size="sm" onClick={() => void summary.refetch()}>
          Coba lagi
        </Button>
      </section>
    );

  const active = summary.data.memberships.filter((membership) => membership.status === "active");
  if (active.length > 0)
    return (
      <section
        aria-labelledby="organization-status-heading"
        className="rounded-2xl border bg-card px-5 py-4"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <h2 id="organization-status-heading" className="text-sm font-semibold">
              Organisasi Anda
            </h2>
            <p className="mt-1 break-words text-sm text-muted-foreground">
              {active.map((membership) => membership.name).join(", ")}
            </p>
          </div>
          {active.some((membership) =>
            ["organization_admin", "owner", "admin"].includes(membership.membershipRole),
          ) && (
            <Button asChild size="sm" variant="outline" className="self-start sm:self-auto">
              <Link to="/app/organization">Kelola organisasi</Link>
            </Button>
          )}
        </div>
      </section>
    );

  return (
    <section
      aria-labelledby="organization-onboarding-heading"
      className="rounded-2xl border border-primary/25 bg-card p-5 sm:p-6"
    >
      <div className="max-w-2xl">
        <h2 id="organization-onboarding-heading" className="text-lg font-semibold">
          Mulai dengan Organisasi Anda
        </h2>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          Daftarkan organisasi baru atau bergabung dengan organisasi yang sudah terdaftar untuk
          mulai mengelola use case dan tata kelola AI.
        </p>
        {summary.data.pendingJoinRequests.length > 0 && (
          <div className="mt-4 rounded-md border bg-background px-4 py-3 text-sm" role="status">
            {summary.data.pendingJoinRequests.map((request) => (
              <p key={request.id} className="break-words">
                Pengajuan ke <span className="font-medium">{request.organizationName}</span>:
                menunggu persetujuan administrator organisasi.
              </p>
            ))}
          </div>
        )}
        <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
          <Button asChild className="w-full sm:w-auto">
            <Link to="/app/organization" search={{ mode: "create" }}>
              Buat Organisasi Baru
            </Link>
          </Button>
          <Button asChild variant="outline" className="w-full sm:w-auto">
            <Link to="/app/organization" search={{ mode: "search" }}>
              Cari dan Gabung Organisasi
            </Link>
          </Button>
        </div>
      </div>
    </section>
  );
}
