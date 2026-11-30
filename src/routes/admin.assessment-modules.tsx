import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { ChevronDown, ClipboardList, Pencil, RotateCcw } from "lucide-react";
import { RequireGrazuPermission } from "@/components/grazu/require-grazu-permission";
import { FormSkeleton } from "@/components/grazu/loading";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import { GrazuApiError, grazuRequest, useGrazuSession } from "@/lib/grazu-api";
import { accountRole } from "@/lib/real-access";
import { pageHead } from "@/lib/grazu-navigation";
import { RedTeamCatalogAdmin } from "@/components/grazu/red-team-catalog-admin";

export const Route = createFileRoute("/admin/assessment-modules")({
  head: () =>
    pageHead("Manajemen Modul Penilaian", "Kelola kriteria dan instruksi modul penilaian."),
  component: () => (
    <RequireGrazuPermission permission="platform.settings.manage">
      <AssessmentModulesPage />
    </RequireGrazuPermission>
  ),
});

type ModuleID = "risk" | "ethics" | "red_teaming" | "devsecops" | "compliance";
type Module = {
  id: ModuleID;
  displayName: string;
  referenceRegulation: string;
  enabled: boolean;
  configurationVersion: string;
  updatedAt: string;
  criteriaCount: number;
};
type Criterion = {
  id: string;
  displayName: string;
  description: string;
  userPrompt: string;
  enabled: boolean;
  displayOrder: number;
  configurationVersion: string;
  updatedAt: string;
  updatedBy: string | null;
  updatedByName: string | null;
  referenceRegulation: string;
};
type List = { modules: Module[]; riskCriteria: Criterion[]; ethicsCriteria: Criterion[]; riskFindingStates: string[] };
type Draft = Pick<
  Criterion,
  "displayName" | "description" | "userPrompt" | "enabled" | "displayOrder"
>;
const tabs: { id: ModuleID; label: string }[] = [
  { id: "risk", label: "Penilaian Risiko" },
  { id: "ethics", label: "Etika AI" },
  { id: "red_teaming", label: "AI Red Teaming" },
  { id: "devsecops", label: "AI DevSecOps" },
  { id: "compliance", label: "Kepatuhan Regulasi" },
];
const dateText = (value: string) =>
  new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short" }).format(
    new Date(value),
  );
const errorText = (error: unknown) =>
  error instanceof GrazuApiError && error.status === 409
    ? "Konfigurasi diubah oleh admin lain. Muat ulang data sebelum menyimpan."
    : error instanceof Error
      ? error.message
      : "Perubahan belum dapat disimpan.";
const validDraft = (draft: Draft, maxOrder: number) => {
  const size = (text: string) => Array.from(text.trim()).length;
  return (
    size(draft.displayName) >= 3 &&
    size(draft.displayName) <= 120 &&
    size(draft.description) >= 10 &&
    size(draft.description) <= 500 &&
    size(draft.userPrompt) >= 20 &&
    size(draft.userPrompt) <= 4000 &&
    !/\{\{|\}\}/.test(draft.displayName + draft.description + draft.userPrompt) &&
    draft.displayOrder >= 1 &&
    draft.displayOrder <= maxOrder
  );
};

function AssessmentModulesPage() {
  const session = useGrazuSession();
  const client = useQueryClient();
  const [selected, setSelected] = useState<Criterion | null>(null);
  const [selectedModule, setSelectedModule] = useState<"risk" | "ethics">("risk");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const role = accountRole(session.data);
  const permitted = role === "admin" || role === "superadmin";
  const actor = session.data?.user.id ?? "";
  const query = useQuery({
    queryKey: ["assessment-modules", actor],
    queryFn: ({ signal }) => grazuRequest<List>("/admin/assessment-modules", { signal }),
    enabled: permitted && !!actor,
  });
  if (!permitted)
    return (
      <div role="alert" className="rounded-lg border p-6">
        Akses hanya tersedia untuk Admin dan Superadmin.
      </div>
    );
  const modules = new Map(query.data?.modules.map((module) => [module.id, module]));
  const risk = modules.get("risk");
  const criteria = query.data?.riskCriteria ?? [];
  const ethics = modules.get("ethics");
  const ethicsCriteria = query.data?.ethicsCriteria ?? [];
  const openEditor = (item: Criterion, moduleID: "risk" | "ethics") => {
    setSelectedModule(moduleID);
    setSelected(item);
    setDraft({
      displayName: item.displayName,
      description: item.description,
      userPrompt: item.userPrompt,
      enabled: item.enabled,
      displayOrder: item.displayOrder,
    });
    setError("");
    setNotice("");
  };
  const save = async () => {
    if (!selected || !draft || saving) return;
    setSaving(true);
    setError("");
    try {
      await grazuRequest(`/admin/assessment-modules/${selectedModule}/criteria/${selected.id}`, {
        method: "PUT",
        body: JSON.stringify({ expectedVersion: modules.get(selectedModule)?.configurationVersion, ...draft }),
      });
      await client.invalidateQueries({ queryKey: ["assessment-modules", actor] });
      setSelected(null);
      setDraft(null);
      setNotice("Perubahan kriteria berhasil disimpan sebagai versi konfigurasi baru.");
    } catch (cause) {
      setError(errorText(cause));
    } finally {
      setSaving(false);
      setConfirm(false);
    }
  };
  const saveEthicsPrompt = async (item: Criterion, userPrompt: string) => {
    await grazuRequest(`/admin/assessment-modules/ethics/criteria/${item.id}`, {
      method: "PUT",
      body: JSON.stringify({
        expectedVersion: ethics?.configurationVersion,
        displayName: item.displayName,
        description: item.description,
        userPrompt,
        enabled: item.enabled,
        displayOrder: item.displayOrder,
      }),
    });
    await client.invalidateQueries({ queryKey: ["assessment-modules", actor] });
    setNotice("Instruksi etika AI berhasil disimpan sebagai versi konfigurasi baru.");
  };
  return (
    <div className="mx-auto max-w-6xl space-y-6 pb-10">
      <header className="space-y-2">
        <div className="flex items-start gap-3">
          <div className="rounded-lg bg-emerald-700 p-2.5 text-white">
            <ClipboardList aria-hidden="true" className="size-5" />
          </div>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Manajemen Modul Penilaian</h1>
            <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
              Atur instruksi evaluasi dan pantau versi konfigurasi setiap modul. Perubahan kriteria
              berlaku untuk penilaian berikutnya.
            </p>
          </div>
        </div>
      </header>
      {notice && (
        <p
          role="status"
          className="rounded-md border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-100"
        >
          {notice}
        </p>
      )}
      {query.isPending && <FormSkeleton />}
      {query.isError && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-4 text-sm"
        >
          <span>{errorText(query.error)}</span>
          <Button variant="outline" onClick={() => query.refetch()}>
            <RotateCcw className="mr-2 size-4" />
            Coba lagi
          </Button>
        </div>
      )}
      {query.data && (
        <Tabs defaultValue="risk" className="space-y-5">
          <TabsList
            aria-label="Modul penilaian"
            className="flex h-auto flex-wrap justify-start gap-1 bg-muted/70 p-1.5"
          >
            {tabs.map((tab) => (
              <TabsTrigger
                key={tab.id}
                value={tab.id}
                className="min-h-10 flex-1 px-3 sm:flex-none"
              >
                {tab.label}
              </TabsTrigger>
            ))}
          </TabsList>
          <TabsContent value="risk" className="space-y-5">
            <section aria-label="Ringkasan modul risiko" className="grid gap-3 sm:grid-cols-3">
              <Summary
                label="Status modul"
                value={risk?.enabled ? "Aktif" : "Belum aktif"}
                detail="Konfigurasi Penilaian Risiko"
              />
              <Summary
                label="Kriteria aktif"
                value={`${criteria.filter((item) => item.enabled).length} dari ${criteria.length}`}
                detail="Identitas dasar tetap tersedia"
              />
              <Summary
                label="Versi konfigurasi"
                value={risk?.configurationVersion ?? "—"}
                detail={risk ? `Diperbarui ${dateText(risk.updatedAt)}` : "Belum tersedia"}
              />
            </section>
            <div>
              <div className="pb-4">
                <h2 className="font-semibold">Kriteria penilaian risiko</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Ubah instruksi, status, atau urutan. Riwayat versi sebelumnya tetap tersimpan.
                </p>
              </div>
              <CriteriaCards items={criteria} onEdit={(item) => openEditor(item, "risk")} />
            </div>
            <p className="rounded-lg border border-teal-200 bg-teal-50 px-4 py-3 text-sm text-teal-950 dark:border-teal-800 dark:bg-teal-950 dark:text-teal-100">
              Hasil kriteria kelak dibedakan sebagai <strong>Indikasi risiko</strong>,{" "}
              <strong>Tidak ditemukan indikasi dalam bukti yang diperiksa</strong>, atau{" "}
              <strong>Bukti belum cukup</strong>. Belum ada bobot atau skor kuantitatif yang
              ditetapkan.
            </p>
          </TabsContent>
          <TabsContent value="ethics" className="space-y-5">
            <section aria-label="Ringkasan modul etika AI" className="grid gap-3 sm:grid-cols-3">
              <Summary label="Modul" value={ethics?.displayName || "Penilaian Etika AI"} detail={`${ethics?.enabled ? "Konfigurasi aktif" : "Belum aktif"} · ${ethics?.referenceRegulation || "SE Menkominfo No. 9 Tahun 2023"}`} />
              <Summary label="Kriteria aktif" value={`${ethicsCriteria.filter((item) => item.enabled).length} dari ${ethicsCriteria.length}`} detail="Sembilan nilai etika" />
              <Summary label="Versi konfigurasi" value={ethics?.configurationVersion ?? "—"} detail={ethics ? `Diperbarui ${dateText(ethics.updatedAt)}` : "Belum tersedia"} />
            </section>
            <section className="space-y-4">
              <div>
                <h2 className="font-semibold">Kriteria penilaian etika AI</h2>
                <p className="mt-1 text-sm text-muted-foreground">Buka instruksi setiap nilai etika, lalu ubah prompt, status, atau urutannya. Versi sebelumnya tetap tersimpan.</p>
              </div>
              <CriteriaCards items={ethicsCriteria} onEdit={(item) => openEditor(item, "ethics")} onSavePrompt={saveEthicsPrompt} />
            </section>
          </TabsContent>
          <TabsContent value="red_teaming"><RedTeamCatalogAdmin /></TabsContent>
          {tabs
            .filter((tab) => tab.id !== "risk" && tab.id !== "ethics" && tab.id !== "red_teaming")
            .map((tab) => {
              const module = modules.get(tab.id);
              return (
                <TabsContent key={tab.id} value={tab.id}>
                  <section className="rounded-xl border bg-card p-6 sm:p-8">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <h2 className="text-lg font-semibold">{tab.label}</h2>
                      <Badge variant="secondary">{module?.enabled ? "Aktif" : "Belum aktif"}</Badge>
                    </div>
                    <p className="mt-2 text-sm text-muted-foreground">
                      Versi konfigurasi: {module?.configurationVersion ?? "—"}
                    </p>
                    <p className="mt-8 rounded-lg border border-dashed px-5 py-8 text-center text-sm text-muted-foreground">
                      Modul ini akan dikembangkan pada fase berikutnya.
                    </p>
                  </section>
                </TabsContent>
              );
            })}
        </Tabs>
      )}
      <Dialog
        open={!!selected}
        onOpenChange={(open) => {
          if (!open && !saving) {
            setSelected(null);
            setDraft(null);
            setError("");
          }
        }}
      >
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Ubah kriteria {selectedModule === "risk" ? "risiko" : "etika AI"}</DialogTitle>
            <DialogDescription>
              Perubahan akan membuat versi konfigurasi baru. ID kriteria dan riwayat lama tetap
              dipertahankan.
            </DialogDescription>
          </DialogHeader>
          {selected && draft && (
            <div className="space-y-4 py-1">
              <p className="text-xs text-muted-foreground">
                ID: {selected.id} · Versi saat ini: {modules.get(selectedModule)?.configurationVersion}
                {selected.referenceRegulation ? ` · Rujukan: ${selected.referenceRegulation}` : ""}
              </p>
              <div className="space-y-1.5">
                <Label htmlFor="criterion-name">Nama tampilan</Label>
                <Input
                  id="criterion-name"
                  value={draft.displayName}
                  maxLength={120}
                  onChange={(event) => setDraft({ ...draft, displayName: event.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="criterion-description">Deskripsi singkat</Label>
                <Textarea
                  id="criterion-description"
                  value={draft.description}
                  maxLength={500}
                  rows={2}
                  onChange={(event) => setDraft({ ...draft, description: event.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="criterion-prompt">Instruksi evaluasi</Label>
                <Textarea
                  id="criterion-prompt"
                  value={draft.userPrompt}
                  maxLength={4000}
                  rows={7}
                  onChange={(event) => setDraft({ ...draft, userPrompt: event.target.value })}
                />
                <p className="text-xs text-muted-foreground">
                  20–4.000 karakter. Jelaskan aspek yang dinilai dan cara menafsirkan bukti. Penanda variabel tidak diperbolehkan.
                </p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="criterion-order">Urutan tampil</Label>
                  <Input
                    id="criterion-order"
                    type="number"
                    min={1}
                  max={selectedModule === "risk" ? 5 : 9}
                    value={draft.displayOrder}
                    onChange={(event) =>
                      setDraft({ ...draft, displayOrder: Number(event.target.value) })
                    }
                  />
                  <p className="text-xs text-muted-foreground">
                    Jika urutan berubah, posisi kriteria lain akan bertukar.
                  </p>
                </div>
                <div className="flex items-center justify-between gap-3 rounded-md border px-3 py-2">
                  <Label htmlFor="criterion-enabled">Kriteria aktif</Label>
                  <Switch
                    id="criterion-enabled"
                    checked={draft.enabled}
                    onCheckedChange={(enabled) => setDraft({ ...draft, enabled })}
                  />
                </div>
              </div>
              {!validDraft(draft, selectedModule === "risk" ? 5 : 9) && (
                <p role="alert" className="text-sm text-destructive">
                  Periksa panjang nama, deskripsi, instruksi, dan urutan 1–{selectedModule === "risk" ? 5 : 9}.
                </p>
              )}
              {error && (
                <p role="alert" className="text-sm text-destructive">
                  {error}
                </p>
              )}
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setSelected(null)} disabled={saving}>
              Batal
            </Button>
            <Button variant="outline" disabled={saving || !selected} onClick={() => {
              if (selected) setDraft({ displayName: selected.displayName, description: selected.description, userPrompt: selected.userPrompt, enabled: selected.enabled, displayOrder: selected.displayOrder });
              setError("");
            }}>
              <RotateCcw className="mr-2 size-4" /> Atur ulang
            </Button>
            <Button
              className="bg-emerald-700 hover:bg-emerald-800"
              onClick={() => setConfirm(true)}
              disabled={!draft || !validDraft(draft, selectedModule === "risk" ? 5 : 9) || saving}
            >
              Simpan perubahan
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <AlertDialog open={confirm} onOpenChange={setConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Simpan versi konfigurasi baru?</AlertDialogTitle>
            <AlertDialogDescription>
              Perubahan pada {selected?.displayName} akan berlaku untuk penilaian berikutnya.
              Penilaian yang sudah ada tetap merujuk versi sebelumnya.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={saving}>Kembali</AlertDialogCancel>
            <AlertDialogAction
              onClick={(event) => {
                event.preventDefault();
                void save();
              }}
              disabled={saving}
              className="bg-emerald-700 hover:bg-emerald-800"
            >
              {saving ? "Menyimpan…" : "Ya, simpan"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
function Summary({ label, value, detail }: { label: string; value: string; detail: string }) {
  return (
    <div className="rounded-lg border bg-card px-5 py-4">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p className="mt-2 text-xl font-semibold text-emerald-800 dark:text-emerald-200">{value}</p>
      <p className="mt-1 text-xs text-muted-foreground">{detail}</p>
    </div>
  );
}

type CriteriaCardsProps = {
  items: Criterion[];
  onEdit: (item: Criterion) => void;
  onSavePrompt?: (item: Criterion, prompt: string) => Promise<void>;
};
function CriteriaCards({ items, onEdit, onSavePrompt }: CriteriaCardsProps) {
  return (
    <ol className="grid gap-4">
      {items.map((item) => (
        <CriterionCard key={item.id} item={item} onEdit={onEdit} onSavePrompt={onSavePrompt} />
      ))}
    </ol>
  );
}
function CriterionCard({ item, onEdit, onSavePrompt }: { item: Criterion; onEdit: (item: Criterion) => void; onSavePrompt: ((item: Criterion, prompt: string) => Promise<void>) | undefined }) {
  const [prompt, setPrompt] = useState(item.userPrompt);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => setPrompt(item.userPrompt), [item.userPrompt]);
  const validPrompt = prompt.trim().length >= 20 && prompt.trim().length <= 4000 && !/\{\{|\}\}/.test(prompt);
  const savePrompt = async () => {
    if (!onSavePrompt || saving || !validPrompt || prompt === item.userPrompt) return;
    setSaving(true);
    setError("");
    try {
      await onSavePrompt(item, prompt);
    } catch (cause) {
      setError(errorText(cause));
    } finally {
      setSaving(false);
    }
  };
  return (
        <li className="rounded-xl border bg-card px-5 py-5 sm:px-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex min-w-0 gap-4">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-emerald-50 text-sm font-semibold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">
                {item.displayOrder}
              </span>
              <div className="min-w-0 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-medium">{item.displayName}</h3>
                  <Badge variant={item.enabled ? "default" : "secondary"} className={item.enabled ? "bg-emerald-700 hover:bg-emerald-700" : ""}>
                    {item.enabled ? "Aktif" : "Nonaktif"}
                  </Badge>
                </div>
                <p className="text-sm text-muted-foreground">{item.description}</p>
                <p className="text-xs text-muted-foreground">
                  ID: {item.id} · {item.configurationVersion} · Diperbarui {dateText(item.updatedAt)}
                  {item.updatedByName ? ` oleh ${item.updatedByName}` : ""}
                </p>
              </div>
            </div>
            <Button variant="outline" className="min-h-10 shrink-0" onClick={() => onEdit(item)} aria-label={`Ubah kriteria ${item.displayName}`}>
              <Pencil className="mr-2 size-4" /> Ubah
            </Button>
          </div>
          <Collapsible className="mt-3 pl-12">
            <CollapsibleTrigger asChild>
              <Button variant="ghost" size="sm" className="px-0 text-emerald-800 hover:text-emerald-900 dark:text-emerald-200" aria-label={`Buka instruksi ${item.displayName}`}>
                <ChevronDown className="mr-2 size-4" /> {onSavePrompt ? "Ubah instruksi evaluasi" : "Lihat instruksi evaluasi"}
              </Button>
            </CollapsibleTrigger>
            <CollapsibleContent className="space-y-2 pt-2">
              {onSavePrompt ? (
                <>
                  <Label htmlFor={`prompt-${item.id}`}>Instruksi evaluasi {item.displayName}</Label>
                  <Textarea id={`prompt-${item.id}`} value={prompt} onChange={(event) => setPrompt(event.target.value)} maxLength={4000} rows={5} disabled={saving} />
                  {!validPrompt && <p role="alert" className="text-xs text-destructive">Instruksi harus berisi 20–4.000 karakter tanpa penanda variabel.</p>}
                  {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" className="bg-emerald-700 hover:bg-emerald-800" disabled={saving || !validPrompt || prompt === item.userPrompt} onClick={() => void savePrompt()}>{saving ? "Menyimpan…" : "Simpan instruksi"}</Button>
                    <Button size="sm" variant="outline" disabled={saving || prompt === item.userPrompt} onClick={() => { setPrompt(item.userPrompt); setError(""); }}>Atur ulang</Button>
                  </div>
                </>
              ) : <p className="whitespace-pre-wrap rounded-md bg-muted/60 p-3 text-sm leading-relaxed">{item.userPrompt}</p>}
              {item.referenceRegulation && <p className="mt-2 text-xs text-muted-foreground">Rujukan: {item.referenceRegulation}</p>}
            </CollapsibleContent>
          </Collapsible>
        </li>
  );
}
