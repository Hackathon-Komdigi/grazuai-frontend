import { useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { RegionSelect } from "@/components/grazu/region-select";
import {
  orgAdminActions,
  regionNames,
  validateOrganization,
  verificationLabel,
  verificationStatuses,
  type Organization,
  type OrganizationInput,
  type OrgErrors,
} from "@/lib/admin-orgs";
import { orgTypes } from "@/lib/organization";
import { sectors } from "@/lib/use-cases";
import { useDemoRole } from "@/lib/demo-roles";
import type { RegionSelection } from "@/lib/regions";

export const blankOrganization: OrganizationInput = {
  name: "",
  type: "",
  sector: "",
  regionScope: "REGIONAL",
  provinceCode: null,
  cityCode: null,
  address: "",
  contactEmail: "",
  contactPhone: "",
  website: "",
  verificationStatus: "pending",
  isActive: true,
};
export const toOrganizationInput = (o: Organization): OrganizationInput => ({
  name: o.name,
  type: o.type,
  sector: o.sector,
  regionScope: o.regionScope,
  provinceCode: o.provinceCode ?? null,
  cityCode: o.cityCode ?? null,
  address: o.address ?? "",
  contactEmail: o.contactEmail ?? "",
  contactPhone: o.contactPhone ?? "",
  website: o.website ?? "",
  verificationStatus: o.verificationStatus,
  isActive: o.isActive,
});
function Field({
  id,
  label,
  error,
  required,
  children,
}: {
  id: string;
  label: string;
  error?: string | undefined;
  required?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id} className="text-xs">
        {label}
        {required && <span className="text-destructive"> *</span>}
      </Label>
      {children}
      {error && (
        <p id={`${id}-error`} role="alert" className="text-[11px] text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="space-y-3">
      <legend className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        {title}
      </legend>
      <div className="grid gap-3 sm:grid-cols-2">{children}</div>
    </fieldset>
  );
}

/** Shared organization fields (master dialog and onboarding); one data model, one validator. */
export function OrgMasterFields({
  value: v,
  onChange: setV,
  errors,
  showAdmin = true,
}: {
  value: OrganizationInput;
  onChange: (update: (prev: OrganizationInput) => OrganizationInput) => void;
  errors: OrgErrors;
  showAdmin?: boolean;
}) {
  const set = <K extends keyof OrganizationInput>(k: K, val: OrganizationInput[K]) =>
    setV((p) => ({ ...p, [k]: val }));
  const names = regionNames(v);
  const region: RegionSelection = {
    provinceCode: v.provinceCode ?? null,
    provinceName: v.provinceCode ? names.province : null,
    cityCode: v.cityCode ?? null,
    cityName: names.city || null,
    scope: v.provinceCode ? v.regionScope : null,
  };
  const text = (
    k: "name" | "contactEmail" | "contactPhone" | "website",
    label: string,
    type = "text",
    required = false,
  ) => (
    <Field id={`om-${k}`} label={label} error={errors[k]} required={required}>
      <Input
        id={`om-${k}`}
        type={type}
        value={v[k] ?? ""}
        aria-required={required}
        aria-invalid={!!errors[k]}
        aria-describedby={errors[k] ? `om-${k}-error` : undefined}
        onChange={(e) => set(k, e.target.value)}
      />
    </Field>
  );
  return (
    <>
      <Group title="Informasi Utama">
        <div className="sm:col-span-2">{text("name", "Nama Organisasi", "text", true)}</div>
        <Field id="om-type" label="Jenis Organisasi" error={errors.type} required>
          <Select value={v.type} onValueChange={(value) => set("type", value)}>
            <SelectTrigger
              id="om-type"
              aria-required
              aria-invalid={!!errors.type}
              aria-describedby={errors.type ? "om-type-error" : undefined}
              className="aria-[invalid=true]:border-destructive"
            >
              <SelectValue placeholder="Pilih jenis" />
            </SelectTrigger>
            <SelectContent>
              {Array.from(new Set([...orgTypes, ...(v.type ? [v.type] : [])])).map((t) => (
                <SelectItem key={t} value={t}>
                  {t}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field id="om-sector" label="Sektor" error={errors.sector} required>
          <Select value={v.sector} onValueChange={(value) => set("sector", value)}>
            <SelectTrigger
              id="om-sector"
              aria-required
              aria-invalid={!!errors.sector}
              aria-describedby={errors.sector ? "om-sector-error" : undefined}
              className="aria-[invalid=true]:border-destructive"
            >
              <SelectValue placeholder="Pilih sektor" />
            </SelectTrigger>
            <SelectContent>
              {Array.from(new Set([...sectors, ...(v.sector ? [v.sector] : [])])).map((t) => (
                <SelectItem key={t} value={t}>
                  {t}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
      </Group>
      <Group title="Wilayah">
        <RegionSelect
          idPrefix="om-region"
          value={region}
          errors={{
            ...(errors.province ? { province: errors.province } : {}),
            ...(errors.city ? { city: errors.city } : {}),
          }}
          onChange={(r) =>
            setV((p) => ({
              ...p,
              provinceCode: r.provinceCode,
              cityCode: r.cityCode,
              regionScope: r.scope ?? "REGIONAL",
            }))
          }
        />
        <div className="sm:col-span-2">
          <Field id="om-address" label="Alamat Organisasi" error={errors.address}>
            <Textarea
              id="om-address"
              rows={2}
              maxLength={300}
              aria-invalid={!!errors.address}
              aria-describedby={errors.address ? "om-address-error" : undefined}
              value={v.address ?? ""}
              onChange={(e) => set("address", e.target.value)}
            />
          </Field>
        </div>
      </Group>
      <Group title="Kontak">
        {text("contactEmail", "Email Organisasi", "email")}
        {text("contactPhone", "Nomor Telepon", "tel")}
        <div className="sm:col-span-2">{text("website", "Website", "url")}</div>
      </Group>
      {showAdmin && (
        <>
          <Group title="Administrasi">
            <Field id="om-verif" label="Status Verifikasi" error={errors.verificationStatus}>
              <Select
                value={v.verificationStatus}
                onValueChange={(value) => {
                  const status = verificationStatuses.find((s) => s === value);
                  if (status) set("verificationStatus", status);
                }}
              >
                <SelectTrigger
                  id="om-verif"
                  aria-invalid={!!errors.verificationStatus}
                  aria-describedby={errors.verificationStatus ? "om-verif-error" : undefined}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {verificationStatuses.map((s) => (
                    <SelectItem key={s} value={s}>
                      {verificationLabel[s]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field id="om-active" label="Status Organisasi" error={errors.isActive}>
              <Select
                value={v.isActive ? "1" : "0"}
                onValueChange={(value) => set("isActive", value === "1")}
              >
                <SelectTrigger
                  id="om-active"
                  aria-invalid={!!errors.isActive}
                  aria-describedby={errors.isActive ? "om-active-error" : undefined}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="1">Aktif</SelectItem>
                  <SelectItem value="0">Nonaktif</SelectItem>
                </SelectContent>
              </Select>
            </Field>
          </Group>
        </>
      )}
    </>
  );
}

export function OrgMasterDialog({
  open,
  onOpenChange,
  editing,
  organizations,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  editing: Organization | null;
  organizations: Organization[];
}) {
  const [v, setV] = useState<OrganizationInput>(blankOrganization);
  const [errors, setErrors] = useState<OrgErrors>({});
  const { role } = useDemoRole();
  useEffect(() => {
    if (open) {
      setV(editing ? toOrganizationInput(editing) : blankOrganization);
      setErrors({});
    }
  }, [open, editing]);
  const submit = () => {
    const e = validateOrganization(v, organizations, editing?.id);
    setErrors(e);
    if (Object.keys(e).length) {
      toast.error("Periksa kembali isian yang ditandai.");
      const fieldIds: Partial<Record<keyof OrgErrors, string>> = {
        name: "om-name",
        type: "om-type",
        sector: "om-sector",
        address: "om-address",
        contactEmail: "om-contactEmail",
        contactPhone: "om-contactPhone",
        website: "om-website",
        province: "om-region-province",
        city: "om-region-city",
        verificationStatus: "om-verif",
        isActive: "om-active",
      };
      const first = Object.keys(e)[0] as keyof OrgErrors | undefined;
      const id = first ? fieldIds[first] : undefined;
      if (id) requestAnimationFrame(() => document.getElementById(id)?.focus());
      return;
    }
    try {
      if (role !== "superadmin") throw new Error("Anda tidak memiliki izin mengelola organisasi.");
      if (editing && v.verificationStatus !== editing.verificationStatus) {
        throw new Error(
          "Ubah status verifikasi melalui tindakan peninjauan pada Detail Organisasi agar catatan keputusan tersimpan.",
        );
      }
      if (
        !editing &&
        (v.verificationStatus === "needs_revision" || v.verificationStatus === "rejected")
      ) {
        throw new Error(
          "Tambahkan organisasi ke antrean terlebih dahulu, lalu berikan catatan melalui Detail Organisasi.",
        );
      }
      if (editing) {
        orgAdminActions.update(editing.id, v);
        toast.success("Organisasi diperbarui.");
      } else {
        orgAdminActions.create(v);
        toast.success("Organisasi ditambahkan.");
      }
      onOpenChange(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Organisasi tidak dapat disimpan.");
    }
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{editing ? "Edit Organisasi" : "Tambah Organisasi"}</DialogTitle>
          <DialogDescription>
            {editing
              ? `ID ${editing.id} tetap dipertahankan.`
              : "Data disimpan sementara di peramban (demo)."}
          </DialogDescription>
        </DialogHeader>
        <form
          noValidate
          className="space-y-6"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <OrgMasterFields value={v} onChange={setV} errors={errors} />
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Batal
            </Button>
            <Button type="submit">{editing ? "Simpan Perubahan" : "Tambah Organisasi"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
