import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  addOrganizationMembers,
  changeOrganizationMemberRole,
  eligibleOrganizationUsers,
  revokeOrganizationMember,
  type EligibleOrganizationUser,
  type OrganizationMember,
} from "@/lib/organization-api";

const adminRoles = new Set(["organization_admin", "owner", "admin"]);
type Role = "organization_admin" | "organization_member";
type PendingAction = { user: OrganizationMember; action: "demote" | "revoke" } | null;

export function OrganizationMemberManager({
  organizationId,
  members,
  platform,
  onChanged,
}: {
  organizationId: string;
  members: OrganizationMember[];
  platform: boolean;
  onChanged: () => Promise<void>;
}) {
  const client = useQueryClient();
  const [mode, setMode] = useState<Role | null>(null);
  const [focused, setFocused] = useState(false);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<EligibleOrganizationUser[]>([]);
  const [pending, setPending] = useState<PendingAction>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const users = useQuery({
    queryKey: ["organization-eligible-users", organizationId, query],
    queryFn: ({ signal }) => eligibleOrganizationUsers(organizationId, query, signal),
    enabled: Boolean(mode && focused),
    retry: false,
  });
  const activeAdmins = members.filter(
    (member) => member.status === "active" && adminRoles.has(member.membershipRole),
  ).length;
  const available =
    users.data?.items.filter((user) => !selected.some((item) => item.id === user.id)) ?? [];
  async function refresh() {
    await Promise.all([
      onChanged(),
      client.invalidateQueries({ queryKey: ["organization-summary"] }),
      client.invalidateQueries({ queryKey: ["organization-eligible-users", organizationId] }),
    ]);
  }
  async function add() {
    if (!mode || !selected.length || busy) return;
    setBusy(true);
    setError("");
    try {
      await addOrganizationMembers(
        organizationId,
        selected.map((user) => user.id),
        mode,
      );
      await refresh();
      setMessage(
        mode === "organization_admin" ? "Administrator ditambahkan." : "Anggota ditambahkan.",
      );
      setSelected([]);
      setQuery("");
      setMode(null);
      setFocused(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Keanggotaan belum dapat disimpan.");
    } finally {
      setBusy(false);
    }
  }
  async function promote(member: OrganizationMember) {
    if (!platform || busy) return;
    setBusy(true);
    setError("");
    try {
      await changeOrganizationMemberRole(organizationId, member.userId, "organization_admin");
      await refresh();
      setMessage("Peran administrator disimpan.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Peran belum dapat diubah.");
    } finally {
      setBusy(false);
    }
  }
  async function confirm() {
    if (!pending || busy) return;
    setBusy(true);
    setError("");
    try {
      if (pending.action === "demote") {
        await changeOrganizationMemberRole(
          organizationId,
          pending.user.userId,
          "organization_member",
        );
        setMessage("Peran anggota disimpan.");
      } else {
        await revokeOrganizationMember(organizationId, pending.user.userId);
        setMessage("Keanggotaan dinonaktifkan.");
      }
      await refresh();
      setPending(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Keanggotaan belum dapat diubah.");
      setPending(null);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          size="sm"
          variant={mode === "organization_member" ? "default" : "outline"}
          onClick={() => {
            setMode("organization_member");
            setSelected([]);
            setError("");
          }}
        >
          Tambah Anggota
        </Button>
        {platform && (
          <Button
            type="button"
            size="sm"
            variant={mode === "organization_admin" ? "default" : "outline"}
            onClick={() => {
              setMode("organization_admin");
              setSelected([]);
              setError("");
            }}
          >
            Tambah Admin Organisasi
          </Button>
        )}
      </div>
      {mode && (
        <div className="space-y-3 rounded-md border bg-muted/20 p-4">
          <label htmlFor={`member-search-${organizationId}`} className="text-sm font-medium">
            Cari pengguna berdasarkan nama atau email
          </label>
          <Input
            id={`member-search-${organizationId}`}
            value={query}
            onFocus={() => setFocused(true)}
            onChange={(event) => {
              setQuery(event.target.value);
              setFocused(true);
            }}
            placeholder="Nama atau email"
            autoComplete="off"
          />
          {focused && (
            <div
              className="max-h-48 overflow-y-auto rounded-md border bg-background"
              role="listbox"
              aria-label="Pengguna yang dapat ditambahkan"
            >
              {users.isPending ? (
                <p className="p-3 text-sm" role="status">
                  Memuat pengguna…
                </p>
              ) : users.isError ? (
                <p className="p-3 text-sm" role="alert">
                  Pengguna belum dapat dimuat.{" "}
                  <Button
                    type="button"
                    variant="link"
                    size="sm"
                    onClick={() => void users.refetch()}
                  >
                    Coba lagi
                  </Button>
                </p>
              ) : available.length === 0 ? (
                <p className="p-3 text-sm text-muted-foreground">Tidak ada pengguna yang cocok.</p>
              ) : (
                available.map((user) => (
                  <button
                    type="button"
                    role="option"
                    aria-selected={false}
                    key={user.id}
                    className="block w-full border-b px-3 py-2 text-left text-sm last:border-0 hover:bg-accent focus-visible:bg-accent"
                    onClick={() => {
                      setSelected([...selected, user]);
                      setFocused(false);
                      setQuery("");
                    }}
                  >
                    <span className="block font-medium">{user.displayName}</span>
                    <span className="text-xs text-muted-foreground">{user.email}</span>
                  </button>
                ))
              )}
            </div>
          )}
          {selected.length > 0 && (
            <div className="flex flex-wrap gap-2" aria-label="Pengguna terpilih">
              {selected.map((user) => (
                <span
                  key={user.id}
                  className="inline-flex items-center gap-1 rounded-full border bg-background px-2.5 py-1 text-xs"
                >
                  {user.displayName}{" "}
                  <button
                    type="button"
                    aria-label={`Hapus ${user.displayName}`}
                    className="rounded px-1 hover:bg-accent"
                    onClick={() => setSelected(selected.filter((item) => item.id !== user.id))}
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              disabled={busy || selected.length === 0}
              onClick={() => void add()}
            >
              {busy
                ? "Menyimpan…"
                : `Tambahkan ${selected.length} ${mode === "organization_admin" ? "Admin" : "Anggota"}`}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => {
                setMode(null);
                setSelected([]);
                setFocused(false);
              }}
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
      {message && (
        <p role="status" className="text-sm text-primary">
          {message}
        </p>
      )}
      <div className="overflow-x-auto rounded-md border">
        <table className="w-full min-w-[560px] text-left text-sm">
          <thead className="bg-muted/40 text-xs text-muted-foreground">
            <tr>
              <th className="px-3 py-2">Pengguna</th>
              <th className="px-3 py-2">Peran</th>
              <th className="px-3 py-2">Status</th>
              <th className="px-3 py-2">Bergabung</th>
              {platform && <th className="px-3 py-2 text-right">Tindakan</th>}
            </tr>
          </thead>
          <tbody>
            {members.map((member) => {
              const isAdmin = adminRoles.has(member.membershipRole);
              const lastAdmin = isAdmin && member.status === "active" && activeAdmins <= 1;
              return (
                <tr key={member.userId} className="border-t align-top">
                  <td className="px-3 py-3">
                    <span className="block font-medium">{member.displayName}</span>
                    <span className="break-all text-xs text-muted-foreground">
                      {member.email || "—"}
                    </span>
                  </td>
                  <td className="px-3 py-3">{isAdmin ? "Admin Organisasi" : "Anggota"}</td>
                  <td className="px-3 py-3">{member.status === "active" ? "Aktif" : "Nonaktif"}</td>
                  <td className="px-3 py-3">
                    {member.joinedAt ? new Date(member.joinedAt).toLocaleDateString("id-ID") : "—"}
                  </td>
                  {platform && (
                    <td className="px-3 py-3 text-right">
                      {member.status === "active" && (
                        <div className="flex justify-end gap-1">
                          {isAdmin ? (
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              disabled={lastAdmin || busy}
                              title={
                                lastAdmin
                                  ? "Admin organisasi terakhir tidak dapat diturunkan"
                                  : undefined
                              }
                              onClick={() => setPending({ user: member, action: "demote" })}
                            >
                              Jadikan Anggota
                            </Button>
                          ) : (
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              disabled={busy}
                              onClick={() => void promote(member)}
                            >
                              Jadikan Admin
                            </Button>
                          )}
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            disabled={lastAdmin || busy}
                            title={
                              lastAdmin
                                ? "Admin organisasi terakhir tidak dapat dihapus"
                                : undefined
                            }
                            onClick={() => setPending({ user: member, action: "revoke" })}
                          >
                            Nonaktifkan
                          </Button>
                        </div>
                      )}
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
        {members.length === 0 && (
          <p className="p-4 text-sm text-muted-foreground">Belum ada anggota.</p>
        )}
      </div>
      <AlertDialog
        open={pending !== null}
        onOpenChange={(open) => {
          if (!open) setPending(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {pending?.action === "revoke"
                ? "Nonaktifkan keanggotaan?"
                : "Ubah menjadi anggota biasa?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              Perubahan akses {pending?.user.displayName} akan berlaku setelah disimpan.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction
              disabled={busy}
              onClick={(event) => {
                event.preventDefault();
                void confirm();
              }}
            >
              Konfirmasi
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
