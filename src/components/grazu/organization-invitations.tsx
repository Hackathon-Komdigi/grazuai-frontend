import { useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { MailOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  createOrganizationInvitation,
  myOrganizationInvitations,
  organizationInvitations,
  revokeOrganizationInvitation,
} from "@/lib/organization-api";

const invitationStatus: Record<string, string> = {
  pending: "Menunggu penerimaan",
  clicked: "Tautan dibuka",
  accepted: "Diterima",
  expired: "Kedaluwarsa",
  revoked: "Dicabut",
};

export function OwnOrganizationInvitations() {
  const invitations = useQuery({
    queryKey: ["organization-my-invitations"],
    queryFn: ({ signal }) => myOrganizationInvitations(signal),
    retry: false,
  });
  if (invitations.isPending)
    return (
      <p role="status" className="text-sm text-muted-foreground">
        Memuat undangan…
      </p>
    );
  if (invitations.isError)
    return (
      <div role="alert" className="text-sm">
        Undangan belum dapat dimuat.{" "}
        <Button variant="link" size="sm" onClick={() => void invitations.refetch()}>
          Coba lagi
        </Button>
      </div>
    );
  if (!invitations.data.items.length)
    return (
      <div className="rounded-xl border border-dashed bg-muted/20 px-5 py-9 text-center">
        <MailOpen className="mx-auto size-7 text-muted-foreground" aria-hidden="true" />
        <h2 className="mt-3 text-sm font-semibold">Belum ada undangan aktif</h2>
        <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted-foreground">
          Jika administrator mengundang email akun Anda, statusnya akan muncul di sini. Anda juga
          dapat mencari organisasi dan mengajukan keanggotaan.
        </p>
        <Button asChild size="sm" variant="outline" className="mt-4">
          <Link to="/app/organization" search={{ mode: "search" }}>
            Cari Organisasi
          </Link>
        </Button>
      </div>
    );
  return (
    <ul className="grid gap-3">
      {invitations.data.items.map((item) => (
        <li
          key={item.id}
          className="flex flex-col gap-3 rounded-xl border bg-card p-4 text-sm sm:flex-row sm:items-start sm:justify-between sm:p-5"
        >
          <div className="min-w-0">
            <p className="break-words font-semibold">{item.organizationName}</p>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              Buka tautan undangan yang dibagikan pengundang untuk melanjutkan penerimaan.
            </p>
          </div>
          <div className="shrink-0 text-xs text-muted-foreground sm:text-right">
            <p className="font-medium text-foreground">
              {invitationStatus[item.status] ?? item.status}
            </p>
            <p className="mt-1">
              Berlaku hingga {new Date(item.expiresAt).toLocaleDateString("id-ID")}
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}

export function AdminOrganizationInvitations({ organizationId }: { organizationId: string }) {
  const client = useQueryClient();
  const [email, setEmail] = useState("");
  const [share, setShare] = useState<{ id: string; url: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const invitations = useQuery({
    queryKey: ["organization-invitations", organizationId],
    queryFn: ({ signal }) => organizationInvitations(organizationId, signal),
    retry: false,
  });
  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    setMessage("");
    setShare(null);
    try {
      const created = await createOrganizationInvitation(organizationId, email.trim());
      setShare({
        id: created.id,
        url: created.inviteUrl || `${window.location.origin}/invite/organization/${created.token}`,
      });
      setEmail("");
      await Promise.all([
        client.invalidateQueries({ queryKey: ["organization-invitations", organizationId] }),
        client.invalidateQueries({ queryKey: ["organization-summary"] }),
      ]);
      setMessage("Undangan dibuat. Salin tautan lalu bagikan kepada penerima.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Undangan belum dapat dibuat.");
    } finally {
      setBusy(false);
    }
  }
  async function revoke(id: string) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await revokeOrganizationInvitation(organizationId, id);
      if (share?.id === id) setShare(null);
      await client.invalidateQueries({ queryKey: ["organization-invitations", organizationId] });
      setMessage("Undangan dicabut.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Undangan belum dapat dicabut.");
    } finally {
      setBusy(false);
    }
  }
  async function copy() {
    if (!share) return;
    try {
      await navigator.clipboard.writeText(share.url);
      setMessage("Tautan disalin.");
    } catch {
      setError("Penyalinan otomatis gagal. Salin tautan dari kolom di bawah.");
    }
  }
  return (
    <section aria-labelledby="org-invitations-heading" className="space-y-4">
      <div>
        <h2 id="org-invitations-heading" className="font-semibold">
          Undangan Anggota
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Undangan diberikan lewat tautan. Tidak ada email yang dikirim otomatis.
        </p>
      </div>
      <form
        onSubmit={(event) => void create(event)}
        className="flex flex-col gap-2 sm:flex-row sm:items-end"
      >
        <div className="min-w-0 flex-1 space-y-1.5">
          <label htmlFor="org-invite-email" className="text-sm font-medium">
            Email penerima
          </label>
          <Input
            id="org-invite-email"
            type="email"
            required
            maxLength={320}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="nama@contoh.id"
            disabled={busy}
          />
        </div>
        <Button type="submit" disabled={busy || !email.trim()}>
          Buat Undangan
        </Button>
      </form>
      {share && (
        <div className="space-y-2 rounded-md border p-3">
          <label htmlFor="org-invite-link" className="text-sm font-medium">
            Tautan undangan baru
          </label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Input
              id="org-invite-link"
              value={share.url}
              readOnly
              onFocus={(event) => event.currentTarget.select()}
              className="min-w-0"
            />
            <Button type="button" variant="outline" onClick={() => void copy()}>
              Salin Tautan
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            Tautan ini hanya ditampilkan saat undangan dibuat.
          </p>
        </div>
      )}
      {invitations.isPending ? (
        <p role="status" className="text-sm text-muted-foreground">
          Memuat status undangan…
        </p>
      ) : invitations.isError ? (
        <div role="alert" className="text-sm">
          Status undangan belum dapat dimuat.{" "}
          <Button variant="link" size="sm" onClick={() => void invitations.refetch()}>
            Coba lagi
          </Button>
        </div>
      ) : invitations.data.items.length ? (
        <ul className="divide-y rounded-md border">
          {invitations.data.items.map((item) => (
            <li
              key={item.id}
              className="flex flex-col gap-2 p-3 text-sm sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0">
                <p className="break-all font-medium">{item.email}</p>
                <p className="text-xs text-muted-foreground">
                  {invitationStatus[item.status] ?? item.status} · Berakhir{" "}
                  {new Date(item.expiresAt).toLocaleDateString("id-ID")}
                </p>
              </div>
              {(item.status === "pending" || item.status === "clicked") && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={busy}
                  onClick={() => void revoke(item.id)}
                >
                  Cabut
                </Button>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">Belum ada undangan untuk organisasi ini.</p>
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      {message && (
        <p role="status" className="text-sm">
          {message}
        </p>
      )}
    </section>
  );
}
