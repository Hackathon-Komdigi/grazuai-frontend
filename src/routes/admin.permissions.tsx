import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { RealPermissions } from "@/components/grazu/real-permissions";
import { Lock } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
import { navigationGroups, pageHead } from "@/lib/grazu-navigation";
import {
  canAccessDemoRoute,
  criticalPermissions,
  demoRoleIds,
  demoRoles,
  grantActions,
  isDemoRole,
  permissionGroups,
  useGrants,
  type DemoRole,
} from "@/lib/demo-roles";

export const Route = createFileRoute("/admin/permissions")({
  head: () =>
    pageHead(
      "Peran & Izin",
      "Kelola izin platform untuk Admin, Operations, dan Perwakilan Organisasi.",
    ),
  component: RealPermissions,
});

const columns: [DemoRole, string][] = [
  ["superadmin", "Administrator Utama"],
  ["admin", "Operator Layanan"],
  ["client", "Perwakilan Organisasi"],
];

const groupLabels: Record<string, string> = {
  Platform: "Platform",
  "Use Cases": "Registrasi Use Case",
  "AI Security": "Keamanan AI",
  Compliance: "Tata Kelola & Kepatuhan",
  Consultation: "Layanan Konsultasi",
  Analytics: "Analitik & Kebijakan",
};

const lockedMessage = "Izin ini merupakan izin sistem dan tidak dapat diubah.";

function PermissionsPage() {
  const grants = useGrants();
  const [confirm, setConfirm] = useState(false);
  const [preview, setPreview] = useState<DemoRole>("client");
  const visible = navigationGroups
    .map((g) => ({
      label: g.label,
      items: g.items.filter((i) => canAccessDemoRoute(preview, i.path, grants)),
    }))
    .filter((g) => g.items.length);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Peran & Izin</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Atur izin bawaan setiap peran dan periksa menu yang dapat mereka akses.
          </p>
        </div>
        <Button variant="outline" className="min-h-11 sm:min-h-9" onClick={() => setConfirm(true)}>
          Kembalikan ke Default
        </Button>
      </div>
      <p role="note" className="rounded-md bg-muted/50 px-4 py-3 text-sm text-muted-foreground">
        Perubahan hanya tersimpan di peramban untuk kebutuhan simulasi.
      </p>

      <div className="grid min-w-0 gap-6 xl:grid-cols-[minmax(0,3fr)_minmax(16rem,1fr)]">
        <div className="min-w-0 overflow-x-auto rounded-lg border border-border bg-card">
          <table className="w-full min-w-[760px] table-fixed text-sm leading-6">
            <thead className="border-b border-border bg-muted/60 text-[13px] text-muted-foreground">
              <tr>
                <th scope="col" className="w-[46%] px-5 py-3.5 text-left font-semibold">
                  Izin Akses
                </th>
                {columns.map(([, label]) => (
                  <th
                    key={label}
                    scope="col"
                    className="w-[18%] px-4 py-3.5 text-center font-semibold"
                  >
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {permissionGroups.map((group) => [
                <tr key={group.label} className="border-y border-border bg-primary/5">
                  <th
                    scope="rowgroup"
                    colSpan={4}
                    className="px-5 py-3 text-left text-xs font-semibold tracking-[0.02em] text-primary"
                  >
                    {groupLabels[group.label] ?? group.label}
                  </th>
                </tr>,
                ...group.items.map((permission, index) => {
                  const critical = criticalPermissions.has(permission);
                  return (
                    <tr
                      key={permission}
                      className={`${index % 2 ? "bg-muted/35" : "bg-card"} min-h-12 border-b border-border/70 transition-colors duration-150 hover:bg-accent`}
                    >
                      <td className="px-5 py-3 align-middle font-normal text-foreground">
                        <span className="inline-flex items-center gap-2">
                          {permission}
                          {critical && (
                            <span title={lockedMessage} aria-label={lockedMessage}>
                              <Lock size={14} className="text-muted-foreground" aria-hidden />
                            </span>
                          )}
                        </span>
                      </td>
                      {columns.map(([role, label]) => {
                        const locked = role === "superadmin" || critical;
                        return (
                          <td key={role} className="px-4 py-3 align-middle">
                            <span
                              className="flex min-h-11 min-w-11 items-center justify-center sm:min-h-6 sm:min-w-0"
                              title={locked ? lockedMessage : undefined}
                            >
                              <Checkbox
                                aria-label={`${permission} untuk ${label}`}
                                checked={grants[role].has(permission)}
                                disabled={locked}
                                onCheckedChange={() => grantActions.toggle(role, permission)}
                              />
                            </span>
                          </td>
                        );
                      })}
                    </tr>
                  );
                }),
              ])}
            </tbody>
          </table>
        </div>

        <aside className="h-fit min-w-0 rounded-lg border border-border bg-card p-5">
          <h2 className="text-base font-semibold">Pratinjau navigasi</h2>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">
            Menu yang terlihat untuk peran berdasarkan izin saat ini.
          </p>
          <Select
            value={preview}
            onValueChange={(value) => {
              if (isDemoRole(value)) setPreview(value);
            }}
          >
            <SelectTrigger aria-label="Pratinjau peran" className="mt-4 min-h-11 w-full sm:min-h-9">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {demoRoleIds.map((id) => (
                <SelectItem key={id} value={id}>
                  {demoRoles[id].label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <div className="mt-5 divide-y divide-border">
            {visible.map((group) => (
              <div key={group.label} className="py-3 first:pt-0 last:pb-0">
                <p className="text-xs font-semibold tracking-[0.02em] text-muted-foreground">
                  {group.label}
                </p>
                <ul className="mt-2 space-y-1.5 text-sm leading-6 text-foreground">
                  {group.items.map((item) => (
                    <li key={item.path}>{item.title}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </aside>
      </div>

      <AlertDialog open={confirm} onOpenChange={setConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Kembalikan izin ke default?</AlertDialogTitle>
            <AlertDialogDescription>
              Semua perubahan izin demo akan dikembalikan ke pengaturan awal setiap peran.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                grantActions.reset();
                toast.success("Izin dikembalikan ke default.");
              }}
            >
              Kembalikan
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
