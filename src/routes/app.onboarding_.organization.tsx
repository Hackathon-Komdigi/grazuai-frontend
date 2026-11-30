import { latestRequestFor, membershipLabel, useMemberships } from "@/lib/memberships";
import { useRef, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Building2, Clock, Users } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { OrganizationSelect } from "@/components/grazu/organization-select";
import {
  blankOrganization,
  OrgMasterFields,
  toOrganizationInput,
} from "@/components/grazu/org-master-form";
import { pageHead } from "@/lib/grazu-navigation";
import {
  regionNames,
  resolveOrganization,
  useOrganizations,
  validateOrganization,
  verificationLabel,
  type OrganizationInput,
  type OrgErrors,
} from "@/lib/admin-orgs";
import {
  canEditOnboardingRequest,
  effectiveOnboardingStatus,
  onboardingActions,
  useOnboarding,
  type OnboardingStatus,
} from "@/lib/onboarding";

export const Route = createFileRoute("/app/onboarding_/organization")({
  head: () =>
    pageHead(
      "Onboarding Organisasi",
      "Lengkapi informasi organisasi Anda untuk mulai menggunakan layanan GRAZU-AI.",
    ),
  component: () => <RealAccount />,
});

const statusLabel: Record<OnboardingStatus, string> = {
  not_started: "Belum dimulai",
  in_progress: "Sedang diisi",
  pending_review: "Menunggu peninjauan",
  needs_revision: "Perlu perbaikan",
  completed: "Selesai",
};

function OrganizationOnboardingPage() {
  const { user, onboarding } = useOnboarding();
  const organizations = useOrganizations();
  const memberships = useMemberships();

  if (!user || !onboarding)
    return (
      <section className="mx-auto max-w-2xl space-y-4 rounded-md border bg-card p-6">
        <h1 className="text-xl font-semibold">Onboarding Organisasi</h1>
        <p className="text-sm text-muted-foreground">
          Halaman ini diperuntukkan bagi pengguna yang baru mendaftar. Akun Anda tidak memerlukan
          onboarding organisasi.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button asChild>
            <Link to="/app">Kembali ke Dashboard</Link>
          </Button>
          <Button asChild variant="outline">
            <Link to="/signup">Daftar Akun Baru</Link>
          </Button>
        </div>
      </section>
    );

  const status = effectiveOnboardingStatus(onboarding, organizations, memberships);
  const organization = onboarding.organizationId
    ? resolveOrganization({ organizationId: onboarding.organizationId }, organizations)
    : undefined;

  const request = latestRequestFor(user.id, memberships);

  if (status === "completed")
    return (
      <section className="mx-auto max-w-2xl space-y-4 rounded-md border bg-card p-6">
        <h1 className="text-xl font-semibold">Onboarding Organisasi Selesai</h1>
        <p className="text-sm text-muted-foreground">
          {onboarding.method === "join"
            ? `Keanggotaan Anda di ${organization?.name} telah disetujui administrator.`
            : `Organisasi ${organization?.name} telah diverifikasi administrator.`}
        </p>
        <Button asChild>
          <Link to="/app">Buka Dashboard</Link>
        </Button>
      </section>
    );

  if (status === "pending_review" || status === "needs_revision")
    return (
      <section className="mx-auto max-w-2xl space-y-6">
        <div className="rounded-md border bg-card p-6">
          <Clock className="mb-4 size-8 text-primary" aria-hidden />
          <h1 className="text-2xl font-semibold">
            {status === "needs_revision"
              ? organization?.verificationStatus === "rejected" || request?.status === "rejected"
                ? "Pengajuan Ditolak"
                : "Pengajuan Organisasi Perlu Diperbaiki"
              : "Pengajuan Organisasi Sedang Ditinjau"}
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {status === "needs_revision"
              ? organization
                ? onboarding.method === "join"
                  ? "Permintaan keanggotaan Anda ditolak. Lihat alasan di bawah, lalu ajukan ke organisasi yang sesuai."
                  : organization.verificationStatus === "rejected"
                    ? "Pengajuan organisasi ditolak. Lihat alasan administrator, lalu perbarui pengajuan."
                    : "Administrator meminta perbaikan pada pengajuan Anda. Perbarui data lalu kirim ulang."
                : "Organisasi pada pengajuan Anda tidak lagi ditemukan. Perbarui pengajuan untuk melanjutkan."
              : request?.status === "approved" && onboarding.method === "join"
                ? "Keanggotaan Anda disetujui. Akses menunggu organisasi terverifikasi dan aktif."
                : "Permintaan Anda telah diterima dan sedang menunggu peninjauan administrator."}
          </p>
        </div>
        <section
          id="status-pengajuan"
          className="rounded-md border bg-card p-6"
          aria-labelledby="status-title"
        >
          <h2 id="status-title" className="mb-3 text-sm font-semibold">
            Status Pengajuan
          </h2>
          <dl className="divide-y text-sm">
            {(
              [
                [
                  "Status",
                  organization?.verificationStatus === "rejected" || request?.status === "rejected"
                    ? "Ditolak"
                    : statusLabel[status],
                ],
                [
                  "Jenis pengajuan",
                  onboarding.method === "create"
                    ? "Pendaftaran organisasi baru"
                    : "Permintaan keanggotaan",
                ],
                ["Organisasi", organization?.name ?? "Organisasi tidak ditemukan"],
                ...(organization && onboarding.method === "create"
                  ? [["Verifikasi organisasi", verificationLabel[organization.verificationStatus]]]
                  : []),
                ...(organization && onboarding.method === "join"
                  ? (() => {
                      const req = latestRequestFor(user.id, memberships);
                      const rows: [string, string][] = [
                        [
                          "Keanggotaan",
                          req ? membershipLabel[req.status] : "Menunggu persetujuan administrator",
                        ],
                      ];
                      if (req?.reason) rows.push(["Alasan peninjau", req.reason]);
                      return rows;
                    })()
                  : []),
                ["Pengaju", `${user.name} (${user.email})`],
                [
                  "Diajukan pada",
                  onboarding.submittedAt
                    ? new Date(onboarding.submittedAt).toLocaleString("id-ID")
                    : "-",
                ],
              ] as [string, string][]
            ).map(([k, v]) => (
              <div key={k} className="grid gap-1 py-2 sm:grid-cols-3">
                <dt className="text-muted-foreground">{k}</dt>
                <dd className="sm:col-span-2">{v}</dd>
              </div>
            ))}
          </dl>
          {organization && organization.notes.length > 0 && onboarding.method === "create" && (
            <div className="mt-4 rounded-md bg-muted p-3 text-xs">
              <p className="font-medium">Catatan administrator</p>
              <ul className="mt-1 list-disc pl-4">
                {organization.notes.map((n) => (
                  <li key={n}>{n}</li>
                ))}
              </ul>
            </div>
          )}
        </section>
        <div className="flex flex-wrap gap-2">
          {canEditOnboardingRequest(onboarding) && (
            <Button variant="outline" onClick={() => onboardingActions.edit()}>
              Edit Pengajuan
            </Button>
          )}
          <Button asChild>
            <Link to="/app">Kembali ke Dashboard</Link>
          </Button>
        </div>
      </section>
    );

  const ownOrganization =
    onboarding.createdByUserId === user.id && onboarding.createdOrganizationId
      ? resolveOrganization({ organizationId: onboarding.createdOrganizationId }, organizations)
      : undefined;
  if (onboarding.method === "create")
    return (
      <CreateOrganization
        initial={ownOrganization ? toOrganizationInput(ownOrganization) : blankOrganization}
        selfId={ownOrganization?.id}
      />
    );
  if (onboarding.method === "join")
    return (
      <JoinOrganization
        initial={
          onboarding.organizationId && onboarding.organizationId !== ownOrganization?.id
            ? onboarding.organizationId
            : null
        }
      />
    );

  return (
    <section className="mx-auto max-w-3xl">
      <h1 className="text-2xl font-semibold">Selamat Datang di GRAZU-AI</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Lengkapi informasi organisasi Anda untuk mulai menggunakan layanan GRAZU-AI.
      </p>
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        {(
          [
            [
              "create",
              Building2,
              "Daftarkan Organisasi Baru",
              "Organisasi Anda belum terdaftar di GRAZU-AI.",
            ],
            [
              "join",
              Users,
              "Bergabung dengan Organisasi",
              "Ajukan keanggotaan pada organisasi yang sudah terdaftar.",
            ],
          ] as const
        ).map(([method, Icon, title, desc]) => (
          <button
            key={method}
            type="button"
            onClick={() => onboardingActions.choose(method)}
            className="rounded-md border bg-card p-6 text-left transition-colors hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Icon className="mb-4 size-7 text-primary" aria-hidden />
            <span className="block font-semibold">{title}</span>
            <span className="mt-1 block text-sm text-muted-foreground">{desc}</span>
          </button>
        ))}
      </div>
    </section>
  );
}

function FormFrame({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mx-auto max-w-3xl">
      <Button variant="link" className="mb-2 h-auto p-0" onClick={() => onboardingActions.back()}>
        ← Ubah pilihan
      </Button>
      <h1 className="text-2xl font-semibold">{title}</h1>
      <p className="mb-6 mt-2 text-sm text-muted-foreground">
        Data hanya tersimpan di peramban ini (demo). Pengajuan akan ditinjau administrator.
      </p>
      <div className="rounded-md border bg-card p-5 md:p-6">{children}</div>
    </section>
  );
}

function CreateOrganization({
  initial,
  selfId,
}: {
  initial: OrganizationInput;
  selfId: string | undefined;
}) {
  const organizations = useOrganizations();
  const [v, setV] = useState<OrganizationInput>(initial);
  const [errors, setErrors] = useState<OrgErrors>({});
  const busy = useRef(false);
  const [submitting, setSubmitting] = useState(false);
  const submit = () => {
    if (busy.current) return;
    const e = validateOrganization(v, organizations, selfId);
    setErrors(e);
    if (Object.keys(e).length) {
      toast.error("Periksa kembali isian yang ditandai.");
      return;
    }
    busy.current = true;
    setSubmitting(true);
    try {
      onboardingActions.submitCreate({ ...v, verificationStatus: "pending", isActive: true });
      toast.success("Pengajuan organisasi dikirim.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Pengajuan tidak dapat dikirim.");
      busy.current = false;
      setSubmitting(false);
    }
  };
  return (
    <FormFrame title="Daftarkan Organisasi Baru">
      <form
        noValidate
        className="space-y-6"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <OrgMasterFields value={v} onChange={setV} errors={errors} showAdmin={false} />
        <div className="flex justify-end">
          <Button type="submit" disabled={submitting}>
            {submitting ? "Mengirim..." : "Kirim Pengajuan"}
          </Button>
        </div>
      </form>
    </FormFrame>
  );
}

function JoinOrganization({ initial }: { initial: string | null }) {
  const organizations = useOrganizations();
  const [orgId, setOrgId] = useState<string | null>(initial);
  const [error, setError] = useState<string>();
  const busy = useRef(false);
  const [submitting, setSubmitting] = useState(false);
  const selected = organizations.find((o) => o.id === orgId);
  const submit = () => {
    if (busy.current) return;
    if (!orgId) {
      setError("Pilih organisasi terlebih dahulu.");
      return;
    }
    busy.current = true;
    setSubmitting(true);
    try {
      onboardingActions.submitJoin(orgId);
      toast.success("Permintaan keanggotaan dikirim.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Permintaan tidak dapat dikirim.");
      busy.current = false;
      setSubmitting(false);
    }
  };
  const region = selected ? regionNames(selected) : null;
  return (
    <FormFrame title="Bergabung dengan Organisasi">
      <form
        noValidate
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <div className="space-y-1.5">
          <Label htmlFor="join-org" className="text-xs">
            Organisasi <span className="text-destructive">*</span>
          </Label>
          <OrganizationSelect
            id="join-org"
            value={orgId}
            error={error}
            onChange={(id) => {
              setOrgId(id);
              setError(undefined);
            }}
          />
          {error && (
            <p id="join-org-error" role="alert" className="text-[11px] text-destructive">
              {error}
            </p>
          )}
        </div>
        {selected && (
          <p className="text-xs text-muted-foreground">
            {selected.type} · {selected.sector} · {region?.city || region?.province}
          </p>
        )}
        <p className="text-xs text-muted-foreground">
          Memilih organisasi tidak langsung menjadikan Anda anggota. Permintaan akan ditinjau
          administrator.
        </p>
        <div className="flex justify-end">
          <Button type="submit" disabled={submitting}>
            {submitting ? "Mengirim..." : "Ajukan Keanggotaan"}
          </Button>
        </div>
      </form>
    </FormFrame>
  );
}
import { RealAccount } from "@/components/grazu/real-account";
