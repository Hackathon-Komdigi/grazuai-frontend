import { useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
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
import { GrazuApiError, useGrazuSession } from "@/lib/grazu-api";
import { adjustOrganizationAICredit } from "@/lib/ai-credits-api";
import { OrganizationFormFields } from "./organization-form-fields";
import { OrganizationMemberManager } from "./organization-member-manager";
import {
  emptyOrganizationForm,
  validateOrganizationForm,
  type OrganizationFormValues,
} from "@/lib/organization-form-api";
import { reviewOrganizationJoinRequest } from "@/lib/organization-api";
import {
  adminOrganizationMembers,
  adminOrganizationRequests,
  adminOrganizationReviews,
  adminOrganizationUseCases,
  assignInitialAdmin,
  createAdminOrganization,
  listAdminOrganizations,
  patchAdminOrganization,
  searchEligibleOrganizationAdmins,
  type AdminOrganization,
  type AdminOrganizationPatch,
  type EligibleUser,
  type VerificationStatus,
} from "@/lib/admin-organizations-api";

const verificationLabels: Record<VerificationStatus | "unrecorded", string> = {
  pending: "Menunggu Verifikasi",
  verified: "Terverifikasi",
  needs_revision: "Perlu Perbaikan",
  rejected: "Ditolak",
  unrecorded: "Belum tercatat",
};
const verificationOrder = [
  "pending",
  "needs_revision",
  "verified",
  "rejected",
  "unrecorded",
] as const;
const verificationTabs: readonly (VerificationStatus | "unrecorded" | "all")[] = [
  "all",
  ...verificationOrder,
];
function verificationName(status: VerificationStatus | null) {
  return verificationLabels[status ?? "unrecorded"];
}
function eligibleRole(user: EligibleUser) {
  return user.status === "active" && user.roles.length > 0 && !user.roles.includes("guest");
}
function EligibleAdminPicker({
  value,
  onChange,
}: {
  value: EligibleUser | null;
  onChange: (user: EligibleUser) => void;
}) {
  const [q, setQ] = useState("");
  const users = useQuery({
    queryKey: ["eligible-organization-admins", q],
    queryFn: ({ signal }) => searchEligibleOrganizationAdmins(q, signal),
    retry: false,
  });
  return (
    <div className="space-y-2">
      <Label htmlFor="organization-admin-search">
        Admin Organisasi <span className="text-destructive">*</span>
      </Label>
      <Input
        id="organization-admin-search"
        value={q}
        onChange={(event) => setQ(event.target.value)}
        placeholder="Cari nama atau email pengguna"
        autoComplete="off"
      />
      {value && (
        <p className="rounded-md border border-primary/30 bg-accent px-3 py-2 text-sm">
          Dipilih: {value.displayName} · {value.email}
        </p>
      )}
      {users.isPending ? (
        <p role="status" className="text-sm text-muted-foreground">
          Memuat pengguna…
        </p>
      ) : users.isError ? (
        <div role="alert" className="text-sm">
          Pengguna belum dapat dimuat.{" "}
          <Button type="button" size="sm" variant="link" onClick={() => void users.refetch()}>
            Coba lagi
          </Button>
        </div>
      ) : (
        <div
          role="listbox"
          aria-label="Pilih admin organisasi"
          className="max-h-44 overflow-y-auto rounded-md border"
        >
          {users.data.items.filter(eligibleRole).length === 0 ? (
            <p className="p-3 text-sm text-muted-foreground">
              Tidak ada pengguna yang memenuhi syarat.
            </p>
          ) : (
            users.data.items.filter(eligibleRole).map((user) => (
              <button
                type="button"
                role="option"
                aria-selected={value?.id === user.id}
                key={user.id}
                onClick={() => onChange(user)}
                className="block w-full border-b px-3 py-2 text-left text-sm last:border-0 hover:bg-accent focus-visible:bg-accent focus-visible:outline-none"
              >
                <span className="block font-medium">{user.displayName}</span>
                <span className="block break-all text-xs text-muted-foreground">{user.email}</span>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}
function InitialAdminMultiPicker({
  selected,
  onChange,
}: {
  selected: EligibleUser[];
  onChange: (users: EligibleUser[]) => void;
}) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const users = useQuery({
    queryKey: ["eligible-organization-admins", query],
    enabled: open || query.length > 0,
    queryFn: ({ signal }) => searchEligibleOrganizationAdmins(query, signal),
    retry: false,
  });
  return (
    <div className="space-y-2">
      <Label htmlFor="organization-admin-search">Admin Organisasi *</Label>
      <div className="relative">
        <Input
          id="organization-admin-search"
          value={query}
          onFocus={() => setOpen(true)}
          onBlur={() => window.setTimeout(() => setOpen(false), 150)}
          onChange={(event) => {
            setQuery(event.target.value);
            setOpen(true);
          }}
          placeholder="Cari nama atau email pengguna"
          autoComplete="off"
        />
        {open && (
          <div
            role="listbox"
            aria-label="Pilih admin organisasi"
            className="absolute z-50 mt-1 max-h-48 w-full overflow-y-auto rounded-md border bg-popover shadow-md"
          >
            {users.isPending ? (
              <p role="status" className="p-3 text-sm">
                Memuat pengguna…
              </p>
            ) : users.isError ? (
              <p role="alert" className="p-3 text-sm">
                Pengguna belum dapat dimuat.{" "}
                <Button
                  type="button"
                  variant="link"
                  size="sm"
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => void users.refetch()}
                >
                  Coba lagi
                </Button>
              </p>
            ) : users.data.items.filter(
                (user) => eligibleRole(user) && !selected.some((item) => item.id === user.id),
              ).length === 0 ? (
              <p className="p-3 text-sm text-muted-foreground">Tidak ada pengguna yang cocok.</p>
            ) : (
              users.data.items
                .filter(
                  (user) => eligibleRole(user) && !selected.some((item) => item.id === user.id),
                )
                .map((user) => (
                  <button
                    type="button"
                    role="option"
                    aria-selected={false}
                    key={user.id}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => {
                      onChange([...selected, user]);
                      setQuery("");
                      setOpen(false);
                    }}
                    className="block w-full border-b px-3 py-2 text-left text-sm last:border-0 hover:bg-accent focus-visible:bg-accent"
                  >
                    <span className="block font-medium">{user.displayName}</span>
                    <span className="text-xs text-muted-foreground">{user.email}</span>
                  </button>
                ))
            )}
          </div>
        )}
      </div>
      {selected.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {selected.map((user) => (
            <span
              key={user.id}
              className="inline-flex max-w-full items-center gap-2 rounded-md border bg-muted px-2 py-1 text-xs"
            >
              <span className="truncate">
                {user.displayName} · {user.email}
              </span>
              <button
                type="button"
                aria-label={`Hapus ${user.displayName}`}
                onClick={() => onChange(selected.filter((item) => item.id !== user.id))}
                className="rounded px-1 hover:bg-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                ×
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
function OrganizationForm({
  open,
  onOpenChange,
  editing,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editing: AdminOrganization | null;
  onSaved: () => Promise<void>;
}) {
  const [form, setForm] = useState<OrganizationFormValues>(
    editing
      ? {
          name: editing.name,
          type: editing.type,
          sector: editing.sector ?? "",
          province: editing.province ?? "",
          city: editing.city ?? "",
          district: editing.district ?? "",
          village: editing.village ?? "",
          provinceCode: editing.provinceCode,
          cityCode: editing.cityCode,
          districtCode: editing.districtCode,
          villageCode: editing.villageCode,
          address: editing.address ?? "",
          contactEmail: editing.contactEmail ?? "",
          contactPhone: editing.contactPhone ?? "",
          website: editing.website ?? "",
        }
      : emptyOrganizationForm,
  );
  const [admins, setAdmins] = useState<EligibleUser[]>([]);
  const [status, setStatus] = useState<"active" | "inactive">(editing?.status ?? "active");
  const [verification, setVerification] = useState<VerificationStatus | null>(
    editing?.verificationStatus ?? null,
  );
  const [reviewNote, setReviewNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const regionChanged =
    Boolean(editing) &&
    ["provinceCode", "cityCode", "districtCode", "villageCode"].some(
      (key) =>
        form[key as keyof OrganizationFormValues] !== editing?.[key as keyof AdminOrganization],
    );
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const validation = validateOrganizationForm(form, !editing || regionChanged);
    if (validation) {
      setError(validation);
      return;
    }
    if (!editing && admins.length === 0) {
      setError("Pilih setidaknya satu Admin Organisasi.");
      return;
    }
    if (
      editing &&
      verification !== editing.verificationStatus &&
      (verification === "needs_revision" || verification === "rejected") &&
      !reviewNote.trim()
    ) {
      setError("Catatan reviewer wajib diisi untuk keputusan ini.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const values = {
        ...form,
        name: form.name.trim(),
        type: form.type.trim(),
        sector: form.sector.trim(),
        address: form.address.trim(),
        contactEmail: form.contactEmail.trim(),
        contactPhone: form.contactPhone.trim(),
        website: form.website.trim(),
      };
      if (editing) {
        const patch: AdminOrganizationPatch = { ...values, status };
        if (!regionChanged) {
          for (const key of [
            "province",
            "city",
            "district",
            "village",
            "provinceCode",
            "cityCode",
            "districtCode",
            "villageCode",
          ] as const)
            delete patch[key];
        }
        if (verification && verification !== editing.verificationStatus) {
          patch.verificationStatus = verification;
          patch.reviewNote = reviewNote.trim();
        }
        await patchAdminOrganization(editing.id, patch);
      } else
        await createAdminOrganization({
          ...values,
          initialAdminUserIds: admins.map((user) => user.id),
        });
      await onSaved();
      onOpenChange(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Organisasi belum dapat disimpan.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[90dvh] flex-col gap-0 overflow-hidden p-0 sm:max-w-3xl">
        <DialogHeader className="shrink-0 border-b px-5 py-4 text-left sm:px-6">
          <DialogTitle>{editing ? "Edit Organisasi" : "Tambah Organisasi"}</DialogTitle>
          <DialogDescription>
            {editing
              ? `ID ${editing.id} tetap dipertahankan.`
              : "Organisasi dan admin awal disimpan bersama dalam satu transaksi."}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={(event) => void submit(event)} className="flex min-h-0 flex-1 flex-col">
          <div className="min-h-0 flex-1 space-y-7 overflow-y-auto overscroll-contain px-5 py-5 sm:px-6">
            <OrganizationFormFields
              value={form}
              onChange={setForm}
              legacyRegion={Boolean(
                editing &&
                (!editing.provinceCode ||
                  !editing.cityCode ||
                  !editing.districtCode ||
                  !editing.villageCode),
              )}
            />
            <fieldset className="space-y-4">
              <legend className="text-sm font-semibold">Keanggotaan Awal</legend>
              {editing ? (
                <p className="text-sm text-muted-foreground">
                  Admin organisasi dikelola melalui detail keanggotaan.
                </p>
              ) : (
                <InitialAdminMultiPicker selected={admins} onChange={setAdmins} />
              )}
            </fieldset>
            <fieldset className="space-y-4">
              <legend className="text-sm font-semibold">Administrasi</legend>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="admin-org-status">Status Organisasi</Label>
                  <select
                    id="admin-org-status"
                    className="h-10 w-full rounded-md border bg-background px-3 text-sm"
                    value={status}
                    onChange={(event) => setStatus(event.target.value as "active" | "inactive")}
                    disabled={!editing}
                  >
                    <option value="active">Aktif</option>
                    <option value="inactive">Nonaktif</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="admin-org-verification">Status Verifikasi</Label>
                  <select
                    id="admin-org-verification"
                    className="h-10 w-full rounded-md border bg-background px-3 text-sm"
                    value={verification ?? "pending"}
                    onChange={(event) => setVerification(event.target.value as VerificationStatus)}
                    disabled={!editing}
                  >
                    <option value="pending">Menunggu Verifikasi</option>
                    <option value="verified">Terverifikasi</option>
                    <option value="needs_revision">Perlu Perbaikan</option>
                    <option value="rejected">Ditolak</option>
                  </select>
                </div>
              </div>
              {editing && verification !== editing.verificationStatus && (
                <div className="space-y-1.5">
                  <Label htmlFor="admin-org-review-note">
                    Catatan reviewer{" "}
                    {verification === "needs_revision" || verification === "rejected" ? "*" : ""}
                  </Label>
                  <Textarea
                    id="admin-org-review-note"
                    value={reviewNote}
                    onChange={(event) => setReviewNote(event.target.value)}
                    rows={3}
                    maxLength={2000}
                  />
                </div>
              )}
            </fieldset>
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
          </div>
          <DialogFooter className="shrink-0 border-t bg-card px-5 py-4 sm:px-6">
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => onOpenChange(false)}
            >
              Batal
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? "Menyimpan…" : editing ? "Simpan Perubahan" : "Tambah Organisasi"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
function OrganizationDetail({
  organization,
  onClose,
  onEdit,
  onSaved,
  onChanged,
}: {
  organization: AdminOrganization;
  onClose: () => void;
  onEdit: () => void;
  onSaved: () => Promise<void>;
  onChanged: (changed: Partial<AdminOrganization>) => void;
}) {
  const client = useQueryClient();
  const id = organization.id;
  const members = useQuery({
    queryKey: ["admin-org-members", id],
    queryFn: ({ signal }) => adminOrganizationMembers(id, signal),
    retry: false,
  });
  const requests = useQuery({
    queryKey: ["admin-org-requests", id],
    queryFn: ({ signal }) => adminOrganizationRequests(id, signal),
    retry: false,
  });
  const reviews = useQuery({
    queryKey: ["admin-org-reviews", id],
    queryFn: ({ signal }) => adminOrganizationReviews(id, signal),
    retry: false,
  });
  const products = useQuery({
    queryKey: ["admin-org-products", id],
    queryFn: ({ signal }) => adminOrganizationUseCases(id, signal),
    retry: false,
  });
  const [reviewStatus, setReviewStatus] = useState<VerificationStatus | null>(null);
  const [reviewNote, setReviewNote] = useState("");
  const [assigning, setAssigning] = useState(false);
  const [selectedAdmin, setSelectedAdmin] = useState<EligibleUser | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const activeMembers = members.data?.items.filter((member) => member.status === "active") ?? [];
  const admins = activeMembers.filter((member) =>
    ["organization_admin", "owner", "admin"].includes(member.membershipRole),
  );
  const pending = requests.data?.items.filter((request) => request.status === "pending") ?? [];
  async function refresh() {
    await Promise.all([
      onSaved(),
      client.invalidateQueries({ queryKey: ["admin-org-members", id] }),
      client.invalidateQueries({ queryKey: ["admin-org-requests", id] }),
      client.invalidateQueries({ queryKey: ["admin-org-reviews", id] }),
    ]);
  }
  async function changeStatus(next: "active" | "inactive") {
    setBusy(true);
    setError("");
    try {
      const changed = await patchAdminOrganization(id, { status: next });
      onChanged(changed);
      await refresh();
      setMessage(next === "active" ? "Organisasi diaktifkan." : "Organisasi dinonaktifkan.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Status belum dapat diubah.");
    } finally {
      setBusy(false);
    }
  }
  async function decide() {
    if (!reviewStatus) return;
    if (["needs_revision", "rejected"].includes(reviewStatus) && !reviewNote.trim()) {
      setError("Catatan reviewer wajib diisi.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const changed = await patchAdminOrganization(id, {
        verificationStatus: reviewStatus,
        reviewNote: reviewNote.trim(),
      });
      onChanged(changed);
      await refresh();
      setMessage("Status verifikasi disimpan.");
      setReviewStatus(null);
      setReviewNote("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Verifikasi belum dapat disimpan.");
    } finally {
      setBusy(false);
    }
  }
  async function assign() {
    if (!selectedAdmin) return;
    setBusy(true);
    setError("");
    try {
      await assignInitialAdmin(id, selectedAdmin.id);
      await refresh();
      setMessage("Admin organisasi awal ditetapkan.");
      setAssigning(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Admin awal belum dapat ditetapkan.");
    } finally {
      setBusy(false);
    }
  }
  async function reviewRequest(requestId: string, action: "approve" | "reject") {
    setBusy(true);
    setError("");
    try {
      await reviewOrganizationJoinRequest(id, requestId, action);
      await refresh();
      setMessage(action === "approve" ? "Keanggotaan disetujui." : "Permintaan ditolak.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Permintaan belum dapat diproses.");
    } finally {
      setBusy(false);
    }
  }
  const fields = [
    ["ID", id],
    ["Jenis", organization.type],
    ["Sektor", organization.sector],
    ["Provinsi", organization.province],
    ["Kabupaten/Kota", organization.city],
    ["Kecamatan", organization.district],
    ["Kelurahan/Desa", organization.village],
    ["Alamat", organization.address],
    ["Email", organization.contactEmail],
    ["Telepon", organization.contactPhone],
    ["Website", organization.website],
  ];
  return (
    <Sheet
      open
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <SheetContent className="w-full overflow-y-auto sm:max-w-lg">
        <SheetHeader>
          <SheetTitle>{organization.name}</SheetTitle>
          <SheetDescription>
            {organization.type} · {organization.sector || "Sektor belum diisi"} ·{" "}
            {organization.province || "Wilayah belum diisi"}
          </SheetDescription>
        </SheetHeader>
        <Button size="sm" variant="outline" className="mt-4" onClick={onEdit}>
          <Pencil size={14} /> Edit Organisasi
        </Button>
        <div className="mt-6 space-y-6 text-sm">
          <section>
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Informasi organisasi
            </h3>
            <dl className="grid grid-cols-[7rem_minmax(0,1fr)] gap-x-2 gap-y-1">
              {fields.map(([label, value]) => (
                <div key={label} className="contents">
                  <dt className="text-muted-foreground">{label}</dt>
                  <dd className="break-words">{value || "—"}</dd>
                </div>
              ))}
            </dl>
          </section>
          <section>
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Status verifikasi
            </h3>
            <p>
              {verificationName(organization.verificationStatus)} ·{" "}
              {organization.status === "active" ? "Aktif" : "Nonaktif"}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {(["verified", "needs_revision", "rejected", "pending"] as VerificationStatus[])
                .filter((item) => item !== organization.verificationStatus)
                .map((item) => (
                  <Button
                    type="button"
                    key={item}
                    size="sm"
                    variant={item === "verified" ? "default" : "outline"}
                    disabled={busy}
                    onClick={() => setReviewStatus(item)}
                  >
                    {verificationLabels[item]}
                  </Button>
                ))}
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={() =>
                  void changeStatus(organization.status === "active" ? "inactive" : "active")
                }
              >
                {organization.status === "active" ? "Nonaktifkan" : "Aktifkan"}
              </Button>
            </div>
          </section>
          <section>
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Admin Organisasi ({members.isSuccess ? admins.length : organization.adminCount})
            </h3>
            {members.isPending ? (
              <p role="status">Memuat anggota…</p>
            ) : members.isError ? (
              <div role="alert">
                Admin belum dapat dimuat.{" "}
                <Button
                  type="button"
                  size="sm"
                  variant="link"
                  onClick={() => void members.refetch()}
                >
                  Coba lagi
                </Button>
              </div>
            ) : admins.length ? (
              <ul className="space-y-1">
                {admins.map((member) => (
                  <li key={member.userId}>{member.displayName}</li>
                ))}
              </ul>
            ) : (
              <p className="text-muted-foreground">Belum ada admin aktif.</p>
            )}
            {members.isSuccess && admins.length === 0 && (
              <div className="mt-3 space-y-3">
                {assigning ? (
                  <>
                    <EligibleAdminPicker value={selectedAdmin} onChange={setSelectedAdmin} />
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        disabled={!selectedAdmin || busy}
                        onClick={() => void assign()}
                      >
                        Tetapkan Admin Awal
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => setAssigning(false)}>
                        Batal
                      </Button>
                    </div>
                  </>
                ) : (
                  <Button size="sm" variant="outline" onClick={() => setAssigning(true)}>
                    Tetapkan Admin Awal
                  </Button>
                )}
              </div>
            )}
          </section>
          <section>
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Keanggotaan ({members.isSuccess ? activeMembers.length : organization.memberCount} aktif)
            </h3>
            {members.isPending ? (
              <p role="status">Memuat anggota…</p>
            ) : members.isError ? (
              <p role="alert">Daftar anggota belum tersedia.</p>
            ) : (
              <OrganizationMemberManager
                organizationId={id}
                members={members.data.items}
                platform
                onChanged={refresh}
              />
            )}
          </section>
          <section>
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Permintaan Keanggotaan (
              {requests.isSuccess ? pending.length : organization.pendingJoinRequestCount})
            </h3>
            {requests.isPending ? (
              <p role="status">Memuat permintaan…</p>
            ) : requests.isError ? (
              <div role="alert">
                Permintaan belum dapat dimuat.{" "}
                <Button
                  type="button"
                  size="sm"
                  variant="link"
                  onClick={() => void requests.refetch()}
                >
                  Coba lagi
                </Button>
              </div>
            ) : pending.length ? (
              <ul className="divide-y rounded-md border">
                {pending.map((request) => (
                  <li key={request.id} className="space-y-2 px-3 py-2">
                    <p className="font-medium">{request.requesterName}</p>
                    {request.message && (
                      <p className="break-words text-muted-foreground">{request.message}</p>
                    )}
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        disabled={busy}
                        onClick={() => void reviewRequest(request.id, "approve")}
                      >
                        Setujui Keanggotaan
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={busy}
                        onClick={() => void reviewRequest(request.id, "reject")}
                      >
                        Tolak Permintaan
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-muted-foreground">Belum ada permintaan keanggotaan.</p>
            )}
          </section>
          <section>
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Riwayat review
            </h3>
            {reviews.isPending ? (
              <p role="status">Memuat riwayat…</p>
            ) : reviews.isError ? (
              <div role="alert">
                Riwayat belum dapat dimuat.{" "}
                <Button
                  type="button"
                  size="sm"
                  variant="link"
                  onClick={() => void reviews.refetch()}
                >
                  Coba lagi
                </Button>
              </div>
            ) : reviews.data.items.length ? (
              <ol className="space-y-2 border-l pl-4">
                {reviews.data.items.map((item) => (
                  <li key={item.id}>
                    <p className="font-medium">
                      {verificationLabels[item.status]} · {item.actor}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {new Date(item.at).toLocaleString("id-ID")}
                    </p>
                    {item.note && <p>{item.note}</p>}
                  </li>
                ))}
              </ol>
            ) : (
              <p className="text-muted-foreground">Belum ada keputusan review.</p>
            )}
          </section>
          <section>
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Produk AI ({organization.productCount})
            </h3>
            {products.isPending ? (
              <p role="status">Memuat produk…</p>
            ) : products.isError ? (
              <div role="alert">
                Produk belum dapat dimuat.{" "}
                <Button
                  type="button"
                  size="sm"
                  variant="link"
                  onClick={() => void products.refetch()}
                >
                  Coba lagi
                </Button>
              </div>
            ) : products.data.items.length ? (
              <ul className="divide-y rounded-md border">
                {products.data.items.map((item) => (
                  <li key={item.id} className="flex justify-between gap-2 px-3 py-2">
                    <span className="break-words">{item.name}</span>
                    <span className="text-muted-foreground">{item.status}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-muted-foreground">Belum ada produk.</p>
            )}
          </section>
          <section>
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Aktivitas
            </h3>
            <p className="text-xs text-muted-foreground">
              Dibuat {new Date(organization.createdAt).toLocaleString("id-ID")} · Diperbarui{" "}
              {new Date(organization.updatedAt).toLocaleString("id-ID")}
            </p>
          </section>
          {error && (
            <p role="alert" className="text-destructive">
              {error}
            </p>
          )}
          {message && <p role="status">{message}</p>}
        </div>
        <AlertDialog
          open={reviewStatus !== null}
          onOpenChange={(next) => {
            if (!next) {
              setReviewStatus(null);
              setReviewNote("");
            }
          }}
        >
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>
                Ubah verifikasi menjadi “{reviewStatus ? verificationLabels[reviewStatus] : ""}”?
              </AlertDialogTitle>
              <AlertDialogDescription>
                Keputusan dicatat pada riwayat review organisasi.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <div className="space-y-2">
              <Label htmlFor="admin-org-review-note">
                Catatan reviewer{" "}
                {reviewStatus === "needs_revision" || reviewStatus === "rejected"
                  ? "(wajib)"
                  : "(opsional)"}
              </Label>
              <Textarea
                id="admin-org-review-note"
                value={reviewNote}
                onChange={(event) => setReviewNote(event.target.value)}
                maxLength={2000}
                rows={3}
              />
            </div>
            <AlertDialogFooter>
              <AlertDialogCancel>Batal</AlertDialogCancel>
              <AlertDialogAction
                disabled={
                  busy ||
                  ((reviewStatus === "needs_revision" || reviewStatus === "rejected") &&
                    !reviewNote.trim())
                }
                onClick={(event) => {
                  event.preventDefault();
                  void decide();
                }}
              >
                Konfirmasi
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </SheetContent>
    </Sheet>
  );
}
export function RealOrganizations() {
  const session = useGrazuSession();
  const client = useQueryClient();
  const [q, setQ] = useState("");
  const [verification, setVerification] = useState("all");
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<AdminOrganization | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<AdminOrganization | null>(null);
  const [error, setError] = useState("");
  const [creditTarget, setCreditTarget] = useState<AdminOrganization | null>(null);
  const [creditDraft, setCreditDraft] = useState("");
  const [creditBusy, setCreditBusy] = useState(false);
  const allowed =
    session.authState === "authenticated" &&
    session.data?.roles?.some((role) => role === "admin" || role === "superadmin") === true &&
    session.data.permissions.includes("organizations.manage");
  const list = useQuery({
    queryKey: ["admin-organizations", q, verification, status, page],
    enabled: allowed,
    queryFn: ({ signal }) =>
      listAdminOrganizations(
        {
          q,
          verificationStatus: verification === "all" ? "" : verification,
          status: status === "all" ? "" : status,
          offset: page * 20,
        },
        signal,
      ),
    retry: false,
  });
  const current = selected && {
    ...(list.data?.items.find((item) => item.id === selected.id) ?? selected),
    ...selected,
  };
  const stats = list.data?.stats;
  async function refresh() {
    await client.invalidateQueries({ queryKey: ["admin-organizations"] });
    await client.invalidateQueries({ queryKey: ["organization-summary"] });
    await client.invalidateQueries({ queryKey: ["grazu-session"] });
  }
  async function saveCredit() {
    if (!creditTarget) return;
    const balance = Number(creditDraft);
    if (!Number.isSafeInteger(balance) || balance < 0) { setError("Kredit AI harus berupa bilangan bulat tidak negatif."); return; }
    setCreditBusy(true);
    setError("");
    try {
      await adjustOrganizationAICredit(creditTarget.id, balance, creditTarget.aiCredit);
      setCreditTarget(null);
      await refresh();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Kredit AI belum dapat diubah."); }
    finally { setCreditBusy(false); }
  }
  function openCreate() {
    setEditing(null);
    setFormOpen(true);
  }
  function openEdit(item: AdminOrganization) {
    setSelected(null);
    setEditing(item);
    setFormOpen(true);
  }
  if (session.authState === "initializing") return <p role="status">Memeriksa akses organisasi…</p>;
  if (session.authState === "error")
    return (
      <div role="alert" className="rounded-md border bg-card p-5 text-sm">
        Status akun belum dapat diperiksa.{" "}
        {session.error instanceof Error ? session.error.message : "Coba lagi."}
        <Button
          variant="outline"
          size="sm"
          className="mt-3 block"
          onClick={() => void session.refetch()}
        >
          Coba lagi
        </Button>
      </div>
    );
  if (!allowed)
    return (
      <p role="alert" className="rounded-md border bg-card p-5 text-sm">
        Akses ditolak. Halaman ini memerlukan peran Admin atau Superadmin dan izin organisasi.
      </p>
    );
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Organisasi</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Data induk, verifikasi, dan keanggotaan organisasi dari database.
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus size={16} /> Tambah Organisasi
        </Button>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          ["Menunggu Verifikasi", stats?.pending],
          ["Perlu Perbaikan", stats?.needs_revision],
          ["Permintaan Keanggotaan", stats?.pendingJoinRequests],
          ["Terverifikasi", stats?.verified],
        ].map(([label, value]) => (
          <div key={label} className="rounded-md border bg-card p-4">
            <p className="text-xs text-muted-foreground">{label}</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums">{value ?? "—"}</p>
          </div>
        ))}
      </div>
      <div role="tablist" aria-label="Antrean verifikasi" className="flex flex-wrap gap-1 border-b">
        {verificationTabs.map((item) => (
          <Button
            key={item}
            role="tab"
            aria-selected={verification === item}
            variant="ghost"
            onClick={() => {
              setVerification(item);
              setPage(0);
            }}
            className={`-mb-px border-b-2 px-3 py-2 text-sm ${verification === item ? "border-primary font-medium text-primary" : "border-transparent text-muted-foreground hover:text-foreground"}`}
          >
            {item === "all" ? "Semua Organisasi" : verificationLabels[item]}
            <span className="ml-1.5 text-xs tabular-nums">
              {item === "all"
                ? stats
                  ? stats.pending +
                    stats.verified +
                    stats.needs_revision +
                    stats.rejected +
                    stats.unrecorded
                  : "—"
                : (stats?.[item] ?? "—")}
            </span>
          </Button>
        ))}
      </div>
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search
            size={16}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <Input
            className="pl-9"
            placeholder="Cari organisasi, sektor, provinsi…"
            value={q}
            onChange={(event) => {
              setQ(event.target.value);
              setPage(0);
            }}
            aria-label="Cari organisasi"
          />
        </div>
        <select
          aria-label="Filter status organisasi"
          className="h-10 rounded-md border bg-background px-3 text-sm sm:w-40"
          value={status}
          onChange={(event) => {
            setStatus(event.target.value);
            setPage(0);
          }}
        >
          <option value="all">Semua status</option>
          <option value="active">Aktif</option>
          <option value="inactive">Nonaktif</option>
        </select>
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      {list.isPending ? (
        <p role="status" className="rounded-md border bg-card p-6 text-sm text-muted-foreground">
          Memuat organisasi…
        </p>
      ) : list.isError ? (
        <div role="alert" className="rounded-md border bg-card p-6 text-sm">
          {list.error instanceof GrazuApiError && list.error.status === 404
            ? "Layanan organisasi belum tersedia. Hubungi administrator."
            : list.error instanceof Error
              ? `Daftar organisasi belum dapat dimuat. ${list.error.message}`
              : "Daftar organisasi belum dapat dimuat."}{" "}
          <Button type="button" variant="outline" size="sm" onClick={() => void list.refetch()}>
            Coba lagi
          </Button>
        </div>
      ) : (
        <>
          <div className="overflow-x-auto rounded-md border bg-card">
            <table className="w-full min-w-[960px] text-sm">
              <thead className="border-b bg-muted/50 text-left text-xs text-muted-foreground">
                <tr>
                  {[
                    "Organisasi",
                    "Jenis",
                    "Sektor",
                    "Provinsi",
                    "Pengguna",
                    "Produk AI",
                    "Kredit AI",
                    "Verifikasi",
                    "Status",
                    "",
                  ].map((label, index) => (
                    <th key={index} className="px-4 py-2.5 font-medium">
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {list.data.items.map((item) => (
                  <tr key={item.id} className="border-b last:border-0">
                    <td className="px-4 py-3 font-medium">
                      {item.name}
                      <span className="block font-mono text-[11px] font-normal text-muted-foreground">
                        {item.id}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{item.type}</td>
                    <td className="px-4 py-3 text-muted-foreground">{item.sector || "—"}</td>
                    <td className="px-4 py-3 text-muted-foreground">{item.province || "—"}</td>
                    <td className="px-4 py-3 tabular-nums">{item.memberCount}</td>
                    <td className="px-4 py-3 tabular-nums">{item.productCount}</td>
                    <td className="px-4 py-3">
                      <Button type="button" size="sm" variant="outline" className="tabular-nums" aria-label={`Ubah Kredit AI ${item.name}`} onClick={() => { setCreditTarget(item); setCreditDraft(String(item.aiCredit)); }}>
                        {item.aiCredit} <Pencil size={13} aria-hidden />
                      </Button>
                    </td>
                    <td className="px-4 py-3">
                      <span className="whitespace-nowrap rounded border px-2 py-0.5 text-xs">
                        {verificationName(item.verificationStatus)}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      {item.status === "active" ? "Aktif" : "Nonaktif"}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      <Button
                        size="icon"
                        variant="ghost"
                        aria-label={`Edit Organisasi ${item.name}`}
                        onClick={() => openEdit(item)}
                      >
                        <Pencil size={16} />
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => setSelected(item)}>
                        Detail
                      </Button>
                    </td>
                  </tr>
                ))}
                {list.data.items.length === 0 && (
                  <tr>
                    <td colSpan={10} className="px-4 py-8 text-center text-muted-foreground">
                      Tidak ada organisasi yang cocok.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
            <span>
              Menampilkan {list.data.items.length} dari {list.data.total} organisasi
            </span>
            <div className="flex gap-2">
              <Button
                size="sm"
                variant="outline"
                disabled={page === 0}
                onClick={() => setPage(page - 1)}
              >
                Sebelumnya
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={(page + 1) * 20 >= list.data.total}
                onClick={() => setPage(page + 1)}
              >
                Berikutnya
              </Button>
            </div>
          </div>
        </>
      )}
      {current && (
        <OrganizationDetail
          key={current.id}
          organization={current}
          onClose={() => setSelected(null)}
          onEdit={() => openEdit(current)}
          onSaved={refresh}
          onChanged={(changed) =>
            setSelected((previous) => (previous ? { ...previous, ...changed } : null))
          }
        />
      )}
      {formOpen && (
        <OrganizationForm
          key={editing?.id ?? "new"}
          open={formOpen}
          onOpenChange={setFormOpen}
          editing={editing}
          onSaved={refresh}
        />
      )}
      <Dialog open={creditTarget !== null} onOpenChange={(open) => { if (!open) setCreditTarget(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Ubah Kredit AI</DialogTitle>
            <DialogDescription>{creditTarget?.name}. Saldo berlaku untuk seluruh anggota organisasi.</DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="admin-ai-credit-balance">Saldo Kredit AI</Label>
            <Input id="admin-ai-credit-balance" type="number" min="0" step="1" value={creditDraft} onChange={(event) => setCreditDraft(event.target.value)} />
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setCreditTarget(null)}>Batal</Button>
            <Button type="button" disabled={creditBusy} onClick={() => void saveCredit()}>{creditBusy ? "Menyimpan…" : "Simpan Kredit"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
