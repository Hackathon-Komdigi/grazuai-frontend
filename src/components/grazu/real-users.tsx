import { useEffect, useRef, useState, type FormEvent } from "react";
import { FormSkeleton, RefreshNotice, TableSkeleton } from "./loading";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { grazuRequest, useGrazuSession } from "@/lib/grazu-api";
import { accountRoleLabels } from "@/lib/real-access";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";

type Membership = { organizationId: string; name?: string; role: string; status: string };
type User = {
  id: string;
  email: string;
  displayName: string;
  status: string;
  roles: string[];
  hasPassword: boolean;
  createdAt?: string;
  emailVerified?: boolean;
  memberships?: Membership[];
};
const roleLabel = (role: string) =>
  accountRoleLabels[role as keyof typeof accountRoleLabels] ?? role;
const statuses: Record<string, string> = {
  active: "Aktif",
  disabled: "Nonaktif",
  pending: "Menunggu Aktivasi",
};
export function RealUsers() {
  const session = useGrazuSession();
  const client = useQueryClient();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(0);
  const [editing, setEditing] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const lock = useRef(false);
  const actor = session.data?.user.id;
  const actorSuper = session.data?.roles?.includes("superadmin") === true;
  const query = useQuery({
    queryKey: ["real-users", actor, search, status, page],
    queryFn: ({ signal }) =>
      grazuRequest<{ items: User[]; total: number }>(
        `/admin/users?q=${encodeURIComponent(search)}&status=${status}&limit=20&offset=${page * 20}`,
        { signal },
      ),
  });
  async function activate(user: User) {
    if (lock.current) return;
    const target = user.status === "active" ? "disabled" : "active";
    if (
      target === "disabled" &&
      !window.confirm(`Nonaktifkan akun ${user.displayName}? Sesi akun akan dicabut.`)
    )
      return;
    lock.current = true;
    setBusy(true);
    setNotice("");
    try {
      await grazuRequest(`/admin/users/${user.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status: target }),
      });
      await client.invalidateQueries({ queryKey: ["real-users"] });
      setNotice("Status akun diperbarui; sesi terdampak dicabut.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Perubahan gagal.");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Manajemen Pengguna</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Akun, peran platform, dan keanggotaan dari database. Kata sandi tidak ditampilkan.
          </p>
        </div>
        <Button onClick={() => setEditing("new")}>Tambah Pengguna</Button>
      </div>
      <div className="flex flex-wrap gap-3">
        <Input
          aria-label="Cari pengguna"
          className="max-w-md"
          placeholder="Cari nama atau email"
          value={search}
          onChange={(event) => {
            setSearch(event.target.value);
            setPage(0);
          }}
        />
        <select
          aria-label="Filter status"
          className="h-11 rounded-md border bg-background px-3"
          value={status}
          onChange={(event) => {
            setStatus(event.target.value);
            setPage(0);
          }}
        >
          <option value="">Semua status</option>
          {Object.entries(statuses).map(([code, label]) => (
            <option key={code} value={code}>
              {label}
            </option>
          ))}
        </select>
      </div>
      {notice && <p role="status">{notice}</p>}
      {query.isPending ? (
        <TableSkeleton columns={7} label="Memuat pengguna…" />
      ) : query.isError && !query.data ? (
        <div role="alert">
          <p>{query.error.message}</p>
          <Button variant="outline" className="mt-3" onClick={() => void query.refetch()}>
            Coba lagi
          </Button>
        </div>
      ) : (
        <>
          <RefreshNotice
            fetching={query.isFetching}
            error={query.error}
            retry={() => void query.refetch()}
          />
          <div className="overflow-x-auto rounded-md border bg-card">
            <table className="w-full min-w-[850px] text-left text-sm">
              <thead>
                <tr>
                  {[
                    "Nama pengguna",
                    "Email",
                    "Peran",
                    "Status akun",
                    "Autentikasi",
                    "Bergabung",
                    "Aksi",
                  ].map((label) => (
                    <th className="p-3" key={label}>
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {query.data.items.map((user) => (
                  <tr key={user.id} className="border-t">
                    <td className="p-3 font-medium">{user.displayName}</td>
                    <td className="p-3">{user.email}</td>
                    <td className="p-3">{user.roles.map(roleLabel).join(", ") || "Tanpa peran"}</td>
                    <td className="p-3">{statuses[user.status] ?? user.status}</td>
                    <td className="p-3">
                      {user.hasPassword ? "Kredensial tersimpan" : "Belum ada kata sandi"}
                    </td>
                    <td className="p-3">
                      {user.createdAt ? new Date(user.createdAt).toLocaleDateString("id-ID") : ""}
                    </td>
                    <td className="p-3">
                      <div className="flex flex-wrap gap-2">
                        <Button size="sm" variant="outline" onClick={() => setEditing(user.id)}>
                          Detail / Edit
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={
                            busy ||
                            user.id === actor ||
                            (!actorSuper &&
                              user.roles.some((role) => role === "superadmin" || role === "admin"))
                          }
                          onClick={() => void activate(user)}
                        >
                          {user.status === "active" ? "Nonaktifkan" : "Aktifkan"}
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
                {!query.data.items.length && (
                  <tr>
                    <td colSpan={7} className="p-5">
                      Tidak ada akun yang sesuai.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <div className="flex items-center justify-between gap-3">
            <Button variant="outline" disabled={page === 0} onClick={() => setPage(page - 1)}>
              Sebelumnya
            </Button>
            <span className="text-sm">
              {query.data.total} akun · halaman {page + 1}
            </span>
            <Button
              variant="outline"
              disabled={(page + 1) * 20 >= query.data.total}
              onClick={() => setPage(page + 1)}
            >
              Berikutnya
            </Button>
          </div>
        </>
      )}
      <Dialog
        open={editing !== null}
        onOpenChange={(open) => {
          if (!open) setEditing(null);
        }}
      >
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {editing === "new" ? "Tambah Pengguna" : "Detail dan Pengaturan Akun"}
            </DialogTitle>
            <DialogDescription>
              Peran platform terpisah dari keanggotaan organisasi. Perubahan otorisasi dan reset
              kata sandi mencabut sesi akun.
            </DialogDescription>
          </DialogHeader>
          {editing && (
            <UserEditor
              key={editing}
              id={editing}
              onSaved={() => void client.invalidateQueries({ queryKey: ["real-users"] })}
              onClose={() => setEditing(null)}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function UserEditor({
  id,
  onSaved,
  onClose,
}: {
  id: string;
  onSaved: () => void;
  onClose: () => void;
}) {
  const session = useGrazuSession();
  const client = useQueryClient();
  const fresh = id === "new";
  const detail = useQuery({
    queryKey: ["real-user-detail", session.data?.user.id, id],
    enabled: !fresh,
    queryFn: ({ signal }) => grazuRequest<User>(`/admin/users/${id}`, { signal }),
  });
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState("active");
  const [roles, setRoles] = useState<string[]>(["client"]);
  const [password, setPassword] = useState("");
  const [members, setMembers] = useState<Membership[]>([]);
  const [orgSearch, setOrgSearch] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const lock = useRef(false);
  const alive = useRef(true);
  const controller = useRef<AbortController | null>(null);
  const self = id === session.data?.user.id;
  const actorSuper = session.data?.roles?.includes("superadmin") === true;
  const protectedTarget =
    detail.data?.roles.some((role) => role === "superadmin" || role === "admin") === true;
  const canManageTarget = fresh || actorSuper || !protectedTarget;
  const roleChoices = actorSuper
    ? protectedTarget && detail.data?.roles.includes("superadmin")
      ? ["superadmin", "admin", "human_cs"]
      : ["superadmin", "admin", "human_cs", "client"]
    : protectedTarget
      ? [...new Set([...(detail.data?.roles ?? []), "human_cs", "client"])]
      : ["human_cs", "client"];
  const selectedRole = ["superadmin", "admin", "human_cs", "client"].find((role) => roles.includes(role));
  const membershipsAllowed = session.data?.permissions.includes("organizations.manage") === true;
  const organizations = useQuery({
    queryKey: ["identity-organizations", orgSearch],
    enabled: !fresh && membershipsAllowed,
    queryFn: ({ signal }) =>
      grazuRequest<{ items: { id: string; name: string; status: string }[] }>(
        `/admin/organizations?q=${encodeURIComponent(orgSearch)}&limit=100`,
        { signal },
      ),
  });
  useEffect(() => {
    if (detail.data) {
      setName(detail.data.displayName);
      setEmail(detail.data.email);
      setRoles(detail.data.roles);
      setStatus(detail.data.status);
      setMembers(detail.data.memberships ?? []);
    }
  }, [detail.data]);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      controller.current?.abort();
    };
  }, []);
  async function run(action: (signal: AbortSignal) => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setMessage("");
    controller.current = new AbortController();
    try {
      await action(controller.current.signal);
      onSaved();
      if (alive.current) {
        await client.invalidateQueries({ queryKey: ["real-user-detail"] });
        await client.invalidateQueries({ queryKey: ["grazu-session"] });
      }
    } catch (error) {
      if (alive.current) setMessage(error instanceof Error ? error.message : "Perubahan gagal.");
    } finally {
      lock.current = false;
      if (alive.current) {
        setBusy(false);
        setPassword("");
      }
    }
  }
  function save(event: FormEvent) {
    event.preventDefault();
    if (!canManageTarget) return;
    void run(async (signal) => {
      const body: Record<string, unknown> = { name, email };
      if (!fresh) {
        delete body["name"];
        delete body["email"];
        if (name !== detail.data?.displayName) body["name"] = name;
        if (email.trim().toLowerCase() !== detail.data?.email) body["email"] = email;
      }
      if (fresh) {
        body["password"] = password;
        body["roles"] = roles;
      } else {
        if (status !== detail.data?.status) body["status"] = status;
        if (JSON.stringify(roles) !== JSON.stringify(detail.data?.roles)) body["roles"] = roles;
      }
      if (!Object.keys(body).length) {
        setMessage("Tidak ada perubahan profil.");
        return;
      }
      await grazuRequest(fresh ? "/admin/users" : `/admin/users/${id}`, {
        method: fresh ? "POST" : "PATCH",
        body: JSON.stringify(body),
        signal,
      });
      if (alive.current) {
        if (fresh) onClose();
        else setMessage("Profil akun disimpan.");
      }
    });
  }
  if (!fresh && detail.isPending) return <FormSkeleton profile />;
  if (!fresh && detail.isError && !detail.data)
    return (
      <div role="alert">
        <p>{detail.error.message}</p>
        <Button variant="outline" className="mt-3" onClick={() => void detail.refetch()}>
          Coba lagi
        </Button>
      </div>
    );
  return (
    <div className="space-y-5">
      {message && (
        <p role="status" className="text-sm">
          {message}
        </p>
      )}
      <form onSubmit={save} className="grid gap-4">
        <label className="grid gap-2 text-sm">
          Nama lengkap
          <Input
            required
            maxLength={120}
            value={name}
            disabled={busy || !canManageTarget}
            onChange={(event) => setName(event.target.value)}
          />
        </label>
        <label className="grid gap-2 text-sm">
          Email
          <Input
            required
            type="email"
            value={email}
            disabled={busy || !canManageTarget}
            onChange={(event) => setEmail(event.target.value)}
          />
        </label>
        <fieldset disabled={busy || self || !canManageTarget} className="space-y-2">
          <legend className="text-sm">Peran platform</legend>
          {roleChoices.map((role) => (
            <label className="mr-4 inline-flex items-center gap-2 text-sm" key={role}>
              <input
                type="radio"
                name="platformRole"
                checked={selectedRole === role}
                onChange={() => setRoles([role])}
              />
              {roleLabel(role)}
            </label>
          ))}
        </fieldset>
        {self && (
          <p className="text-xs text-muted-foreground">
            {actorSuper
              ? "Anda tidak dapat mengubah peran Superadmin milik akun sendiri."
              : "Anda tidak dapat mengubah peran akun sendiri."}
          </p>
        )}
        {!canManageTarget && (
          <p className="text-xs text-muted-foreground">
            Hanya Superadmin dapat mengubah akun Admin atau Superadmin.
          </p>
        )}
        <label className="grid gap-2 text-sm">
          Status akun
          <select
            className="h-11 rounded-md border bg-background px-3"
            value={status}
            disabled={busy || fresh || self || !canManageTarget}
            onChange={(event) => setStatus(event.target.value)}
          >
            {Object.entries(statuses).map(([code, label]) => (
              <option key={code} value={code}>
                {label}
              </option>
            ))}
          </select>
        </label>
        {fresh && (
          <label className="grid gap-2 text-sm">
            Kata sandi awal (12–128 karakter)
            <Input
              type="password"
              required
              minLength={12}
              maxLength={128}
              autoComplete="new-password"
              value={password}
              disabled={busy}
              onChange={(event) => setPassword(event.target.value)}
            />
          </label>
        )}
        <Button disabled={busy || !roles.length || !canManageTarget} type="submit">
          {busy ? "Menyimpan…" : "Simpan Profil"}
        </Button>
      </form>
      {!fresh && (
        <>
          <p className="text-sm">
            Email: {detail.data?.emailVerified ? "Terverifikasi" : "Belum diverifikasi"}.
            Autentikasi: {detail.data?.hasPassword ? "Kredensial tersimpan" : "Belum tersedia"}.
          </p>
          <section className="space-y-3 border-t pt-4">
            <h2 className="font-medium">Keanggotaan Organisasi</h2>
            {members.map((membership, index) => (
              <div
                className="flex flex-wrap items-center gap-2 text-sm"
                key={membership.organizationId}
              >
                <span>{membership.name ?? membership.organizationId}</span>
                <select
                  aria-label="Peran keanggotaan"
                  className="h-10 rounded-md border bg-background px-2"
                  value={membership.role}
                  disabled={busy || !membershipsAllowed || !canManageTarget || self}
                  onChange={(event) =>
                    setMembers(
                      members.map((item, i) =>
                        i === index ? { ...item, role: event.target.value } : item,
                      ),
                    )
                  }
                >
                  {[
                    ...new Set(["member", "representative", "admin", "owner", membership.role]),
                  ].map((role) => (
                    <option key={role}>{role}</option>
                  ))}
                </select>
                <select
                  aria-label="Status keanggotaan"
                  className="h-10 rounded-md border bg-background px-2"
                  value={membership.status}
                  disabled={busy || !membershipsAllowed || !canManageTarget || self}
                  onChange={(event) =>
                    setMembers(
                      members.map((item, i) =>
                        i === index ? { ...item, status: event.target.value } : item,
                      ),
                    )
                  }
                >
                  <option value="active">Aktif</option>
                  <option value="inactive">Nonaktif</option>
                </select>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={busy || !membershipsAllowed || !canManageTarget || self}
                  onClick={() => setMembers(members.filter((_, i) => i !== index))}
                >
                  Lepaskan
                </Button>
              </div>
            ))}
            {membershipsAllowed && canManageTarget && !self && (
              <>
                <Input
                  aria-label="Cari organisasi database"
                  value={orgSearch}
                  placeholder="Cari organisasi yang sudah ada"
                  onChange={(event) => setOrgSearch(event.target.value)}
                />
                {organizations.isError ? (
                  <p role="alert">{organizations.error.message}</p>
                ) : (
                  <select
                    aria-label="Tambahkan keanggotaan"
                    value=""
                    disabled={busy || organizations.isPending}
                    className="h-11 w-full rounded-md border bg-background px-3"
                    onChange={(event) => {
                      const org = organizations.data?.items.find(
                        (org) => org.id === event.target.value,
                      );
                      if (org)
                        setMembers([
                          ...members,
                          {
                            organizationId: org.id,
                            name: org.name,
                            role: "member",
                            status: "active",
                          },
                        ]);
                    }}
                  >
                    <option value="">Pilih organisasi database</option>
                    {organizations.data?.items
                      .filter(
                        (org) =>
                          org.status === "active" &&
                          !members.some((member) => member.organizationId === org.id),
                      )
                      .map((org) => (
                        <option value={org.id} key={org.id}>
                          {org.name}
                        </option>
                      ))}
                  </select>
                )}
                <Button
                  variant="outline"
                  disabled={busy}
                  onClick={() =>
                    void run(async (signal) => {
                      await grazuRequest(`/admin/users/${id}/memberships`, {
                        method: "PUT",
                        signal,
                        body: JSON.stringify({
                          items: members.map(({ organizationId, role, status }) => ({
                            organizationId,
                            role,
                            status,
                          })),
                        }),
                      });
                      if (alive.current)
                        setMessage("Keanggotaan disimpan. Pengguna perlu masuk kembali.");
                    })
                  }
                >
                  Simpan Keanggotaan
                </Button>
              </>
            )}
          </section>
          {actorSuper && (
            <section className="space-y-3 border-t pt-4">
              <h2 className="font-medium">Reset Kata Sandi Administratif</h2>
              {self ? (
                <p className="text-sm">Gunakan Pengaturan Akun dengan kata sandi saat ini.</p>
              ) : (
                <>
                  <Input
                    type="password"
                    autoComplete="new-password"
                    placeholder="Kata sandi baru, 12–128 karakter"
                    minLength={12}
                    maxLength={128}
                    value={password}
                    disabled={busy}
                    onChange={(event) => setPassword(event.target.value)}
                  />
                  <Button
                    variant="outline"
                    disabled={busy || Array.from(password).length < 12}
                    onClick={() => {
                      if (window.confirm("Reset kata sandi dan cabut seluruh sesi akun ini?"))
                        void run(async (signal) => {
                          await grazuRequest(`/admin/users/${id}/password`, {
                            method: "POST",
                            signal,
                            body: JSON.stringify({ password }),
                          });
                          if (alive.current)
                            setMessage("Kata sandi diganti dan sesi lama dicabut.");
                        });
                    }}
                  >
                    Reset Kata Sandi dan Cabut Sesi
                  </Button>
                </>
              )}
            </section>
          )}
        </>
      )}
    </div>
  );
}
