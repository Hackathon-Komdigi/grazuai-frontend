import { useEffect, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { ExternalLink, Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { RegionSelect } from "@/components/grazu/region-select";
import {
  regionNames,
  useOrganizations,
  verificationLabel,
  type Organization,
  type OrgErrors,
  type VerificationStatus,
} from "@/lib/admin-orgs";
import {
  canAccessOrganizationSettings,
  canEditOwnOrganization,
  contactOf,
  identityChangeNeedsReview,
  identityDiff,
  identityFieldLabels,
  identityOf,
  orgSettingsActions,
  pendingRequestFor,
  useOrgChangeRequests,
  validateContact,
  validateIdentity,
  type OrgContact,
  type OrgEditor,
  type OrgIdentity,
} from "@/lib/organization-change-requests";
import { orgTypes } from "@/lib/organization";
import { sectors } from "@/lib/use-cases";
import { globalRegion, nationalRegion, type RegionSelection } from "@/lib/regions";
import { useDemoRole, useGrants } from "@/lib/demo-roles";
import type { CurrentUser } from "@/lib/user-settings";

const statusClass: Record<VerificationStatus, string> = {
  verified: "status-success",
  pending: "status-warning",
  needs_revision: "status-warning",
  rejected: "status-danger",
};

const toSelection = (i: OrgIdentity): RegionSelection => {
  if (i.regionScope === "NATIONAL") return nationalRegion;
  if (i.regionScope === "GLOBAL") return globalRegion;
  const names = regionNames(i);
  return {
    provinceCode: i.provinceCode,
    provinceName: names.province === "-" ? null : names.province,
    cityCode: i.cityCode,
    cityName: names.city || null,
    scope: i.provinceCode ? "REGIONAL" : null,
  };
};

/** Organization visible in Settings for the current user, or undefined when unassociated. */
export function useSettingsOrganization(user: CurrentUser) {
  const organizations = useOrganizations();
  return user.organizationId ? organizations.find((o) => o.id === user.organizationId) : undefined;
}

export function OrganizationSettingsPanel({
  user,
  onDirtyChange,
}: {
  user: CurrentUser;
  onDirtyChange: (dirty: boolean) => void;
}) {
  const { role, can } = useDemoRole();
  const grants = useGrants();
  const organizations = useOrganizations();
  const own = useSettingsOrganization(user);
  const [inspectId, setInspectId] = useState<string | null>(null);
  const isSuperadmin = role === "superadmin";
  const hasAccess = canAccessOrganizationSettings(role, grants, own);
  const org = (isSuperadmin && inspectId ? organizations.find((o) => o.id === inspectId) : own) as
    Organization | undefined;
  const editor: OrgEditor = {
    role,
    userId: user.id,
    name: user.name,
    organizationId: user.organizationId,
    isSignupSession: user.isSignupSession,
  };
  const canEdit = canEditOwnOrganization(editor, org);

  if (!hasAccess)
    return (
      <p className="text-sm text-muted-foreground">
        Anda tidak memiliki akses ke pengaturan organisasi.
      </p>
    );

  if (!org && !isSuperadmin)
    return (
      <p className="text-sm text-muted-foreground">
        Akun ini belum terhubung dengan organisasi aktif.
      </p>
    );

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold">Pengaturan Organisasi</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {canEdit
              ? "Kelola informasi organisasi Anda yang terdaftar di GRAZU-AI."
              : "Informasi organisasi dari data master organisasi GRAZU-AI."}
          </p>
        </div>
        {isSuperadmin && can("/admin/organizations") && (
          <Button asChild variant="outline" size="sm">
            <Link to="/admin/organizations">
              <ExternalLink size={15} />
              Buka Manajemen Organisasi
            </Link>
          </Button>
        )}
      </div>
      {isSuperadmin && (
        <div className="max-w-sm space-y-2">
          <Label htmlFor="settings-org-inspect">Tinjau organisasi</Label>
          <Select value={org?.id ?? ""} onValueChange={setInspectId}>
            <SelectTrigger id="settings-org-inspect" className="w-full">
              <SelectValue placeholder="Pilih organisasi" />
            </SelectTrigger>
            <SelectContent>
              {organizations.map((o) => (
                <SelectItem key={o.id} value={o.id}>
                  {o.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground">
            Tampilan baca saja. Perubahan data dilakukan melalui Manajemen Organisasi.
          </p>
        </div>
      )}
      {org && <OrganizationDetails org={org} />}
      {org && <PendingRequest org={org} editor={editor} canEdit={canEdit} />}
      {org && canEdit ? (
        <OwnOrganizationForms
          key={org.id}
          org={org}
          editor={editor}
          onDirtyChange={onDirtyChange}
        />
      ) : (
        org &&
        !isSuperadmin && (
          <Notice>
            Data organisasi hanya dapat diubah oleh Perwakilan Organisasi atau Administrator Utama
            melalui Manajemen Organisasi.
          </Notice>
        )
      )}
    </div>
  );
}

function OrganizationDetails({ org }: { org: Organization }) {
  const region = regionNames(org);
  const rows: [string, ReactNode][] = [
    ["Nama Organisasi", org.name],
    ["Jenis Organisasi", org.type || "Belum diisi"],
    ["Sektor", org.sector || "Belum diisi"],
    ["Region / Provinsi", region.province],
    ["Kabupaten / Kota", region.city || "Belum diisi"],
    ["Email Kontak", org.contactEmail || "Belum diisi"],
    ["Nomor Telepon", org.contactPhone || "Belum diisi"],
    ["Website", org.website || "Belum diisi"],
    [
      "Status Verifikasi",
      <span key="s" className={`status ${statusClass[org.verificationStatus]}`}>
        {verificationLabel[org.verificationStatus]}
      </span>,
    ],
  ];
  return (
    <dl className="grid max-w-3xl gap-x-6 gap-y-4 rounded-lg border border-border p-5 text-sm sm:grid-cols-2 lg:grid-cols-3">
      {rows.map(([k, v]) => (
        <div key={k} className="min-w-0">
          <dt className="text-xs text-muted-foreground">{k}</dt>
          <dd className="mt-1 font-medium break-words">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

function PendingRequest({
  org,
  editor,
  canEdit,
}: {
  org: Organization;
  editor: OrgEditor;
  canEdit: boolean;
}) {
  const pending = pendingRequestFor(useOrgChangeRequests(), org.id);
  if (!pending) return null;
  const region = regionNames({
    regionScope: pending.changes.regionScope ?? org.regionScope,
    provinceCode: pending.changes.provinceCode ?? org.provinceCode ?? null,
    cityCode: pending.changes.cityCode ?? org.cityCode ?? null,
  });
  const lines = (Object.keys(pending.changes) as (keyof OrgIdentity)[])
    .filter((k) => k !== "regionScope")
    .map((k) => {
      const value =
        k === "provinceCode"
          ? region.province
          : k === "cityCode"
            ? region.city || "Belum diisi"
            : pending.changes[k];
      return `${identityFieldLabels[k]}: ${value}`;
    });
  return (
    <div className="max-w-3xl space-y-3 rounded-lg border border-border bg-muted/40 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="outline">Menunggu Peninjauan</Badge>
        <p className="text-sm font-medium">Permintaan perubahan {pending.id}</p>
      </div>
      <ul className="list-disc space-y-1 pl-5 text-sm">
        {lines.map((l) => (
          <li key={l}>{l}</li>
        ))}
      </ul>
      <p className="text-xs text-muted-foreground">
        Diajukan oleh {pending.requestedBy.name}. Data master tetap berlaku sampai permintaan
        ditinjau Administrator Utama. Peninjauan permintaan belum tersedia dalam mode demo.
      </p>
      {canEdit && (
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            try {
              orgSettingsActions.cancel(editor, pending.id);
              toast.success("Permintaan perubahan dibatalkan.");
            } catch (e) {
              toast.error(e instanceof Error ? e.message : "Permintaan gagal dibatalkan.");
            }
          }}
        >
          Batalkan Permintaan
        </Button>
      )}
    </div>
  );
}

function OwnOrganizationForms({
  org,
  editor,
  onDirtyChange,
}: {
  org: Organization;
  editor: OrgEditor;
  onDirtyChange: (dirty: boolean) => void;
}) {
  const baseContact = contactOf(org);
  const baseIdentity = identityOf(org);
  const [contact, setContact] = useState<OrgContact>(baseContact);
  const [identity, setIdentity] = useState<OrgIdentity>(baseIdentity);
  const [contactErrors, setContactErrors] = useState<OrgErrors>({});
  const [identityErrors, setIdentityErrors] = useState<OrgErrors>({});
  const pending = pendingRequestFor(useOrgChangeRequests(), org.id);
  const needsReview = identityChangeNeedsReview(org);
  const contactDirty = JSON.stringify(contact) !== JSON.stringify(baseContact);
  const identityDirty = Object.keys(identityDiff(org, identity)).length > 0;

  useEffect(() => {
    onDirtyChange(contactDirty || identityDirty);
  }, [contactDirty, identityDirty, onDirtyChange]);
  useEffect(() => () => onDirtyChange(false), [onDirtyChange]);
  // Master edits elsewhere (e.g. after save) refresh the untouched drafts.
  useEffect(() => {
    setContact(contactOf(org));
    setIdentity(identityOf(org));
  }, [org]);

  function saveContact() {
    const e = validateContact(org, contact);
    setContactErrors(e);
    if (Object.keys(e).length) return;
    try {
      orgSettingsActions.updateContact(editor, org.id, contact);
      toast.success("Kontak organisasi diperbarui.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Kontak organisasi gagal disimpan.");
    }
  }
  function submitIdentity() {
    const e = validateIdentity(org, identity);
    setIdentityErrors(e);
    if (Object.keys(e).length) return;
    try {
      const result = orgSettingsActions.submitIdentity(editor, org.id, identity);
      if (result === "requested") {
        setIdentity(baseIdentity);
        toast.success("Permintaan perubahan dikirim dan menunggu peninjauan.");
      } else toast.success("Data organisasi diperbarui.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Data organisasi gagal disimpan.");
    }
  }
  const typeOptions = orgTypes.includes(identity.type) ? orgTypes : [identity.type, ...orgTypes];
  const sectorOptions = sectors.includes(identity.sector) ? sectors : [identity.sector, ...sectors];

  return (
    <>
      <section className="max-w-3xl space-y-4 border-t border-border pt-6">
        <div>
          <h3 className="text-sm font-semibold">Kontak Organisasi</h3>
          <p className="mt-1 text-xs text-muted-foreground">
            Perubahan kontak langsung diterapkan tanpa proses verifikasi ulang.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="org-set-email" label="Email Kontak" error={contactErrors.contactEmail}>
            <Input
              id="org-set-email"
              type="email"
              value={contact.contactEmail}
              aria-invalid={!!contactErrors.contactEmail}
              onChange={(e) => setContact({ ...contact, contactEmail: e.target.value })}
            />
          </Field>
          <Field id="org-set-phone" label="Nomor Telepon" error={contactErrors.contactPhone}>
            <Input
              id="org-set-phone"
              type="tel"
              placeholder="021 1234 5678"
              value={contact.contactPhone}
              aria-invalid={!!contactErrors.contactPhone}
              onChange={(e) => setContact({ ...contact, contactPhone: e.target.value })}
            />
          </Field>
          <Field id="org-set-web" label="Website" error={contactErrors.website}>
            <Input
              id="org-set-web"
              type="url"
              placeholder="https://"
              value={contact.website}
              aria-invalid={!!contactErrors.website}
              onChange={(e) => setContact({ ...contact, website: e.target.value })}
            />
          </Field>
        </div>
        <div className="flex flex-wrap justify-end gap-2">
          <Button
            variant="outline"
            disabled={!contactDirty}
            onClick={() => {
              setContact(baseContact);
              setContactErrors({});
            }}
          >
            Batalkan
          </Button>
          <Button disabled={!contactDirty} onClick={saveContact}>
            Simpan Perubahan
          </Button>
        </div>
      </section>
      <section className="max-w-3xl space-y-4 border-t border-border pt-6">
        <div>
          <h3 className="text-sm font-semibold">Identitas Organisasi</h3>
          <p className="mt-1 text-xs text-muted-foreground">
            {needsReview
              ? "Organisasi Anda sudah terverifikasi. Perubahan identitas diajukan sebagai permintaan dan tidak langsung mengganti data master."
              : "Organisasi Anda belum terverifikasi. Perubahan langsung diterapkan dan ikut ditinjau pada proses verifikasi."}
          </p>
        </div>
        <fieldset disabled={!!pending} className="grid gap-4 sm:grid-cols-2">
          <Field id="org-set-name" label="Nama Organisasi" error={identityErrors.name}>
            <Input
              id="org-set-name"
              value={identity.name}
              aria-invalid={!!identityErrors.name}
              onChange={(e) => setIdentity({ ...identity, name: e.target.value })}
            />
          </Field>
          <Field id="org-set-type" label="Jenis Organisasi" error={identityErrors.type}>
            <Select
              value={identity.type}
              onValueChange={(type) => setIdentity({ ...identity, type })}
            >
              <SelectTrigger id="org-set-type" className="w-full">
                <SelectValue placeholder="Pilih jenis" />
              </SelectTrigger>
              <SelectContent>
                {typeOptions.filter(Boolean).map((t) => (
                  <SelectItem key={t} value={t}>
                    {t}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field id="org-set-sector" label="Sektor" error={identityErrors.sector}>
            <Select
              value={identity.sector}
              onValueChange={(sector) => setIdentity({ ...identity, sector })}
            >
              <SelectTrigger id="org-set-sector" className="w-full">
                <SelectValue placeholder="Pilih sektor" />
              </SelectTrigger>
              <SelectContent>
                {sectorOptions.filter(Boolean).map((t) => (
                  <SelectItem key={t} value={t}>
                    {t}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <div className="sm:col-span-2">
            <RegionSelect
              idPrefix="org-set-region"
              value={toSelection(identity)}
              errors={{
                ...(identityErrors.province ? { province: identityErrors.province } : {}),
                ...(identityErrors.city ? { city: identityErrors.city } : {}),
              }}
              onChange={(sel) =>
                setIdentity({
                  ...identity,
                  regionScope: sel.scope ?? "REGIONAL",
                  provinceCode: sel.provinceCode,
                  cityCode: sel.cityCode,
                })
              }
            />
          </div>
        </fieldset>
        {pending && (
          <Notice>Batalkan permintaan yang sedang menunggu untuk mengajukan perubahan baru.</Notice>
        )}
        <div className="flex flex-wrap justify-end gap-2">
          <Button
            variant="outline"
            disabled={!identityDirty}
            onClick={() => {
              setIdentity(baseIdentity);
              setIdentityErrors({});
            }}
          >
            Batalkan
          </Button>
          <Button disabled={!identityDirty || !!pending} onClick={submitIdentity}>
            {needsReview ? "Ajukan Perubahan" : "Simpan Perubahan"}
          </Button>
        </div>
      </section>
    </>
  );
}

function Field({
  id,
  label,
  error,
  children,
}: {
  id: string;
  label: string;
  error?: string | undefined;
  children: ReactNode;
}) {
  return (
    <div className="min-w-0 space-y-2">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

function Notice({ children }: { children: ReactNode }) {
  return (
    <p className="flex max-w-3xl items-start gap-2 text-xs text-muted-foreground">
      <Info size={14} className="mt-0.5 shrink-0" aria-hidden />
      <span>{children}</span>
    </p>
  );
}
