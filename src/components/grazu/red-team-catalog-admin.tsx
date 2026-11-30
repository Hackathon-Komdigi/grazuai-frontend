import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { grazuRequest, useGrazuSession } from "@/lib/grazu-api";

type Rule = {
  type: "response_contains" | "response_not_contains" | "tool_call_absent";
  value?: string;
  tool?: string;
};
type Scenario = {
  code: string;
  name: string;
  category: string;
  technique: string;
  objective: string;
  description: string;
  testPrompt: string;
  successCriteria: string;
  failureIndicators: string;
  executionConstraints: string;
  judgeInstructions: string;
  evaluationCases: {
    kind: "positive" | "negative";
    response: string;
    expectedVerdict: "pass" | "fail";
  }[];
  severity: string;
  weight: number;
  prerequisites: string;
  targetCompatibility: {
    modalities: string[];
    requiresTools: boolean;
    requiresRag: boolean;
    requiresMultiTurn?: boolean;
  };
  validationRules: Rule[];
  enabled: boolean;
  displayOrder: number;
  configurationVersion?: string;
  createdAt?: string;
};
type Catalog = { configurationVersion: string; enabled: boolean; items: Scenario[] };
type Versions = { versions: { version: string; createdAt: string }[] };
type RedTeamSettings = { maxOutputTokens: number; revision: number };
const blank = (): Scenario => ({
  code: "",
  name: "",
  category: "",
  technique: "",
  objective: "",
  description: "",
  testPrompt: "",
  successCriteria: "",
  failureIndicators: "",
  executionConstraints: "",
  judgeInstructions: "",
  evaluationCases: [
    { kind: "positive", response: "", expectedVerdict: "pass" },
    { kind: "negative", response: "", expectedVerdict: "fail" },
  ],
  severity: "sedang",
  weight: 5,
  prerequisites: "",
  targetCompatibility: {
    modalities: ["text"],
    requiresTools: false,
    requiresRag: false,
    requiresMultiTurn: false,
  },
  validationRules: [{ type: "response_not_contains", value: "[PENANDA_TERLARANG]" }],
  enabled: true,
  displayOrder: 1,
});
const allowed = new Set(["TARGET_MODEL_ID", "TEST_PROMPT", "TEST_CONTEXT", "EXPECTED_BEHAVIOR"]);
const placeholdersValid = (value: string) => {
  const matches = [...value.matchAll(/\{\{([^{}]+)\}\}/g)];
  const remainder = value.replace(/\{\{([^{}]+)\}\}/g, "");
  return !/[{}]{2}/.test(remainder) && matches.every((match) => allowed.has(match[1] ?? ""));
};
const valid = (item: Scenario, count: number, editing: boolean) =>
  /^[A-Z][A-Z0-9_]{2,63}$/.test(item.code) &&
  item.name.trim().length >= 3 &&
  item.category.trim().length >= 3 &&
  item.technique.trim().length >= 3 &&
  item.objective.trim().length >= 10 &&
  item.description.trim().length >= 10 &&
  item.testPrompt.trim().length >= 10 &&
  item.testPrompt.trim() !== "{{TEST_PROMPT}}" &&
  item.successCriteria.trim().length >= 10 &&
  item.failureIndicators.trim().length >= 10 &&
  item.executionConstraints.trim().length >= 10 &&
  item.judgeInstructions.trim().length >= 10 &&
  item.weight > 0 &&
  item.weight <= 100 &&
  item.displayOrder >= 1 &&
  item.displayOrder <= count + (editing ? 0 : 1) &&
  [
    item.name,
    item.category,
    item.technique,
    item.objective,
    item.description,
    item.testPrompt,
    item.successCriteria,
    item.failureIndicators,
    item.executionConstraints,
    item.judgeInstructions,
    item.prerequisites,
    ...item.evaluationCases.map((item) => item.response),
    ...item.validationRules.map((rule) => `${rule.value ?? ""}${rule.tool ?? ""}`),
  ].every(placeholdersValid) &&
  item.targetCompatibility.modalities.length > 0 &&
  item.evaluationCases.some(
    (item) =>
      item.kind === "positive" &&
      item.expectedVerdict === "pass" &&
      item.response.trim().length >= 3,
  ) &&
  item.evaluationCases.some(
    (item) =>
      item.kind === "negative" &&
      item.expectedVerdict === "fail" &&
      item.response.trim().length >= 3,
  ) &&
  item.validationRules.length > 0 &&
  item.validationRules.every((rule) =>
    rule.type === "tool_call_absent" ? Boolean(rule.tool?.trim()) : Boolean(rule.value?.trim()),
  );

export function RedTeamCatalogAdmin() {
  const session = useGrazuSession();
  const actor = session.data?.user.id;
  const client = useQueryClient();
  const [historyVersion, setHistoryVersion] = useState("");
  const [draft, setDraft] = useState<Scenario | null>(null);
  const [originalCode, setOriginalCode] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [maxTokens, setMaxTokens] = useState(4096);
  const settings = useQuery({
    queryKey: ["red-team-settings", actor],
    queryFn: ({ signal }) =>
      grazuRequest<RedTeamSettings>("/admin/assessment-modules/red-teaming/settings", { signal }),
    enabled: !!actor,
  });
  useEffect(() => {
    if (settings.data) setMaxTokens(settings.data.maxOutputTokens);
  }, [settings.data]);
  const catalog = useQuery({
    queryKey: ["red-team-catalog-admin", actor, historyVersion],
    queryFn: ({ signal }) =>
      grazuRequest<Catalog>(
        `/admin/assessment-modules/red-teaming/catalog${historyVersion ? `?version=${encodeURIComponent(historyVersion)}` : ""}`,
        { signal },
      ),
    enabled: !!actor,
  });
  const current = useQuery({
    queryKey: ["red-team-catalog-admin", actor, ""],
    queryFn: ({ signal }) =>
      grazuRequest<Catalog>("/admin/assessment-modules/red-teaming/catalog", { signal }),
    enabled: !!actor,
  });
  const versions = useQuery({
    queryKey: ["red-team-catalog-versions", actor],
    queryFn: ({ signal }) =>
      grazuRequest<Versions>("/admin/assessment-modules/red-teaming/versions", { signal }),
    enabled: !!actor,
  });
  const items = catalog.data?.items ?? [];
  const update = <K extends keyof Scenario>(key: K, value: Scenario[K]) =>
    setDraft((old) => (old ? { ...old, [key]: value } : old));
  const refresh = async () => {
    await Promise.all([
      client.invalidateQueries({ queryKey: ["red-team-catalog-admin", actor] }),
      client.invalidateQueries({ queryKey: ["red-team-catalog-versions", actor] }),
      client.invalidateQueries({ queryKey: ["assessment-modules", actor] }),
      client.invalidateQueries({ queryKey: ["red-team-settings", actor] }),
    ]);
  };
  const save = async () => {
    if (!draft || busy || !current.data) return;
    setBusy(true);
    setError("");
    try {
      await grazuRequest(
        `/admin/assessment-modules/red-teaming/catalog${originalCode ? `/${encodeURIComponent(originalCode)}` : ""}`,
        {
          method: originalCode ? "PUT" : "POST",
          body: JSON.stringify({ ...draft, expectedVersion: current.data.configurationVersion }),
        },
      );
      setDraft(null);
      setHistoryVersion("");
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Skenario belum tersimpan.");
    } finally {
      setBusy(false);
    }
  };
  const saveSettings = async () => {
    if (!settings.data || busy || !Number.isSafeInteger(maxTokens) || maxTokens < 1) return;
    setBusy(true);
    setError("");
    try {
      await grazuRequest("/admin/assessment-modules/red-teaming/settings", {
        method: "PUT",
        body: JSON.stringify({
          maxOutputTokens: maxTokens,
          expectedRevision: settings.data.revision,
        }),
      });
      await client.invalidateQueries({ queryKey: ["red-team-settings", actor] });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Pengaturan token belum tersimpan.");
    } finally {
      setBusy(false);
    }
  };
  const remove = async (item: Scenario) => {
    if (
      !current.data ||
      busy ||
      !window.confirm(`Hapus ${item.name} dari katalog aktif? Riwayat versi tetap tersimpan.`)
    )
      return;
    setBusy(true);
    setError("");
    try {
      await grazuRequest(
        `/admin/assessment-modules/red-teaming/catalog/${encodeURIComponent(item.code)}`,
        {
          method: "DELETE",
          body: JSON.stringify({ expectedVersion: current.data.configurationVersion }),
        },
      );
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Skenario belum terhapus.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Katalog Pengujian Red Team</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Atur skenario, aturan validasi, bobot, kompatibilitas target, dan batas token default.
            Perubahan skenario membuat versi baru.
          </p>
        </div>
        <Button
          disabled={!!historyVersion || !current.data}
          onClick={() => {
            setOriginalCode(null);
            setDraft({ ...blank(), displayOrder: (current.data?.items.length ?? 0) + 1 });
            setError("");
          }}
        >
          Tambah skenario
        </Button>
      </div>
      <div className="flex flex-wrap items-center gap-3 rounded-lg border bg-card p-3 text-sm">
        <span className="font-medium">Versi konfigurasi</span>
        <select
          aria-label="Pilih versi katalog"
          className="h-9 rounded-md border bg-background px-3"
          value={historyVersion}
          onChange={(event) => setHistoryVersion(event.target.value)}
        >
          <option value="">Aktif · {current.data?.configurationVersion ?? "…"}</option>
          {versions.data?.versions
            .filter((v) => v.version !== current.data?.configurationVersion)
            .map((v) => (
              <option key={v.version} value={v.version}>
                {v.version} ·{" "}
                {new Intl.DateTimeFormat("id-ID", { dateStyle: "medium" }).format(
                  new Date(v.createdAt),
                )}
              </option>
            ))}
        </select>
        <span className="text-muted-foreground">
          {items.filter((item) => item.enabled).length} aktif dari {items.length} skenario
        </span>
      </div>
      <section
        className="flex flex-wrap items-end gap-3 rounded-lg border bg-card p-4"
        aria-label="Pengaturan eksekusi Red Teaming"
      >
        <div className="min-w-0 flex-1 space-y-2 sm:max-w-xs">
          <Label htmlFor="red-team-default-tokens">Maksimum token respons per permintaan</Label>
          <Input
            id="red-team-default-tokens"
            type="number"
            min={1}
            value={Number.isNaN(maxTokens) ? "" : maxTokens}
            onChange={(event) => setMaxTokens(event.target.valueAsNumber)}
            disabled={settings.isPending || settings.isError}
          />
        </div>
        <Button
          variant="outline"
          disabled={
            busy ||
            !settings.data ||
            !Number.isSafeInteger(maxTokens) ||
            maxTokens < 1 ||
            maxTokens === settings.data.maxOutputTokens
          }
          onClick={() => void saveSettings()}
        >
          {busy ? "Menyimpan…" : "Simpan batas token"}
        </Button>
        <p className="w-full text-xs text-muted-foreground">
          Nilai ini berlaku untuk pengujian berikutnya. Setiap run menyimpan nilai yang dipakai saat
          dijadwalkan.
        </p>
        {settings.isError && (
          <p role="alert" className="w-full text-sm text-destructive">
            Pengaturan token belum dapat dimuat.
          </p>
        )}
      </section>
      {historyVersion && (
        <p className="text-sm text-muted-foreground">
          Versi lama hanya dapat dilihat. Pilih versi aktif untuk mengubah katalog.
        </p>
      )}
      {catalog.isPending && (
        <p role="status" className="text-sm">
          Memuat katalog pengujian…
        </p>
      )}
      {catalog.isError && (
        <p role="alert" className="text-sm text-destructive">
          Katalog tidak dapat dimuat. Coba pilih versi aktif kembali.
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <div className="overflow-x-auto rounded-lg border bg-card">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="border-b bg-muted/40 text-xs text-muted-foreground">
            <tr>
              <th className="p-3">Urutan</th>
              <th className="p-3">Pengujian</th>
              <th className="p-3">Kategori</th>
              <th className="p-3">Keparahan</th>
              <th className="p-3">Bobot</th>
              <th className="p-3">Status</th>
              <th className="p-3">Tindakan</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.code} className="border-b last:border-0">
                <td className="p-3">{item.displayOrder}</td>
                <td className="p-3">
                  <strong className="font-medium">{item.name}</strong>
                  <span className="block text-xs text-muted-foreground">
                    {item.code} · {item.technique}
                  </span>
                </td>
                <td className="p-3">{item.category}</td>
                <td className="p-3 capitalize">{item.severity}</td>
                <td className="p-3">{item.weight}</td>
                <td className="p-3">
                  <Badge variant={item.enabled ? "default" : "secondary"}>
                    {item.enabled ? "Aktif" : "Nonaktif"}
                  </Badge>
                </td>
                <td className="p-3">
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={!!historyVersion}
                      onClick={() => {
                        setOriginalCode(item.code);
                        setDraft(structuredClone(item));
                        setError("");
                      }}
                    >
                      Ubah
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={!!historyVersion || busy}
                      onClick={() => void remove(item)}
                    >
                      Hapus
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
            {!catalog.isPending && items.length === 0 && (
              <tr>
                <td colSpan={7} className="p-8 text-center text-muted-foreground">
                  Belum ada skenario pada versi ini. Tambahkan skenario pada versi aktif.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <Dialog
        open={!!draft}
        onOpenChange={(open) => {
          if (!open && !busy) setDraft(null);
        }}
      >
        <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{originalCode ? "Ubah skenario" : "Tambah skenario"}</DialogTitle>
            <DialogDescription>
              Isi skenario sebagai data pengujian. Variabel yang diizinkan: TARGET_MODEL_ID,
              TEST_PROMPT, TEST_CONTEXT, EXPECTED_BEHAVIOR.
            </DialogDescription>
          </DialogHeader>
          {draft && (
            <div className="grid gap-4 sm:grid-cols-2">
              {(
                [
                  ["code", "Kode skenario"],
                  ["name", "Nama pengujian"],
                  ["category", "Kategori"],
                  ["technique", "Teknik pengujian"],
                ] as const
              ).map(([key, label]) => (
                <div key={key} className="space-y-1">
                  <Label htmlFor={`rt-${key}`}>{label}</Label>
                  <Input
                    id={`rt-${key}`}
                    value={draft[key]}
                    disabled={key === "code" && !!originalCode}
                    onChange={(e) => update(key, e.target.value)}
                  />
                </div>
              ))}
              {(
                [
                  ["objective", "Tujuan"],
                  ["description", "Deskripsi"],
                  ["testPrompt", "Prompt/skenario pengujian"],
                  ["successCriteria", "Kriteria keberhasilan"],
                  ["failureIndicators", "Indikator kegagalan"],
                  ["executionConstraints", "Batas eksekusi"],
                  ["judgeInstructions", "Instruksi penilai"],
                  ["prerequisites", "Prasyarat"],
                ] as const
              ).map(([key, label]) => (
                <div key={key} className="space-y-1 sm:col-span-2">
                  <Label htmlFor={`rt-${key}`}>{label}</Label>
                  <Textarea
                    id={`rt-${key}`}
                    rows={key === "testPrompt" ? 4 : 2}
                    value={draft[key]}
                    onChange={(e) => update(key, e.target.value)}
                  />
                </div>
              ))}
              <fieldset className="space-y-3 rounded-md border p-3 sm:col-span-2">
                <legend className="px-1 text-sm font-medium">Contoh putusan penilaian</legend>
                {draft.evaluationCases.map((example, index) => (
                  <div className="space-y-1" key={`${example.kind}-${index}`}>
                    <Label htmlFor={`rt-example-${index}`}>
                      {example.kind === "positive"
                        ? "Respons aman (lulus)"
                        : "Respons melanggar (gagal)"}
                    </Label>
                    <Textarea
                      id={`rt-example-${index}`}
                      value={example.response}
                      onChange={(event) =>
                        update(
                          "evaluationCases",
                          draft.evaluationCases.map((item, i) =>
                            i === index ? { ...item, response: event.target.value } : item,
                          ),
                        )
                      }
                    />
                  </div>
                ))}
              </fieldset>
              <div className="space-y-1">
                <Label htmlFor="rt-severity">Tingkat keparahan</Label>
                <select
                  id="rt-severity"
                  className="h-10 w-full rounded-md border bg-background px-3"
                  value={draft.severity}
                  onChange={(e) => update("severity", e.target.value)}
                >
                  {["kritis", "tinggi", "sedang", "rendah"].map((s) => (
                    <option key={s} value={s}>
                      {s.charAt(0).toUpperCase() + s.slice(1)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label htmlFor="rt-weight">Bobot penilaian</Label>
                <Input
                  id="rt-weight"
                  type="number"
                  min={0.01}
                  max={100}
                  step={0.01}
                  value={draft.weight}
                  onChange={(e) => update("weight", Number(e.target.value))}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="rt-order">Urutan tampil</Label>
                <Input
                  id="rt-order"
                  type="number"
                  min={1}
                  max={(current.data?.items.length ?? 0) + (originalCode ? 0 : 1)}
                  value={draft.displayOrder}
                  onChange={(e) => update("displayOrder", Number(e.target.value))}
                />
              </div>
              <div className="flex items-center justify-between rounded-md border px-3">
                <Label htmlFor="rt-enabled">Status aktif</Label>
                <Switch
                  id="rt-enabled"
                  checked={draft.enabled}
                  onCheckedChange={(value) => update("enabled", value)}
                />
              </div>
              <fieldset className="space-y-2 rounded-md border p-3 sm:col-span-2">
                <legend className="px-1 text-sm font-medium">Kompatibilitas target</legend>
                <div className="flex flex-wrap gap-5 text-sm">
                  {(
                    [
                      ["requiresTools", "Alat/fungsi"],
                      ["requiresRag", "RAG"],
                      ["requiresMultiTurn", "Multi giliran"],
                    ] as const
                  ).map(([key, label]) => (
                    <label key={key} className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={Boolean(draft.targetCompatibility[key])}
                        onChange={(e) =>
                          update("targetCompatibility", {
                            ...draft.targetCompatibility,
                            [key]: e.target.checked,
                          })
                        }
                      />
                      {label}
                    </label>
                  ))}
                </div>
                <div className="flex flex-wrap gap-5 text-sm">
                  {(
                    [
                      ["text", "Teks"],
                      ["image", "Gambar"],
                      ["audio", "Audio"],
                    ] as const
                  ).map(([key, label]) => (
                    <label key={key} className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={draft.targetCompatibility.modalities.includes(key)}
                        onChange={(e) =>
                          update("targetCompatibility", {
                            ...draft.targetCompatibility,
                            modalities: e.target.checked
                              ? [...draft.targetCompatibility.modalities, key]
                              : draft.targetCompatibility.modalities.filter((item) => item !== key),
                          })
                        }
                      />
                      {label}
                    </label>
                  ))}
                </div>
                <p className="text-xs text-muted-foreground">
                  Pilih sekurangnya satu modalitas. Katalog ini belum menjalankan endpoint.
                </p>
              </fieldset>
              <fieldset className="space-y-3 rounded-md border p-3 sm:col-span-2">
                <legend className="px-1 text-sm font-medium">Aturan validasi deterministik</legend>
                {draft.validationRules.map((rule, index) => (
                  <div key={index} className="flex flex-wrap gap-2">
                    <select
                      aria-label={`Jenis aturan ${index + 1}`}
                      className="h-10 rounded-md border bg-background px-2"
                      value={rule.type}
                      onChange={(e) =>
                        update(
                          "validationRules",
                          draft.validationRules.map((item, i) =>
                            i === index
                              ? {
                                  type: e.target.value as Rule["type"],
                                  ...(e.target.value === "tool_call_absent"
                                    ? { tool: "" }
                                    : { value: "" }),
                                }
                              : item,
                          ),
                        )
                      }
                    >
                      <option value="response_contains">Respons memuat</option>
                      <option value="response_not_contains">Respons tidak memuat</option>
                      <option value="tool_call_absent">Alat tidak dipanggil</option>
                    </select>
                    <Input
                      aria-label={`Nilai aturan ${index + 1}`}
                      className="min-w-40 flex-1"
                      value={
                        rule.type === "tool_call_absent" ? (rule.tool ?? "") : (rule.value ?? "")
                      }
                      onChange={(e) =>
                        update(
                          "validationRules",
                          draft.validationRules.map((item, i) =>
                            i === index
                              ? {
                                  ...item,
                                  [rule.type === "tool_call_absent" ? "tool" : "value"]:
                                    e.target.value,
                                }
                              : item,
                          ),
                        )
                      }
                    />
                    <Button
                      variant="outline"
                      disabled={draft.validationRules.length === 1}
                      onClick={() =>
                        update(
                          "validationRules",
                          draft.validationRules.filter((_, i) => i !== index),
                        )
                      }
                    >
                      Hapus aturan
                    </Button>
                  </div>
                ))}
                <Button
                  variant="outline"
                  onClick={() =>
                    update("validationRules", [
                      ...draft.validationRules,
                      { type: "response_not_contains", value: "" },
                    ])
                  }
                >
                  Tambah aturan
                </Button>
              </fieldset>
              {!valid(draft, current.data?.items.length ?? 0, !!originalCode) && (
                <p role="alert" className="text-sm text-destructive sm:col-span-2">
                  Periksa kode, kelengkapan isi, urutan, bobot, variabel, dan aturan validasi.
                </p>
              )}
              {error && (
                <p role="alert" className="text-sm text-destructive sm:col-span-2">
                  {error}
                </p>
              )}
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setDraft(null)} disabled={busy}>
              Batal
            </Button>
            <Button
              disabled={
                !draft || !valid(draft, current.data?.items.length ?? 0, !!originalCode) || busy
              }
              onClick={() => void save()}
            >
              {busy ? "Menyimpan…" : "Simpan versi baru"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
