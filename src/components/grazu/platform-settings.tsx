import { Link } from "@tanstack/react-router";
import { MetricsSkeleton } from "./loading";
import { useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { Info, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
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
import { useAIModelRegistry, useAIModelRegistryViewState } from "@/lib/ai-model-registry";
import { getAIModelConfigurationSummary, useAITaskAssignments } from "@/lib/ai-model-routing";
import { useDemoRole, useGrants } from "@/lib/demo-roles";
import { useAuditEvents } from "@/lib/audit";
import {
  changedFields,
  criticalImpacts,
  defaultPlatformSettings,
  fieldLabels,
  numericRanges,
  platformCategoryLabels,
  platformSettingsAccess,
  platformSettingsActions,
  supportedDatasetFormats,
  supportedDocumentFormats,
  usePlatformSettings,
  validatePlatformSettings,
  type PlatformErrors,
  type PlatformSettings,
} from "@/lib/platform-settings";
import { timezoneOptions, type CurrentUser } from "@/lib/user-settings";

export function PlatformSettingsPanel({
  user,
  onDirtyChange,
}: {
  user: CurrentUser;
  onDirtyChange: (dirty: boolean) => void;
}) {
  const { role, can } = useDemoRole();
  const grants = useGrants();
  const access = platformSettingsAccess(role, grants);
  const models = useAIModelRegistry();
  const modelViewState = useAIModelRegistryViewState();
  const assignments = useAITaskAssignments();
  const modelSummary = getAIModelConfigurationSummary(models, assignments);
  const modelStatusLabel = {
    consistent: "Konsisten",
    attention: "Perlu ditinjau",
    incomplete: "Belum lengkap",
  }[modelSummary.status];
  const saved = usePlatformSettings();
  const [draft, setDraft] = useState<PlatformSettings>(saved);
  const [errors, setErrors] = useState<PlatformErrors>({});
  const [impacts, setImpacts] = useState<string[] | null>(null);
  const history = useAuditEvents()
    .filter((e) => e.category === "Konfigurasi")
    .slice(0, 8);
  const dirty = changedFields(saved, draft).length > 0;
  const atDefault = changedFields(defaultPlatformSettings, draft).length === 0;

  useEffect(() => setDraft(saved), [saved]);
  useEffect(() => onDirtyChange(access.canEdit && dirty), [access.canEdit, dirty, onDirtyChange]);
  useEffect(() => () => onDirtyChange(false), [onDirtyChange]);

  if (!access.categories.length)
    return (
      <p className="flex items-start gap-2 text-sm text-muted-foreground">
        <Lock size={16} className="mt-0.5 shrink-0" aria-hidden />
        Anda tidak memiliki akses ke pengaturan platform.
      </p>
    );

  const show = (c: keyof PlatformSettings) => access.categories.includes(c);
  const ro = !access.canEdit;
  const set = <G extends keyof PlatformSettings>(group: G, patch: Partial<PlatformSettings[G]>) =>
    setDraft((d) => ({ ...d, [group]: { ...d[group], ...patch } }));

  function commit() {
    try {
      const changes = platformSettingsActions.save(draft, { role, grants, actor: user.name });
      toast.success(
        changes.length ? "Pengaturan platform disimpan." : "Tidak ada perubahan untuk disimpan.",
      );
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Pengaturan platform belum tersimpan.");
    }
  }
  function save() {
    const e = validatePlatformSettings(draft);
    setErrors(e);
    if (Object.keys(e).length) return;
    const list = criticalImpacts(saved, draft);
    if (list.length) setImpacts(list);
    else commit();
  }

  const numberField = (path: keyof typeof numericRanges, unit: string) => {
    const [group, key] = path.split(".") as ["upload" | "governance", string];
    const value = (draft[group] as unknown as Record<string, number>)[key];
    const [min, max] = numericRanges[path];
    return (
      <Field
        id={`plat-${key}`}
        label={fieldLabels[path]!}
        error={errors[path]}
        hint={`${min}–${max} ${unit}`}
      >
        <div className="flex items-center gap-2">
          <Input
            id={`plat-${key}`}
            type="number"
            inputMode="numeric"
            min={min}
            max={max}
            readOnly={ro}
            className={`max-w-32 ${ro ? "bg-muted" : ""}`}
            value={Number.isFinite(value) ? value : ""}
            aria-invalid={!!errors[path]}
            onChange={(e) =>
              set(group, { [key]: e.target.value === "" ? Number.NaN : Number(e.target.value) })
            }
          />
          <span className="text-sm text-muted-foreground">{unit}</span>
        </div>
      </Field>
    );
  };
  const toggle = (key: keyof PlatformSettings["registration"], description: string) => (
    <div className="flex items-start justify-between gap-4 border-t border-border py-3 first:border-t-0">
      <div className="min-w-0">
        <Label htmlFor={`plat-${key}`}>{fieldLabels[`registration.${key}`]}</Label>
        <p className="mt-1 text-xs text-muted-foreground">{description}</p>
      </div>
      <Switch
        id={`plat-${key}`}
        disabled={ro}
        checked={draft.registration[key]}
        onCheckedChange={(checked) => set("registration", { [key]: checked })}
      />
    </div>
  );
  const formats = (
    key: "allowedDocumentFormats" | "allowedDatasetFormats",
    supported: readonly string[],
  ) => (
    <fieldset className="space-y-2">
      <legend className="text-sm font-medium">{fieldLabels[`upload.${key}`]}</legend>
      <div className="flex flex-wrap gap-4">
        {supported.map((f) => {
          const id = `plat-${key}-${f}`;
          const checked = draft.upload[key].includes(f);
          return (
            <div key={f} className="flex items-center gap-2">
              <Checkbox
                id={id}
                disabled={ro}
                checked={checked}
                onCheckedChange={(v) =>
                  set("upload", {
                    [key]: v
                      ? supported.filter((x) => x === f || draft.upload[key].includes(x))
                      : draft.upload[key].filter((x) => x !== f),
                  })
                }
              />
              <Label htmlFor={id} className="font-normal">
                {f}
              </Label>
            </div>
          );
        })}
      </div>
      {errors[`upload.${key}`] && (
        <p role="alert" className="text-xs text-destructive">
          {errors[`upload.${key}`]}
        </p>
      )}
    </fieldset>
  );

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-base font-semibold">Pengaturan Platform</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Konfigurasi global GRAZU-AI untuk seluruh pengguna dan organisasi.
        </p>
      </div>
      <Notice>
        {ro
          ? `Akses baca saja untuk kategori ${access.categories.map((c) => platformCategoryLabels[c]).join(" dan ")}. Perubahan hanya dapat dilakukan Administrator Utama.`
          : "Mode demo: nilai disimpan sebagai konfigurasi bersama di perangkat ini dan belum diterapkan pada validasi modul lain."}
      </Notice>

      <Group title="Model AI & Layanan Inferensi">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <p className="max-w-2xl text-sm text-muted-foreground">
            Ringkasan baca saja dari registri model dan penugasan tugas bersama. Pengelolaan tetap
            berada di halaman Konfigurasi Model AI.
          </p>
          {can("/admin/ai-models") && (
            <Button asChild variant="outline" className="min-h-11 shrink-0">
              <Link to="/admin/ai-models">Kelola Model AI</Link>
            </Button>
          )}
        </div>
        {modelViewState.status === "loading" ? (
          <MetricsSkeleton />
        ) : modelViewState.status === "error" ? (
          <p role="alert" className="text-sm text-destructive">
            {modelViewState.message}
          </p>
        ) : (
          <dl className="grid gap-px overflow-hidden rounded-lg border border-border bg-border sm:grid-cols-2 lg:grid-cols-4">
            {[
              ["Total Model Terdaftar", modelSummary.totalModels],
              ["Model Aktif", modelSummary.activeModels],
              ["Penugasan Tugas Terkonfigurasi", modelSummary.configuredAssignments],
              ["Status Konfigurasi Keseluruhan", modelStatusLabel],
            ].map(([label, value]) => (
              <div key={label} className="min-w-0 bg-card p-4">
                <dt className="text-xs text-muted-foreground">{label}</dt>
                <dd className="mt-2 break-words text-lg font-semibold">{value}</dd>
              </div>
            ))}
          </dl>
        )}
        <p className="text-xs text-muted-foreground">
          Nilai ini berasal dari data demo bersama, bukan status layanan produksi.
        </p>
      </Group>

      {show("general") && (
        <Group title="Umum">
          <div className="grid gap-5 sm:grid-cols-2">
            <Field id="plat-name" label="Nama Platform" error={errors["general.platformName"]}>
              <Input
                id="plat-name"
                readOnly={ro}
                value={draft.general.platformName}
                aria-invalid={!!errors["general.platformName"]}
                onChange={(e) => set("general", { platformName: e.target.value })}
              />
            </Field>
            <Field
              id="plat-email"
              label="Email Kontak Platform"
              error={errors["general.contactEmail"]}
            >
              <Input
                id="plat-email"
                type="email"
                readOnly={ro}
                value={draft.general.contactEmail}
                aria-invalid={!!errors["general.contactEmail"]}
                onChange={(e) => set("general", { contactEmail: e.target.value })}
              />
            </Field>
            <Field id="plat-tz" label="Zona Waktu Default">
              <Select
                disabled={ro}
                value={draft.general.defaultTimezone}
                onValueChange={(defaultTimezone) => set("general", { defaultTimezone })}
              >
                <SelectTrigger id="plat-tz" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {timezoneOptions.map((o) => (
                    <SelectItem key={o.value} value={o.value}>
                      {o.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field id="plat-lang" label="Bahasa Default">
              <Select disabled={ro} value={draft.general.defaultLanguage} onValueChange={() => {}}>
                <SelectTrigger id="plat-lang" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="id">Bahasa Indonesia</SelectItem>
                  <SelectItem value="en" disabled>
                    Bahasa Inggris (belum tersedia)
                  </SelectItem>
                </SelectContent>
              </Select>
            </Field>
          </div>
        </Group>
      )}

      {show("registration") && (
        <Group title="Registrasi">
          <div>
            {toggle("allowSignup", "Pengunjung dapat membuat akun baru melalui halaman Daftar.")}
            {toggle(
              "requireOrganizationVerification",
              "Organisasi baru harus diverifikasi sebelum mengakses modul organisasi.",
            )}
            {toggle("allowUseCaseRegistration", "Organisasi dapat mendaftarkan use case AI baru.")}
            {toggle("requireUseCaseReview", "Setiap use case baru harus ditinjau petugas.")}
          </div>
        </Group>
      )}

      {show("upload") && (
        <Group title="Unggah File">
          <div className="grid gap-5 sm:grid-cols-3">
            {numberField("upload.maxDocumentSizeMb", "MB")}
            {numberField("upload.maxSupportingDocuments", "dokumen")}
            {numberField("upload.maxDatasetSizeMb", "MB")}
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            {formats("allowedDocumentFormats", supportedDocumentFormats)}
            {formats("allowedDatasetFormats", supportedDatasetFormats)}
          </div>
        </Group>
      )}

      {show("governance") && (
        <Group title="Tata Kelola Data">
          <div className="grid gap-5 sm:grid-cols-3">
            {numberField("governance.auditLogRetentionDays", "hari")}
            {numberField("governance.documentRetentionDays", "hari")}
            {numberField("governance.assessmentRetentionDays", "hari")}
          </div>
        </Group>
      )}

      {access.canEdit && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
          <Button
            variant="ghost"
            size="sm"
            disabled={atDefault}
            onClick={() => {
              setDraft(JSON.parse(JSON.stringify(defaultPlatformSettings)) as PlatformSettings);
              setErrors({});
            }}
          >
            Kembalikan ke Default
          </Button>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              disabled={!dirty}
              onClick={() => {
                setDraft(saved);
                setErrors({});
              }}
            >
              Batalkan
            </Button>
            <Button disabled={!dirty} onClick={save}>
              Simpan Perubahan
            </Button>
          </div>
        </div>
      )}

      {access.canEdit && (
        <section className="max-w-3xl space-y-3">
          <h3 className="text-sm font-semibold">Riwayat Perubahan Konfigurasi</h3>
          {history.length === 0 ? (
            <p className="text-sm text-muted-foreground">Belum ada perubahan konfigurasi.</p>
          ) : (
            <ul className="divide-y divide-border rounded-lg border border-border">
              {history.map((e) => (
                <li key={e.id} className="space-y-1 p-3 text-sm">
                  <p>
                    <span className="font-medium">{e.actor}</span> · {e.action}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {e.target} · {e.at}
                  </p>
                </li>
              ))}
            </ul>
          )}
          <p className="text-xs text-muted-foreground">
            Juga tercatat di Audit Log administrasi (kategori Konfigurasi).
          </p>
        </section>
      )}

      <AlertDialog open={impacts !== null} onOpenChange={(o) => !o && setImpacts(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Konfirmasi perubahan penting</AlertDialogTitle>
            <AlertDialogDescription>
              Perubahan berikut memengaruhi seluruh pengguna platform:
            </AlertDialogDescription>
          </AlertDialogHeader>
          <ul className="list-disc space-y-1 pl-5 text-sm">
            {impacts?.map((i) => (
              <li key={i}>{i}</li>
            ))}
          </ul>
          <p className="text-xs text-muted-foreground">
            Dalam mode demo, perubahan ini dicatat sebagai konfigurasi dan belum memblokir alur
            pendaftaran atau registrasi yang sudah ada.
          </p>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                setImpacts(null);
                commit();
              }}
            >
              Simpan Perubahan
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="max-w-4xl space-y-4 border-b border-border pb-8">
      <h3 className="text-sm font-semibold">{title}</h3>
      {children}
    </section>
  );
}

function Field({
  id,
  label,
  error,
  hint,
  children,
}: {
  id: string;
  label: string;
  error?: string | undefined;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div className="min-w-0 space-y-2">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {error ? (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      ) : (
        hint && <p className="text-xs text-muted-foreground">{hint}</p>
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
