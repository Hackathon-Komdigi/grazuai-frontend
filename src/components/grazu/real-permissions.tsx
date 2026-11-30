import { useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { grazuRequest, useGrazuSession } from "@/lib/grazu-api";
import { accountRoleLabels } from "@/lib/real-access";
import { RefreshNotice, TableSkeleton } from "./loading";

type Matrix = {
  roles: { code: string; name: string }[];
  permissions: { code: string; description: string; critical: boolean }[];
  grants: Record<string, string[]>;
  allowedGrants: Record<string, string[]>;
};
export function RealPermissions() {
  const session = useGrazuSession();
  const client = useQueryClient();
  const query = useQuery({
    queryKey: ["real-permissions", session.data?.user.id],
    queryFn: ({ signal }) => grazuRequest<Matrix>("/admin/permissions", { signal }),
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const lock = useRef(false);
  async function toggle(role: string, permission: string, checked: boolean) {
    if (lock.current || !query.data) return;
    lock.current = true;
    setBusy(true);
    setError("");
    const grants = new Set(query.data.grants[role] ?? []);
    if (checked) grants.add(permission);
    else grants.delete(permission);
    try {
      await grazuRequest(`/admin/permissions/${role}`, {
        method: "PUT",
        body: JSON.stringify({ permissions: [...grants] }),
      });
      await client.invalidateQueries({ queryKey: ["real-permissions"] });
    } catch (error) {
      setError(error instanceof Error ? error.message : "Izin belum dapat disimpan.");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  if (query.isPending) return <TableSkeleton heading label="Memuat izin database…" />;
  if (query.isError && !query.data)
    return (
      <div role="alert">
        <p>{query.error.message}</p>
        <button type="button" className="mt-3 underline" onClick={() => void query.refetch()}>
          Coba lagi
        </button>
      </div>
    );
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-semibold">Peran &amp; Izin</h1>
      <p className="text-sm text-muted-foreground">
        Izin berasal dari database. Perubahan mencabut sesi peran terkait; pengguna perlu masuk
        kembali. Peran Superadmin dan izin kritis dilindungi.
      </p>
      {error && <p role="alert">{error}</p>}
      <RefreshNotice
        fetching={query.isFetching}
        error={query.error}
        retry={() => void query.refetch()}
      />
      <div className="overflow-x-auto rounded-md border">
        <table className="w-full text-left text-sm">
          <thead>
            <tr>
              <th className="p-3">Izin</th>
              {query.data.roles.map((role) => (
                <th className="p-3" key={role.code}>
                  {accountRoleLabels[role.code as keyof typeof accountRoleLabels] ?? role.name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {query.data.permissions.map((permission) => (
              <tr key={permission.code} className="border-t">
                <td className="p-3">{permission.code}</td>
                {query.data.roles.map((role) => (
                  <td className="p-3" key={role.code}>
                    <input
                      type="checkbox"
                      aria-label={`${role.code} ${permission.code}`}
                      checked={query.data.grants[role.code]?.includes(permission.code) ?? false}
                      disabled={
                        busy ||
                        role.code === "superadmin" ||
                        permission.critical ||
                        !query.data.allowedGrants[role.code]?.includes(permission.code)
                      }
                      onChange={(event) =>
                        void toggle(role.code, permission.code, event.target.checked)
                      }
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
