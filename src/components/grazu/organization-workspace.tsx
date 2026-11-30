import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { ArrowRight, Building2, ClipboardList, Clock3, UsersRound } from "lucide-react";
import { GrazuApiError } from "@/lib/grazu-api";
import { useGrazuSession } from "@/lib/grazu-api";
import { OrganizationMemberManager } from "./organization-member-manager";
import { OrganizationOnboardingPanel } from "./organization-onboarding-panel";
import {
  AdminOrganizationInvitations,
  OwnOrganizationInvitations,
} from "./organization-invitations";
import {
  myJoinRequests,
  organizationJoinRequests,
  organizationMembers,
  organizationProfile,
  reviewOrganizationJoinRequest,
  useOrganizationSummary,
  type OrganizationMembership,
  type OrganizationSummary,
} from "@/lib/organization-api";

type Mode = "overview" | "create" | "search" | "requests" | "invitations" | "manage";
const adminRoles = new Set(["organization_admin", "owner", "admin"]);
const verificationLabel: Record<string, string> = {
  pending: "Menunggu verifikasi",
  verified: "Terverifikasi",
  needs_revision: "Perlu perbaikan",
  rejected: "Verifikasi ditolak",
};
const requestLabel: Record<string, string> = {
  pending: "Menunggu persetujuan",
  approved: "Disetujui",
  rejected: "Ditolak",
  cancelled: "Dibatalkan",
};
function statusText(value: string | null | undefined) {
  return value ? (verificationLabel[value] ?? value) : "Status verifikasi belum tercatat";
}
function OrganizationProfileView({ membership }: { membership: OrganizationMembership }) {
  const profile = useQuery({
    queryKey: ["organization-profile", membership.organizationId],
    queryFn: ({ signal }) => organizationProfile(membership.organizationId, signal),
    retry: false,
  });
  if (profile.isPending)
    return (
      <p role="status" className="text-sm text-muted-foreground">
        Memuat profil organisasi…
      </p>
    );
  if (profile.isError)
    return (
      <div role="alert" className="text-sm">
        Profil belum dapat dimuat.{" "}
        <Button variant="link" size="sm" onClick={() => void profile.refetch()}>
          Coba lagi
        </Button>
      </div>
    );
  const org = profile.data;
  const fields = [
    ["Jenis organisasi", org.type],
    ["Sektor", org.sector],
    ["Provinsi", org.province],
    ["Kabupaten/Kota", org.city],
    ["Kecamatan", org.district],
    ["Kelurahan/Desa", org.village],
    ["Alamat", org.address],
    ["Email kontak", org.contactEmail],
    ["Telepon kontak", org.contactPhone],
  ];
  return (
    <div className="mt-5 overflow-hidden rounded-xl border">
      <div className="flex items-start gap-3 border-b bg-muted/30 p-4 sm:p-5">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <Building2 className="size-5" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h3 className="break-words font-semibold">{org.name}</h3>
          <div className="mt-2 flex flex-wrap gap-2 text-xs text-muted-foreground">
            <span className="rounded-md border bg-card px-2 py-1">
              {membership.membershipRole === "organization_member"
                ? "Anggota"
                : adminRoles.has(membership.membershipRole)
                  ? "Administrator"
                  : membership.membershipRole}{" "}
              · {membership.status === "active" ? "Aktif" : membership.status}
            </span>
            <span className="rounded-md border bg-card px-2 py-1">
              {statusText(org.verificationStatus)}
            </span>
          </div>
        </div>
      </div>
      <dl className="grid gap-x-5 gap-y-4 p-4 text-sm sm:grid-cols-2 sm:p-5">
        {fields.map(([label, value]) => (
          <div key={label}>
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="mt-1 break-words">{value || "Belum diisi"}</dd>
          </div>
        ))}
        <div className="border-t pt-4 sm:col-span-2">
          <dt className="text-xs text-muted-foreground">Sisa Kredit AI</dt>
          <dd className="mt-1 font-semibold">{membership.aiCredit}</dd>
        </div>
      </dl>
    </div>
  );
}
function OwnRequests() {
  const requests = useQuery({
    queryKey: ["organization-my-requests"],
    queryFn: ({ signal }) => myJoinRequests(signal),
    retry: false,
  });
  if (requests.isPending)
    return (
      <p role="status" className="text-sm text-muted-foreground">
        Memuat permintaan bergabung…
      </p>
    );
  if (requests.isError)
    return (
      <div role="alert" className="text-sm">
        Permintaan belum dapat dimuat.{" "}
        <Button variant="link" size="sm" onClick={() => void requests.refetch()}>
          Coba lagi
        </Button>
      </div>
    );
  if (requests.data.items.length === 0)
    return (
      <div className="rounded-xl border border-dashed bg-muted/20 px-5 py-7 text-center">
        <ClipboardList className="mx-auto size-6 text-muted-foreground" aria-hidden="true" />
        <p className="mt-3 text-sm font-medium">Belum ada permintaan bergabung</p>
        <p className="mt-1 text-xs text-muted-foreground">
          Setelah Anda mengajukan keanggotaan, statusnya akan tampil di sini.
        </p>
      </div>
    );
  return (
    <ul className="grid gap-3">
      {requests.data.items.map((request) => (
        <li key={request.id} className="rounded-xl border bg-card p-4 text-sm sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-medium">{request.organizationName}</span>
            <span className="text-muted-foreground">
              {requestLabel[request.status] ?? request.status}
            </span>
          </div>
          {request.message && (
            <p className="mt-2 break-words text-muted-foreground">{request.message}</p>
          )}
          <p className="mt-2 text-xs text-muted-foreground">
            Diajukan {new Date(request.createdAt).toLocaleDateString("id-ID")}
          </p>
        </li>
      ))}
    </ul>
  );
}
function AdminJoinRequests({ organizationId }: { organizationId: string }) {
  const client = useQueryClient();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const requests = useQuery({
    queryKey: ["organization-admin-requests", organizationId],
    queryFn: ({ signal }) => organizationJoinRequests(organizationId, signal),
    retry: false,
  });
  async function review(requestId: string, action: "approve" | "reject") {
    if (busy) return;
    setBusy(requestId);
    setError("");
    setMessage("");
    try {
      await reviewOrganizationJoinRequest(organizationId, requestId, action);
      await Promise.all([
        client.invalidateQueries({ queryKey: ["organization-members", organizationId] }),
        client.invalidateQueries({ queryKey: ["organization-admin-requests", organizationId] }),
        client.invalidateQueries({ queryKey: ["organization-summary"] }),
      ]);
      setMessage(action === "approve" ? "Permintaan disetujui." : "Permintaan ditolak.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Permintaan belum dapat diproses.");
    } finally {
      setBusy(null);
    }
  }
  const pending = requests.data?.items.filter((item) => item.status === "pending") ?? [];
  return (
    <section aria-labelledby="admin-request-heading" className="space-y-4">
      <div>
        <h2 id="admin-request-heading" className="font-semibold">
          Permintaan Keanggotaan
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Tinjau pengajuan sebelum anggota mendapat akses ke organisasi ini.
        </p>
      </div>
      {requests.isPending ? (
        <p role="status" className="text-sm text-muted-foreground">
          Memuat permintaan…
        </p>
      ) : requests.isError ? (
        <div role="alert" className="text-sm">
          Permintaan belum dapat dimuat.{" "}
          <Button variant="link" size="sm" onClick={() => void requests.refetch()}>
            Coba lagi
          </Button>
        </div>
      ) : pending.length === 0 ? (
        <div className="rounded-xl border border-dashed bg-muted/20 px-5 py-6 text-sm text-muted-foreground">
          Tidak ada permintaan yang menunggu. Pengajuan baru akan tampil di sini.
        </div>
      ) : (
        <ul className="grid gap-3">
          {pending.map((request) => (
            <li
              key={request.id}
              className="flex flex-col gap-4 rounded-xl border bg-card p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0 text-sm">
                <p className="font-semibold">{request.requesterName}</p>
                {request.message && (
                  <p className="mt-1 break-words text-muted-foreground">{request.message}</p>
                )}
                <p className="mt-2 text-xs text-muted-foreground">Menunggu peninjauan</p>
              </div>
              <div className="flex shrink-0 gap-2">
                <Button
                  type="button"
                  size="sm"
                  disabled={busy !== null}
                  onClick={() => void review(request.id, "approve")}
                >
                  Setujui
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={busy !== null}
                  onClick={() => void review(request.id, "reject")}
                >
                  Tolak
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      {message && (
        <p role="status" className="text-sm text-primary">
          {message}
        </p>
      )}
    </section>
  );
}
function AdminWorkspace({ membership }: { membership: OrganizationMembership }) {
  const client = useQueryClient();
  const id = membership.organizationId;
  const members = useQuery({
    queryKey: ["organization-members", id],
    queryFn: ({ signal }) => organizationMembers(id, signal),
    retry: false,
  });
  const requests = useQuery({
    queryKey: ["organization-admin-requests", id],
    queryFn: ({ signal }) => organizationJoinRequests(id, signal),
    retry: false,
  });
  const pending = requests.data?.items.filter((item) => item.status === "pending") ?? [];
  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-md border p-4">
          <p className="text-xs text-muted-foreground">Administrator aktif</p>
          <p className="mt-2 text-2xl font-semibold">
            {members.isSuccess
              ? members.data.items.filter(
                  (item) => item.status === "active" && adminRoles.has(item.membershipRole),
                ).length
              : "—"}
          </p>
        </div>
        <div className="rounded-md border p-4">
          <p className="text-xs text-muted-foreground">Anggota aktif</p>
          <p className="mt-2 text-2xl font-semibold">
            {members.isSuccess
              ? members.data.items.filter((item) => item.status === "active").length
              : "—"}
          </p>
        </div>
        <div className="rounded-md border p-4">
          <p className="text-xs text-muted-foreground">Permintaan menunggu</p>
          <p className="mt-2 text-2xl font-semibold">{requests.isSuccess ? pending.length : "—"}</p>
        </div>
      </div>
      <section aria-labelledby="member-list-heading">
        <h2 id="member-list-heading" className="mb-3 font-semibold">
          Anggota {membership.name}
        </h2>
        {members.isPending ? (
          <p role="status" className="text-sm text-muted-foreground">
            Memuat anggota…
          </p>
        ) : members.isError ? (
          <div role="alert" className="text-sm">
            Anggota belum dapat dimuat.{" "}
            <Button variant="link" size="sm" onClick={() => void members.refetch()}>
              Coba lagi
            </Button>
          </div>
        ) : (
          <OrganizationMemberManager
            organizationId={id}
            members={members.data.items}
            platform={false}
            onChanged={async () => {
              await Promise.all([
                client.invalidateQueries({ queryKey: ["organization-members", id] }),
                client.invalidateQueries({ queryKey: ["organization-admin-requests", id] }),
              ]);
            }}
          />
        )}
      </section>
      <AdminJoinRequests organizationId={id} />
      <AdminOrganizationInvitations organizationId={id} />
    </div>
  );
}
function NewOrganizationStart({ data }: { data: OrganizationSummary }) {
  const session = useGrazuSession();
  return (
    <div className="space-y-5 sm:space-y-6">
      <header className="rounded-xl border bg-card px-5 py-6 sm:px-8 sm:py-8">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">
          Organisasi Saya
        </p>
        <h1 className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">
          Mulai dengan organisasi Anda
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground sm:text-base">
          Daftarkan organisasi yang Anda kelola atau ajukan keanggotaan pada organisasi yang sudah
          terdaftar. Pilih langkah yang sesuai untuk mulai bekerja bersama tim.
        </p>
        <div className="mt-6 flex flex-wrap items-center gap-2 text-xs">
          <span className="rounded-md border bg-muted/40 px-3 py-1.5 font-medium">
            Belum ada keanggotaan aktif
          </span>
          {data.pendingJoinRequests.length > 0 && (
            <span className="rounded-md border bg-background px-3 py-1.5">
              {data.pendingJoinRequests.length} permintaan menunggu
            </span>
          )}
          {data.pendingInvitations.length > 0 && (
            <span className="rounded-md border bg-background px-3 py-1.5">
              {data.pendingInvitations.length} undangan tersedia
            </span>
          )}
        </div>
      </header>
      <div className="grid items-stretch gap-4 md:grid-cols-2">
        <article className="group flex min-h-64 flex-col rounded-xl border bg-card p-5 transition-[border-color,box-shadow] hover:border-primary/50 hover:shadow-sm focus-within:ring-2 focus-within:ring-ring sm:p-7">
          <span className="flex size-12 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Building2 className="size-6" aria-hidden="true" />
          </span>
          <h2 className="mt-5 text-lg font-semibold sm:text-xl">Buat Organisasi Baru</h2>
          <p className="mt-2 max-w-md flex-1 text-sm leading-6 text-muted-foreground">
            Daftarkan profil organisasi Anda. Setelah dibuat, Anda menjadi administrator awal dan
            dapat mengelola keanggotaan.
          </p>
          <Button asChild className="mt-6 w-full justify-between sm:w-auto">
            <Link to="/app/organization" search={{ mode: "create" }}>
              Mulai Buat Organisasi <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </Button>
        </article>
        <article className="group flex min-h-64 flex-col rounded-xl border bg-card p-5 transition-[border-color,box-shadow] hover:border-primary/50 hover:shadow-sm focus-within:ring-2 focus-within:ring-ring sm:p-7">
          <span className="flex size-12 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <UsersRound className="size-6" aria-hidden="true" />
          </span>
          <h2 className="mt-5 text-lg font-semibold sm:text-xl">Gabung ke Organisasi</h2>
          <p className="mt-2 max-w-md flex-1 text-sm leading-6 text-muted-foreground">
            Temukan organisasi yang sudah terdaftar, lalu kirim permintaan keanggotaan untuk
            ditinjau administratornya.
          </p>
          <Button asChild className="mt-6 w-full justify-between sm:w-auto">
            <Link to="/app/organization" search={{ mode: "search" }}>
              Cari Organisasi <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </Button>
        </article>
      </div>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,0.75fr)]">
        <section
          className="rounded-xl border bg-card p-5 sm:p-6"
          aria-labelledby="organization-start-status"
        >
          <div className="flex items-start gap-3">
            <Clock3 className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
            <div className="min-w-0">
              <h2 id="organization-start-status" className="font-semibold">
                Status Anda saat ini
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {session.isSuccess
                  ? (session.data.user.displayName ?? session.data.user.email ?? "Akun aktif")
                  : "Akun aktif"}{" "}
                belum memiliki keanggotaan organisasi aktif.
              </p>
            </div>
          </div>
          {data.pendingJoinRequests.length > 0 ? (
            <ul className="mt-4 space-y-2 border-t pt-4 text-sm">
              {data.pendingJoinRequests.map((request) => (
                <li key={request.id} className="flex flex-wrap justify-between gap-2">
                  <span className="break-words font-medium">{request.organizationName}</span>
                  <span className="text-muted-foreground">Menunggu persetujuan</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 border-t pt-4 text-sm text-muted-foreground">
              Belum ada permintaan yang menunggu persetujuan.
            </p>
          )}
          <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm">
            <Link
              to="/app/organization"
              search={{ mode: "requests" }}
              className="font-medium text-primary underline-offset-4 hover:underline"
            >
              Lihat status permintaan
            </Link>
            {data.pendingInvitations.length > 0 && (
              <Link
                to="/app/organization"
                search={{ mode: "invitations" }}
                className="font-medium text-primary underline-offset-4 hover:underline"
              >
                Lihat undangan
              </Link>
            )}
          </div>
        </section>
        <aside
          className="rounded-xl border bg-muted/30 p-5 sm:p-6"
          aria-labelledby="organization-next-step"
        >
          <h2 id="organization-next-step" className="font-semibold">
            Apa yang terjadi berikutnya?
          </h2>
          <ol className="mt-4 space-y-3 text-sm leading-5 text-muted-foreground">
            <li>
              <span className="font-semibold text-foreground">01.</span> Pilih membuat organisasi
              atau mengajukan keanggotaan.
            </li>
            <li>
              <span className="font-semibold text-foreground">02.</span> Lengkapi profil atau kirim
              permintaan ke administrator.
            </li>
            <li>
              <span className="font-semibold text-foreground">03.</span> Pantau status dan lanjutkan
              saat keanggotaan aktif.
            </li>
          </ol>
        </aside>
      </div>
    </div>
  );
}
export function OrganizationWorkspace({
  mode,
  organizationId,
}: {
  mode: Mode;
  organizationId?: string;
}) {
  const summary = useOrganizationSummary();
  const [selectedOrg, setSelectedOrg] = useState(organizationId ?? "");
  const [selectedAdmin, setSelectedAdmin] = useState("");
  useEffect(() => setSelectedOrg(organizationId ?? ""), [organizationId]);
  if (summary.authState === "error")
    return (
      <div role="alert" className="rounded-md border bg-card p-5 text-sm">
        Status akun belum dapat diperiksa.{" "}
        {summary.authError instanceof Error ? summary.authError.message : "Coba lagi."}
        <Button
          variant="outline"
          size="sm"
          className="mt-3 block"
          onClick={() => void summary.refetchAuth()}
        >
          Coba lagi
        </Button>
      </div>
    );
  if (summary.authState === "anonymous")
    return (
      <div role="alert" className="rounded-md border bg-card p-5 text-sm">
        Masuk untuk melihat organisasi Anda.
        <Button asChild variant="outline" size="sm" className="mt-3">
          <Link to="/signin">Masuk</Link>
        </Button>
      </div>
    );
  if (summary.isPending)
    return (
      <p role="status" className="rounded-md border bg-card p-5 text-sm text-muted-foreground">
        Memuat organisasi Anda…
      </p>
    );
  if (summary.isError)
    return (
      <div role="alert" className="rounded-md border bg-card p-5 text-sm">
        {summary.error instanceof GrazuApiError && summary.error.status === 404
          ? "Layanan organisasi belum tersedia. Hubungi administrator."
          : summary.error instanceof Error
            ? `Data organisasi belum dapat dimuat. ${summary.error.message}`
            : "Data organisasi belum dapat dimuat."}{" "}
        <Button
          variant="outline"
          size="sm"
          className="mt-3 block"
          onClick={() => void summary.refetch()}
        >
          Coba lagi
        </Button>
      </div>
    );
  const memberships = summary.data.memberships.filter((item) => item.status === "active");
  const admins = memberships.filter((item) => adminRoles.has(item.membershipRole));
  const currentOrg =
    memberships.find((item) => item.organizationId === selectedOrg) ?? memberships[0];
  const currentAdmin = admins.find((item) => item.organizationId === selectedAdmin) ?? admins[0];
  const tabs: { mode: Mode; label: string }[] = [
    { mode: "overview", label: "Organisasi Saya" },
    { mode: "search", label: "Cari Organisasi" },
    ...(admins.length ? [{ mode: "requests" as const, label: "Permintaan Bergabung" }] : []),
    { mode: "invitations", label: "Undangan" },
    ...(admins.length ? [{ mode: "manage" as const, label: "Kelola Organisasi" }] : []),
  ];
  const activeTab =
    mode === "create" ? "overview" : mode === "requests" && !admins.length ? "search" : mode;
  return (
    <div className="space-y-6 pb-8">
      <nav
        aria-label="Bagian organisasi"
        className="overflow-x-auto rounded-xl border bg-muted/40 p-1.5"
      >
        <div className="flex w-max min-w-full gap-1">
          {tabs.map((tab) => (
            <Link
              key={tab.mode}
              to="/app/organization"
              search={{ mode: tab.mode }}
              aria-current={activeTab === tab.mode ? "page" : undefined}
              className={`inline-flex min-h-10 shrink-0 items-center rounded-lg px-4 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${activeTab === tab.mode ? "border border-border bg-card text-foreground shadow-sm" : "text-muted-foreground hover:bg-card/70 hover:text-foreground"}`}
            >
              {tab.label}
            </Link>
          ))}
        </div>
      </nav>
      {mode === "create" || mode === "search" ? (
        <OrganizationOnboardingPanel mode={mode} />
      ) : mode === "requests" ? (
        <section className="max-w-5xl rounded-xl border bg-card p-5 sm:p-7">
          <h1 className="text-xl font-semibold">
            {admins.length ? "Permintaan Bergabung" : "Status Permintaan Saya"}
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {admins.length
              ? "Tinjau permintaan keanggotaan untuk organisasi yang Anda kelola."
              : "Lihat status pengajuan keanggotaan yang sudah Anda kirim."}
          </p>
          {admins.length && currentAdmin ? (
            <div className="mt-6 space-y-6">
              {admins.length > 1 && (
                <div className="grid max-w-md gap-2">
                  <label htmlFor="request-organization" className="text-sm font-medium">
                    Organisasi
                  </label>
                  <select
                    id="request-organization"
                    className="h-10 rounded-md border bg-background px-3 text-sm"
                    value={currentAdmin.organizationId}
                    onChange={(event) => setSelectedAdmin(event.target.value)}
                  >
                    {admins.map((item) => (
                      <option value={item.organizationId} key={item.organizationId}>
                        {item.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <AdminJoinRequests
                key={currentAdmin.organizationId}
                organizationId={currentAdmin.organizationId}
              />
            </div>
          ) : (
            <div className="mt-6">
              <OwnRequests />
            </div>
          )}
        </section>
      ) : mode === "invitations" ? (
        <section className="max-w-5xl rounded-xl border bg-card p-5 sm:p-7">
          <h1 className="mb-2 text-xl font-semibold">Undangan</h1>
          <p className="mb-6 max-w-2xl text-sm leading-6 text-muted-foreground">
            Undangan yang ditujukan ke email akun Anda muncul di sini. Untuk bergabung, buka tautan
            yang dibagikan pengundang dan masuk dengan alamat email yang sama.
          </p>
          <OwnOrganizationInvitations />
          {admins.length > 0 && (
            <p className="mt-5 text-sm text-muted-foreground">
              Untuk membuat dan mencabut undangan, buka Kelola Organisasi.
            </p>
          )}
        </section>
      ) : mode === "manage" ? (
        admins.length && currentAdmin ? (
          <section className="max-w-5xl rounded-md border bg-card p-5 sm:p-6">
            <h1 className="text-xl font-semibold">Kelola Organisasi</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Akses pengelolaan hanya berlaku untuk organisasi tempat Anda menjadi administrator
              aktif.
            </p>
            {admins.length > 1 && (
              <div className="mt-5 grid max-w-md gap-2">
                <label htmlFor="managed-organization" className="text-sm font-medium">
                  Organisasi
                </label>
                <select
                  id="managed-organization"
                  className="h-10 rounded-md border bg-background px-3 text-sm"
                  value={currentAdmin.organizationId}
                  onChange={(event) => setSelectedAdmin(event.target.value)}
                >
                  {admins.map((item) => (
                    <option value={item.organizationId} key={item.organizationId}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div className="mt-6">
              <AdminWorkspace key={currentAdmin.organizationId} membership={currentAdmin} />
            </div>
          </section>
        ) : (
          <p role="alert" className="text-sm">
            Akses pengelolaan organisasi tidak tersedia.
          </p>
        )
      ) : memberships.length === 0 ? (
        <NewOrganizationStart data={summary.data} />
      ) : (
        <section className="w-full min-w-0 rounded-xl border bg-card p-5 sm:p-7">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-xl font-semibold">Organisasi Saya</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Keanggotaan dan profil organisasi dari akun Anda.
              </p>
            </div>
            <Button asChild size="sm" variant="outline">
              <Link to="/app/organization" search={{ mode: "create" }}>
                Buat Organisasi Baru
              </Link>
            </Button>
          </div>
          <>
            <div className="mt-5 grid gap-2">
              <label htmlFor="selected-organization" className="text-sm font-medium">
                Lihat organisasi
              </label>
              <select
                id="selected-organization"
                className="h-10 rounded-md border bg-background px-3 text-sm"
                value={currentOrg?.organizationId}
                onChange={(event) => setSelectedOrg(event.target.value)}
              >
                {memberships.map((item) => (
                  <option value={item.organizationId} key={item.organizationId}>
                    {item.name}
                  </option>
                ))}
              </select>
            </div>
            {currentOrg && (
              <OrganizationProfileView key={currentOrg.organizationId} membership={currentOrg} />
            )}
          </>
        </section>
      )}
    </div>
  );
}
