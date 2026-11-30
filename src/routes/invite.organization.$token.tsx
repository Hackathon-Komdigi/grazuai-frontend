import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Brand } from "@/components/grazu/brand";
import { GrazuApiError, useGrazuSession } from "@/lib/grazu-api";
import {
  acceptOrganizationInvitation,
  resolveOrganizationInvitation,
} from "@/lib/organization-api";
import { pageHead } from "@/lib/grazu-navigation";
import { rememberOrganizationInvitation } from "@/lib/invitation-continuation";

export const Route = createFileRoute("/invite/organization/$token")({
  head: () => ({
    meta: [
      ...pageHead("Undangan Organisasi", "Tinjau undangan keanggotaan organisasi.").meta,
      { name: "referrer", content: "no-referrer" },
    ],
  }),
  component: OrganizationInvitationPage,
});

export function OrganizationInvitationPage() {
  const { token } = Route.useParams();
  const session = useGrazuSession();
  const client = useQueryClient();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [accepted, setAccepted] = useState(false);
  const [verificationRequired, setVerificationRequired] = useState(false);
  const invitation = useQuery({
    queryKey: ["organization-invitation", token],
    queryFn: ({ signal }) => resolveOrganizationInvitation(token, signal),
    retry: false,
  });
  async function accept() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await acceptOrganizationInvitation(token);
      setAccepted(true);
      await Promise.all([
        client.invalidateQueries({ queryKey: ["organization-summary"] }),
        client.invalidateQueries({ queryKey: ["organization-my-invitations"] }),
        client.invalidateQueries({ queryKey: ["admin-organizations"] }),
      ]);
      await navigate({ href: "/app/organization" });
    } catch (cause) {
      if (cause instanceof GrazuApiError && cause.code === "EMAIL_VERIFICATION_REQUIRED") {
        setVerificationRequired(true);
      } else if (cause instanceof GrazuApiError && cause.status === 403) {
        setError("Email akun yang masuk tidak sesuai dengan alamat tujuan undangan.");
      } else {
        setError(cause instanceof Error ? cause.message : "Undangan belum dapat diterima.");
      }
    } finally {
      setBusy(false);
    }
  }
  const state = invitation.data?.status;
  const usable = state === "pending" || state === "clicked";
  return (
    <main className="min-h-screen bg-background px-4 py-8 text-foreground sm:px-6 sm:py-12">
      <div className="mx-auto max-w-xl space-y-8">
        <Brand />
        <section className="rounded-lg border bg-card p-5 sm:p-8">
          <h1 className="text-2xl font-semibold">Undangan Organisasi</h1>
          {invitation.isPending ? (
            <p role="status" className="mt-5 text-sm text-muted-foreground">
              Memeriksa undangan…
            </p>
          ) : invitation.isError ? (
            <div role="alert" className="mt-5 space-y-3 text-sm">
              <p>Undangan tidak ditemukan atau belum dapat diperiksa.</p>
              <Button variant="outline" size="sm" onClick={() => void invitation.refetch()}>
                Coba lagi
              </Button>
            </div>
          ) : (
            <div className="mt-5 space-y-5 text-sm">
              <p className="text-muted-foreground">
                Anda diundang menjadi anggota{" "}
                <strong className="text-foreground">{invitation.data.organizationName}</strong>.
              </p>
              <p>
                Status undangan:{" "}
                <span className="font-medium">
                  {state === "clicked" || state === "pending"
                    ? "Menunggu penerimaan"
                    : state === "accepted"
                      ? "Sudah diterima"
                      : state === "expired"
                        ? "Kedaluwarsa"
                        : "Dicabut"}
                </span>
              </p>
              {usable && session.authState === "anonymous" && (
                <div className="flex flex-wrap gap-2">
                  <Button asChild>
                    <Link to="/signin" onClick={() => rememberOrganizationInvitation(token)}>
                      Masuk
                    </Link>
                  </Button>
                  <Button asChild variant="outline">
                    <Link to="/signup" onClick={() => rememberOrganizationInvitation(token)}>
                      Daftar Akun
                    </Link>
                  </Button>
                </div>
              )}
              {usable && session.authState === "initializing" && (
                <p role="status">Memeriksa akun…</p>
              )}
              {usable && session.authState === "error" && (
                <div role="alert" className="space-y-2">
                  <p>Status akun belum dapat dimuat.</p>
                  <Button variant="outline" size="sm" onClick={() => void session.refetch()}>
                    Coba lagi
                  </Button>
                </div>
              )}
              {usable &&
                session.authState === "authenticated" &&
                !verificationRequired &&
                !accepted && (
                  <div className="space-y-3">
                    <p className="text-muted-foreground">
                      Keanggotaan akan aktif setelah email akun Anda terverifikasi dan Anda menerima
                      undangan ini.
                    </p>
                    <Button disabled={busy} onClick={() => void accept()}>
                      {busy ? "Memproses…" : "Terima Undangan"}
                    </Button>
                  </div>
                )}
              {verificationRequired && (
                <p role="status" className="rounded-md border p-3">
                  Undangan masih menunggu verifikasi kepemilikan email akun Anda. Keanggotaan belum
                  diaktifkan. Hubungi pengelola akun untuk menyelesaikan verifikasi.
                </p>
              )}
              {state === "accepted" && session.authState === "authenticated" && (
                <Button asChild variant="outline">
                  <Link to="/app/organization">Lihat Organisasi Saya</Link>
                </Button>
              )}
              {error && (
                <p role="alert" className="text-destructive">
                  {error}
                </p>
              )}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
