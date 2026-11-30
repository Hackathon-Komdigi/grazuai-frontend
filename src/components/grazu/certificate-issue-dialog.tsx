import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useGrazuSession } from "@/lib/grazu-api";
import {
  certificateKinds,
  certificateLabels,
  certificateStatusLabels,
  certificateValidityDays,
  issueUseCaseCertificates,
  listUseCaseCertificates,
  revokeCertificate,
  type CertificateKind,
  type UseCaseCertificate,
} from "@/lib/certificates-api";

const assessmentKinds: CertificateKind[] = ["risk", "ethics", "security"];

function jakartaDateAfter(days: number) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const value = (part: string) => Number(parts.find((item) => item.type === part)?.value);
  return new Date(Date.UTC(value("year"), value("month") - 1, value("day") + days))
    .toISOString()
    .slice(0, 10);
}

export function CertificateIssueDialog({ useCaseId }: { useCaseId: string }) {
  const session = useGrazuSession();
  const client = useQueryClient();
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<Set<CertificateKind>>(new Set());
  const [dates, setDates] = useState<Partial<Record<CertificateKind, string>>>({});
  const [revokeTarget, setRevokeTarget] = useState<UseCaseCertificate | null>(null);
  const [revokeReason, setRevokeReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const certificates = useQuery({
    queryKey: ["use-case-certificates", session.data?.user.id, useCaseId],
    queryFn: ({ signal }) => listUseCaseCertificates(useCaseId, signal),
    enabled: open && session.isSuccess,
    retry: false,
  });
  const configuration = useQuery({
    queryKey: ["certificate-validity-days", session.data?.user.id],
    queryFn: ({ signal }) => certificateValidityDays(signal),
    enabled: open && session.isSuccess,
    retry: false,
  });
  const latest = new Map<CertificateKind, UseCaseCertificate>();
  for (const item of certificates.data?.items ?? []) {
    if (!latest.has(item.type)) latest.set(item.type, item);
  }
  const defaultExpiry = jakartaDateAfter(configuration.data?.validityDays ?? 360);
  const readyForMain = assessmentKinds.every(
    (kind) => selected.has(kind) || latest.get(kind)?.status === "active",
  );
  const selectedKinds = certificateKinds.filter((kind) => selected.has(kind));

  const toggle = (kind: CertificateKind, checked: boolean) => {
    setSelected((current) => {
      const next = new Set(current);
      if (checked) next.add(kind);
      else next.delete(kind);
      if (
        kind !== "main" &&
        !assessmentKinds.every((item) => next.has(item) || latest.get(item)?.status === "active")
      )
        next.delete("main");
      return next;
    });
  };

  async function refreshCertificates() {
    await Promise.all([
      client.invalidateQueries({
        queryKey: ["use-case-certificates", session.data?.user.id, useCaseId],
      }),
      client.invalidateQueries({ queryKey: ["certificates", session.data?.user.id] }),
      client.invalidateQueries({ queryKey: ["public-certificates"] }),
    ]);
  }

  async function issue() {
    const expiresOn = Object.fromEntries(
      selectedKinds.map((kind) => [kind, dates[kind] ?? defaultExpiry]),
    ) as Partial<Record<CertificateKind, string>>;
    if (selectedKinds.some((kind) => !expiresOn[kind] || expiresOn[kind]! <= jakartaDateAfter(0))) {
      setError("Tanggal berlaku harus setelah hari ini.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await issueUseCaseCertificates(
        useCaseId,
        selectedKinds,
        selectedKinds.filter((kind) => latest.has(kind)),
        expiresOn,
      );
      await refreshCertificates();
      setOpen(false);
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "Sertifikat belum dapat diterbitkan.");
    } finally {
      setBusy(false);
    }
  }

  async function revoke() {
    if (!revokeTarget || revokeReason.trim().length < 5) {
      setError("Tulis alasan pencabutan minimal 5 karakter.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await revokeCertificate(revokeTarget.id, revokeReason.trim());
      await refreshCertificates();
      setRevokeTarget(null);
      setRevokeReason("");
      setSelected(new Set());
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "Sertifikat belum dapat dicabut.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        setOpen(value);
        setError("");
        if (value) {
          setSelected(new Set());
          setDates({});
          setRevokeTarget(null);
          setRevokeReason("");
        }
      }}
    >
      <DialogTrigger asChild>
        <Button size="sm" variant="outline">
          Terbitkan Sertifikat
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Terbitkan Sertifikat</DialogTitle>
          <DialogDescription>
            Pilih sertifikat baru atau terbitkan ulang sertifikat lama. Nomor terdahulu tetap
            tercatat untuk verifikasi riwayat.
          </DialogDescription>
        </DialogHeader>
        {(certificates.isPending || configuration.isPending) && (
          <p role="status" className="text-sm">
            Memuat sertifikat dan masa berlaku…
          </p>
        )}
        {(certificates.isError || configuration.isError) && (
          <p role="alert" className="text-sm text-destructive">
            Data sertifikat belum dapat dimuat.{" "}
            <button
              type="button"
              className="underline"
              onClick={() => {
                void certificates.refetch();
                void configuration.refetch();
              }}
            >
              Coba lagi
            </button>
          </p>
        )}
        {certificates.isSuccess && configuration.isSuccess && (
          <div className="divide-y rounded-md border px-4">
            {certificateKinds.map((kind) => {
              const previous = latest.get(kind);
              const disabled = kind === "main" && !readyForMain;
              return (
                <div key={kind} className="flex items-start gap-3 py-3">
                  <Checkbox
                    id={`certificate-${kind}`}
                    checked={selected.has(kind)}
                    disabled={disabled || busy}
                    onCheckedChange={(value) => toggle(kind, value === true)}
                  />
                  <div className="min-w-0 flex-1">
                    <label
                      htmlFor={`certificate-${kind}`}
                      className="cursor-pointer text-sm leading-5"
                    >
                      {certificateLabels[kind]}
                    </label>
                    {kind === "security" && (
                      <p className="text-xs text-muted-foreground">
                        Menggabungkan AI Red Teaming dan AI DevSecOps; DevSecOps opsional.
                      </p>
                    )}
                    {kind === "main" && (
                      <p className="text-xs text-muted-foreground">
                        Sertifikat Utama memerlukan tiga sertifikat asesmen yang masih berlaku.
                      </p>
                    )}
                    {previous && (
                      <p className="text-xs text-muted-foreground">
                        {certificateStatusLabels[previous.status]} · No. {previous.number}
                        {selected.has(kind) && " · Akan diterbitkan ulang"}
                      </p>
                    )}
                    <label
                      className="mt-2 grid gap-1 text-xs"
                      htmlFor={`certificate-expiry-${kind}`}
                    >
                      Berlaku Hingga
                      <input
                        id={`certificate-expiry-${kind}`}
                        type="date"
                        min={jakartaDateAfter(1)}
                        value={dates[kind] ?? defaultExpiry}
                        disabled={!selected.has(kind) || busy}
                        onChange={(event) =>
                          setDates((current) => ({ ...current, [kind]: event.target.value }))
                        }
                        className="h-9 w-44 rounded-md border border-input bg-background px-2 text-sm"
                      />
                    </label>
                    {(previous?.status === "active" || previous?.status === "expired") && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="mt-2 text-destructive"
                        disabled={busy}
                        onClick={() => {
                          setRevokeTarget(previous);
                          setRevokeReason("");
                          setError("");
                        }}
                      >
                        Cabut Sertifikat
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
        {latest.get("main")?.status === "active" &&
          assessmentKinds.some((kind) => selected.has(kind)) &&
          !selected.has("main") && (
            <p className="text-xs text-muted-foreground">
              Penerbitan ulang sertifikat asesmen akan menggantikan Sertifikat Utama yang aktif.
              Pilih Sertifikat Utama jika ingin menerbitkannya kembali sekarang.
            </p>
          )}
        {revokeTarget && (
          <div className="rounded-md border border-destructive/40 p-4">
            <p className="text-sm font-medium">Cabut {certificateLabels[revokeTarget.type]}?</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Nomor {revokeTarget.number} akan menjadi tidak berlaku. Tindakan ini tercatat dalam
              riwayat sertifikat.
              {revokeTarget.type !== "main" && " Sertifikat Utama yang aktif juga akan dicabut."}
            </p>
            <label className="mt-3 grid gap-1 text-xs" htmlFor="certificate-revocation-reason">
              Alasan pencabutan
              <textarea
                id="certificate-revocation-reason"
                value={revokeReason}
                maxLength={1000}
                onChange={(event) => setRevokeReason(event.target.value)}
                className="min-h-20 rounded-md border border-input bg-background p-2 text-sm"
              />
            </label>
            <div className="mt-3 flex gap-2">
              <Button
                size="sm"
                variant="destructive"
                disabled={busy || revokeReason.trim().length < 5}
                onClick={() => void revoke()}
              >
                {busy ? "Mencabut…" : "Konfirmasi Pencabutan"}
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={() => setRevokeTarget(null)}
              >
                Batal
              </Button>
            </div>
          </div>
        )}
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)} disabled={busy}>
            Tutup
          </Button>
          <Button
            onClick={() => void issue()}
            disabled={
              busy ||
              !!revokeTarget ||
              !certificates.isSuccess ||
              !configuration.isSuccess ||
              selectedKinds.length === 0
            }
          >
            {busy ? "Menerbitkan…" : "Terbitkan yang Dipilih"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
