import { useState, type FormEvent, type ReactNode } from "react";
import { Eye, EyeOff, Info, KeyRound, Laptop, ShieldCheck, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  demoSecurityEventsFor,
  demoSecurityService,
  demoSessionsFor,
  passwordRules,
  passwordStrength,
  securityEventLabels,
  validatePasswordDraft,
  type AccountSession,
  type PasswordDraft,
  type PasswordErrors,
} from "@/lib/account-security";
import { formatDateBySetting, type CurrentUser, type DateFormatSetting } from "@/lib/user-settings";

const emptyDraft: PasswordDraft = { current: "", next: "", confirm: "" };

export function AccountSecurityPanel({
  user,
  dateFormat,
}: {
  user: CurrentUser;
  dateFormat: DateFormatSetting;
}) {
  const formatTime = (iso: string) =>
    `${formatDateBySetting(iso, dateFormat)} · ${new Intl.DateTimeFormat("id-ID", {
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Asia/Jakarta",
    }).format(new Date(iso))} WIB`;
  return (
    <div className="space-y-8">
      <PasswordSection />
      <MfaSection />
      <SessionsSection userId={user.id} formatTime={formatTime} />
      <HistorySection user={user} formatTime={formatTime} />
    </div>
  );
}

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <section className="space-y-4 border-b border-border pb-8 last:border-b-0">
      <div>
        <h2 className="text-base font-semibold">{title}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{description}</p>
      </div>
      {children}
    </section>
  );
}

function DemoNotice({ children }: { children: ReactNode }) {
  return (
    <p className="flex items-start gap-2 text-xs text-muted-foreground">
      <Info size={14} className="mt-0.5 shrink-0" aria-hidden />
      <span>{children}</span>
    </p>
  );
}

// ---- Password ----

function PasswordSection() {
  const [draft, setDraft] = useState<PasswordDraft>(emptyDraft);
  const [touched, setTouched] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const errors: PasswordErrors = touched ? validatePasswordDraft(draft) : {};
  const valid = Object.keys(validatePasswordDraft(draft)).length === 0;
  const strength = passwordStrength(draft.next);

  const update = (key: keyof PasswordDraft, value: string) => {
    setResult(null);
    setDraft((d) => ({ ...d, [key]: value }));
  };

  async function submit(e: FormEvent) {
    e.preventDefault();
    setTouched(true);
    if (!valid) return;
    setSubmitting(true);
    const res = await demoSecurityService.changePassword({
      currentPassword: draft.current,
      newPassword: draft.next,
    });
    setSubmitting(false);
    // Values are cleared regardless of outcome so they never linger in memory.
    setDraft(emptyDraft);
    setTouched(false);
    setResult(res.ok ? "Kata sandi diperbarui." : res.message);
  }

  return (
    <Section
      title="Ubah Kata Sandi"
      description={`Gunakan minimal ${passwordRules.minLength} karakter dengan kombinasi huruf besar, huruf kecil, angka, dan simbol.`}
    >
      <form onSubmit={submit} noValidate className="grid max-w-xl gap-4">
        <PasswordField
          id="security-current"
          label="Kata Sandi Saat Ini"
          autoComplete="current-password"
          value={draft.current}
          error={errors.current}
          onChange={(v) => update("current", v)}
        />
        <div className="space-y-2">
          <PasswordField
            id="security-new"
            label="Kata Sandi Baru"
            autoComplete="new-password"
            value={draft.next}
            error={errors.next}
            describedBy="security-strength"
            onChange={(v) => update("next", v)}
          />
          <div id="security-strength" aria-live="polite" className="space-y-1">
            <div className="grid grid-cols-4 gap-1" aria-hidden>
              {[1, 2, 3, 4].map((i) => (
                <span
                  key={i}
                  className={`h-1.5 rounded-full ${
                    strength.score >= i
                      ? strength.score <= 1
                        ? "bg-destructive"
                        : strength.score === 2
                          ? "bg-chart-4"
                          : "bg-primary"
                      : "bg-muted"
                  }`}
                />
              ))}
            </div>
            <p className="text-xs text-muted-foreground">Kekuatan kata sandi: {strength.label}</p>
          </div>
        </div>
        <PasswordField
          id="security-confirm"
          label="Konfirmasi Kata Sandi Baru"
          autoComplete="new-password"
          value={draft.confirm}
          error={errors.confirm}
          onChange={(v) => update("confirm", v)}
        />
        {result && (
          <Alert>
            <Info size={16} />
            <AlertDescription>{result}</AlertDescription>
          </Alert>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" disabled={submitting || (touched && !valid)}>
            <KeyRound size={16} />
            Perbarui Kata Sandi
          </Button>
          <DemoNotice>
            Mode demo: kata sandi tidak diubah, tidak disimpan, dan tidak dikirim ke mana pun.
          </DemoNotice>
        </div>
      </form>
    </Section>
  );
}

function PasswordField({
  id,
  label,
  value,
  onChange,
  error,
  autoComplete,
  describedBy,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string | undefined;
  autoComplete: string;
  describedBy?: string;
}) {
  const [visible, setVisible] = useState(false);
  const errorId = `${id}-error`;
  return (
    <div className="min-w-0 space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        <Input
          id={id}
          type={visible ? "text" : "password"}
          autoComplete={autoComplete}
          spellCheck={false}
          value={value}
          aria-invalid={!!error}
          aria-describedby={
            [error ? errorId : null, describedBy].filter(Boolean).join(" ") || undefined
          }
          onChange={(e) => onChange(e.target.value)}
          className="pr-11"
        />
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="absolute top-1/2 right-1 size-8 -translate-y-1/2"
          aria-label={visible ? `Sembunyikan ${label}` : `Tampilkan ${label}`}
          aria-pressed={visible}
          onClick={() => setVisible((v) => !v)}
        >
          {visible ? <EyeOff size={16} /> : <Eye size={16} />}
        </Button>
      </div>
      {error && (
        <p id={errorId} role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

// ---- MFA ----

function MfaSection() {
  const [open, setOpen] = useState(false);
  return (
    <Section
      title="Autentikasi Dua Faktor (MFA)"
      description="Tambahkan lapisan keamanan dengan kode verifikasi dari aplikasi autentikator."
    >
      <div className="flex max-w-3xl flex-wrap items-center justify-between gap-4 rounded-lg border border-border p-4">
        <div className="flex min-w-0 items-start gap-3">
          <ShieldCheck size={20} className="mt-0.5 shrink-0 text-muted-foreground" aria-hidden />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-sm font-medium">Aplikasi Autentikator (TOTP)</p>
              <Badge variant="outline">Tidak Aktif</Badge>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Mendukung Google Authenticator, Microsoft Authenticator, dan aplikasi TOTP lainnya.
            </p>
          </div>
        </div>
        <Button variant="outline" onClick={() => setOpen(true)}>
          Siapkan MFA
        </Button>
      </div>
      <DemoNotice>
        MFA belum dapat diaktifkan. Pendaftaran memerlukan layanan autentikasi aman yang belum
        tersedia dalam mode demo.
      </DemoNotice>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Pendaftaran Aplikasi Autentikator</DialogTitle>
            <DialogDescription>
              Pratinjau alur pendaftaran. Tidak ada kode rahasia atau kode pemulihan yang dibuat.
            </DialogDescription>
          </DialogHeader>
          <ol className="space-y-4 text-sm">
            <li className="space-y-2">
              <p className="font-medium">1. Pindai kode QR</p>
              <div className="flex h-32 w-32 items-center justify-center rounded-md border border-dashed border-border bg-muted p-3 text-center text-xs text-muted-foreground">
                Kode QR dibuat oleh server
              </div>
            </li>
            <li className="space-y-2">
              <Label htmlFor="mfa-code" className="font-medium">
                2. Masukkan kode 6 digit
              </Label>
              <Input
                id="mfa-code"
                inputMode="numeric"
                autoComplete="one-time-code"
                placeholder="000000"
                disabled
                className="max-w-40"
              />
            </li>
            <li>
              <p className="font-medium">3. Simpan kode pemulihan</p>
              <p className="text-xs text-muted-foreground">
                Kode pemulihan akan ditampilkan sekali setelah verifikasi berhasil.
              </p>
            </li>
          </ol>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Tutup
            </Button>
            <Button disabled>Verifikasi (belum tersedia)</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Section>
  );
}

// ---- Sessions ----

function SessionsSection({
  userId,
  formatTime,
}: {
  userId: string;
  formatTime: (iso: string) => string;
}) {
  const sessions = demoSessionsFor(userId);
  const [detail, setDetail] = useState<AccountSession | null>(null);
  const [revoking, setRevoking] = useState<AccountSession | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  async function revoke() {
    if (!revoking) return;
    const res = await demoSecurityService.revokeSession(revoking.id);
    setNotice(res.ok ? "Sesi diakhiri." : res.message);
    setRevoking(null);
  }
  return (
    <Section title="Sesi Aktif" description="Perangkat yang saat ini masuk ke akun Anda.">
      <DemoNotice>
        Data contoh untuk mode demo, bukan perangkat atau lokasi Anda yang sebenarnya.
      </DemoNotice>
      <ul className="max-w-3xl divide-y divide-border rounded-lg border border-border">
        {sessions.map((s) => {
          const Icon = s.device.startsWith("Ponsel") ? Smartphone : Laptop;
          return (
            <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
              <div className="flex min-w-0 items-start gap-3">
                <Icon size={18} className="mt-0.5 shrink-0 text-muted-foreground" aria-hidden />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-medium">
                      {s.browser} di {s.device}
                    </p>
                    {s.current && <Badge>Sesi Ini</Badge>}
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {s.approximateLocation} · Aktif terakhir {formatTime(s.lastActiveAt)}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button variant="ghost" size="sm" onClick={() => setDetail(s)}>
                  Lihat Detail
                </Button>
                {!s.current && (
                  <Button variant="outline" size="sm" onClick={() => setRevoking(s)}>
                    Keluar dari Perangkat
                  </Button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      {notice && (
        <Alert className="max-w-3xl">
          <Info size={16} />
          <AlertDescription>{notice}</AlertDescription>
        </Alert>
      )}
      <Dialog open={detail !== null} onOpenChange={(o) => !o && setDetail(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Detail Sesi</DialogTitle>
            <DialogDescription>Data contoh mode demo.</DialogDescription>
          </DialogHeader>
          {detail && (
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
              <dt className="text-muted-foreground">Perangkat</dt>
              <dd>{detail.device}</dd>
              <dt className="text-muted-foreground">Browser</dt>
              <dd>{detail.browser}</dd>
              <dt className="text-muted-foreground">Lokasi</dt>
              <dd>{detail.approximateLocation}</dd>
              <dt className="text-muted-foreground">Masuk</dt>
              <dd>{formatTime(detail.signedInAt)}</dd>
              <dt className="text-muted-foreground">Aktif terakhir</dt>
              <dd>{formatTime(detail.lastActiveAt)}</dd>
              <dt className="text-muted-foreground">Status</dt>
              <dd>{detail.current ? "Sesi ini" : "Perangkat lain"}</dd>
            </dl>
          )}
        </DialogContent>
      </Dialog>
      <Dialog open={revoking !== null} onOpenChange={(o) => !o && setRevoking(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Keluar dari perangkat ini?</DialogTitle>
            <DialogDescription>
              {revoking ? `${revoking.browser} di ${revoking.device}` : ""} akan diminta masuk
              kembali. Dalam mode demo, sesi tidak benar-benar diakhiri.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRevoking(null)}>
              Batal
            </Button>
            <Button variant="destructive" onClick={() => void revoke()}>
              Keluar dari Perangkat
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Section>
  );
}

// ---- History ----

function HistorySection({
  user,
  formatTime,
}: {
  user: CurrentUser;
  formatTime: (iso: string) => string;
}) {
  const events = demoSecurityEventsFor(user.id, user.role);
  return (
    <Section title="Riwayat Keamanan" description="Aktivitas keamanan terbaru pada akun Anda.">
      <DemoNotice>
        Contoh peristiwa untuk mode demo; bukan catatan keamanan yang terverifikasi.
      </DemoNotice>
      <ul className="max-w-3xl divide-y divide-border rounded-lg border border-border">
        {events.map((e) => (
          <li key={e.id} className="flex flex-wrap items-start justify-between gap-2 p-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="secondary">{securityEventLabels[e.type]}</Badge>
                <p className="text-sm">{e.description}</p>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">{e.context}</p>
            </div>
            <time dateTime={e.occurredAt} className="text-xs text-muted-foreground">
              {formatTime(e.occurredAt)}
            </time>
          </li>
        ))}
      </ul>
    </Section>
  );
}
