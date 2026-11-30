import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { changeGrazuScope, grazuRequest, useGrazuSession } from "@/lib/grazu-api";
import { accountRole, accountRoleLabels } from "@/lib/real-access";
import { Button } from "@/components/ui/button";
import { AccountAvatar } from "./account-avatar";
import { Input } from "@/components/ui/input";
import { FormSkeleton } from "./loading";

export function RealAccount({ settings = false }: { settings?: boolean }) {
  const session = useGrazuSession();
  const client = useQueryClient();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [emailPassword, setEmailPassword] = useState("");
  const [name, setName] = useState<string | null>(null);
  const [current, setCurrent] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function save(event: FormEvent, credential: boolean, changeEmail = false) {
    event.preventDefault();
    if (busy) return;
    if (credential && password !== confirm) {
      setMessage("Konfirmasi kata sandi tidak cocok.");
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      await grazuRequest(changeEmail ? "/me/email" : credential ? "/me/password" : "/me", {
        method: credential || changeEmail ? "POST" : "PATCH",
        body: JSON.stringify(
          changeEmail
            ? { email, currentPassword: emailPassword }
            : credential
              ? { currentPassword: current, password }
              : { name: name ?? session.data?.user.displayName },
        ),
      });
      if (credential || changeEmail) {
        changeGrazuScope("expired");
        client.clear();
        await navigate({ to: "/signin", search: { returnTo: "/app/settings" } });
      } else {
        await client.invalidateQueries({ queryKey: ["grazu-session"] });
        setMessage("Profil disimpan.");
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Perubahan gagal.");
    } finally {
      setBusy(false);
      setEmailPassword("");
      setCurrent("");
      setPassword("");
      setConfirm("");
    }
  }
  async function photo(file?: File) {
    if (busy) return;
    if (file && (file.size > 2 * 1024 * 1024 || !["image/png", "image/jpeg"].includes(file.type))) {
      setMessage("Gunakan foto PNG/JPEG maksimal 2 MiB.");
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      const body = new FormData();
      if (file) body.set("photo", file);
      await grazuRequest("/me/avatar", {
        method: file ? "PUT" : "DELETE",
        ...(file ? { body } : {}),
      });
      await client.invalidateQueries({ queryKey: ["grazu-session"] });
      setMessage(file ? "Foto profil disimpan." : "Foto profil dihapus.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Perubahan foto gagal.");
    } finally {
      setBusy(false);
    }
  }
  if (session.isPending) return <FormSkeleton profile />;
  if (!session.isSuccess)
    return (
      <div role="alert" className="space-y-3">
        <p>{session.error.message}</p>
        <Button onClick={() => void session.refetch()}>Coba lagi</Button>
      </div>
    );
  return (
    <div className="max-w-2xl space-y-6">
      <h1 className="text-2xl font-semibold">
        {settings ? "Profil Saya" : "Organisasi dan Onboarding"}
      </h1>
      <div className="space-y-2 rounded-md border p-4 text-sm">
        <p className="font-medium">{session.data.user.displayName}</p>
        <p>{session.data.user.email}</p>
        <p>{accountRoleLabels[accountRole(session.data)]}</p>
      </div>
      <section className="space-y-3">
        <h2 className="font-medium">Keanggotaan Organisasi</h2>
        {session.data.organizations?.length ? (
          session.data.organizations.map((org) => (
            <div key={org.id} className="rounded-md border p-3 text-sm">
              <p className="font-medium">{org.name}</p>
              <p>Keanggotaan: {org.membershipRole} · Aktif</p>
            </div>
          ))
        ) : (
          <div className="space-y-3 text-sm">
            <p>Belum ada keanggotaan aktif. Anda dapat membuat organisasi atau mengajukan keanggotaan pada organisasi yang sudah terdaftar.</p>
            {!settings && (
              <div className="flex flex-col gap-2 sm:flex-row">
                <Button asChild size="sm"><Link to="/app/organization" search={{ mode: "create" }}>Buat Organisasi Baru</Link></Button>
                <Button asChild size="sm" variant="outline"><Link to="/app/organization" search={{ mode: "search" }}>Cari dan Gabung Organisasi</Link></Button>
              </div>
            )}
          </div>
        )}
      </section>
      {message && <p role="status">{message}</p>}
      {settings && (
        <>
          <section className="flex flex-wrap items-center gap-4 border-t pt-4">
            <AccountAvatar large />
            <div className="grid gap-2">
              <label className="grid gap-2 text-sm">
                Foto profil (PNG/JPEG, maksimal 2 MiB)
                <Input
                  type="file"
                  accept="image/png,image/jpeg"
                  disabled={busy}
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) void photo(file);
                    event.target.value = "";
                  }}
                />
              </label>
              <Button
                type="button"
                variant="outline"
                disabled={busy || !session.data.user.avatarVersion}
                onClick={() => void photo()}
              >
                Hapus Foto
              </Button>
            </div>
          </section>
          <form onSubmit={(event) => void save(event, false)} className="grid gap-3 border-t pt-4">
            <label className="grid gap-2 text-sm">
              Nama tampilan
              <Input
                required
                maxLength={120}
                disabled={busy}
                value={name ?? session.data.user.displayName ?? ""}
                onChange={(event) => setName(event.target.value)}
              />
            </label>
            <Button disabled={busy}>Simpan Profil</Button>
          </form>
          <form
            onSubmit={(event) => void save(event, false, true)}
            className="grid gap-3 border-t pt-4"
          >
            <h2 className="font-medium">Ganti Email</h2>
            <label className="grid gap-2 text-sm">
              Email baru
              <Input
                type="email"
                autoComplete="email"
                required
                maxLength={254}
                disabled={busy}
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </label>
            <label className="grid gap-2 text-sm">
              Kata sandi saat ini
              <Input
                type="password"
                autoComplete="current-password"
                required
                disabled={busy}
                value={emailPassword}
                onChange={(event) => setEmailPassword(event.target.value)}
              />
            </label>
            <p className="text-xs text-muted-foreground">
              Setelah perubahan berhasil, seluruh sesi dicabut. Masuk kembali dengan email baru.
              Email baru belum terverifikasi.
            </p>
            <Button disabled={busy}>Ganti Email</Button>
          </form>
          <form onSubmit={(event) => void save(event, true)} className="grid gap-3 border-t pt-4">
            <h2 className="font-medium">Ganti Kata Sandi</h2>
            <label className="grid gap-2 text-sm">
              Kata sandi saat ini
              <Input
                required
                type="password"
                autoComplete="current-password"
                disabled={busy}
                value={current}
                onChange={(event) => setCurrent(event.target.value)}
              />
            </label>
            <label className="grid gap-2 text-sm">
              Kata sandi baru (12–128 karakter)
              <Input
                required
                minLength={12}
                maxLength={128}
                type="password"
                autoComplete="new-password"
                disabled={busy}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
            </label>
            <label className="grid gap-2 text-sm">
              Konfirmasi kata sandi baru
              <Input
                required
                type="password"
                autoComplete="new-password"
                disabled={busy}
                value={confirm}
                onChange={(event) => setConfirm(event.target.value)}
              />
            </label>
            <p className="text-xs text-muted-foreground">
              Seluruh sesi akan dicabut setelah kata sandi berhasil diganti. Masuk kembali
              menggunakan kata sandi baru.
            </p>
            <Button disabled={busy}>Ganti Kata Sandi</Button>
          </form>
        </>
      )}
    </div>
  );
}
