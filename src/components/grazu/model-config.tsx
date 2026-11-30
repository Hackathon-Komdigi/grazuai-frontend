import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useDemoRole } from "@/lib/demo-roles";
import { redTests } from "@/lib/red-teaming";
import {
  accessMethodOptions,
  apiFormatOptions,
  authTypeOptions,
  coordinatorContact,
  needsCredential,
  usesEndpoint,
  usesHuggingFace,
  type LLMConfiguration,
} from "@/lib/llm-config";
import {
  canPrepareTesting,
  markModelVerified,
  readinessClass,
  readinessOf,
  savePreparation,
  toLLMConfiguration,
  type ModelView,
} from "@/lib/registered-models";

export const environmentLabel = (env: string) =>
  ({ development: "Development", staging: "Staging", production: "Production" })[env] ?? "—";

const authLabel = (config: LLMConfiguration, credentialConfigured: boolean) => {
  const label = authTypeOptions.find((o) => o.value === config.endpoint.authType)?.label ?? "—";
  if (!needsCredential(config.endpoint.authType)) return label;
  return `${label} · ${credentialConfigured ? "Autentikasi telah dikonfigurasi" : "Kredensial belum diisi"}`;
};

/** Never includes secret values; credentials appear only as a configured indicator. */
export function modelSummaryRows(
  config: LLMConfiguration,
  credentialConfigured: boolean,
): [string, string][] {
  const rows: [string, string][] = [
    [
      "Metode akses model",
      accessMethodOptions.find((o) => o.value === config.accessMethod)?.label ?? "Belum dipilih",
    ],
  ];
  if (usesEndpoint(config.accessMethod)) {
    const ep = config.endpoint;
    rows.push(
      [
        "Tipe kompatibilitas API",
        apiFormatOptions.find((o) => o.value === ep.apiFormat)?.label ?? "—",
      ],
      ["URL endpoint", ep.url.trim() || "—"],
      ["HTTP method", ep.method],
      ["Tipe autentikasi", authLabel(config, credentialConfigured)],
      ["Model ID", ep.modelId.trim() || "—"],
    );
  }
  if (usesHuggingFace(config.accessMethod)) {
    const hf = config.huggingFace;
    rows.push(
      ["Repositori Hugging Face", hf.repositoryUrl.trim() || "—"],
      ["Model ID Hugging Face", hf.modelId.trim() || "—"],
      ["Versi / revisi model", hf.revision.trim() || "main"],
      ["Visibilitas model", hf.visibility === "public" ? "Publik" : "Privat / Gated"],
    );
  }
  const auth = config.authorization;
  const coordinator = coordinatorContact(auth);
  rows.push(
    ["Catatan teknis", config.technicalNotes.trim() || "—"],
    [
      "Otorisasi pengujian",
      auth.confirmed ? `Diberikan · ${environmentLabel(auth.environment)}` : "Belum diberikan",
    ],
    ["Ruang lingkup otorisasi", auth.scopeLimits.trim() || "—"],
    ["Batas request", auth.requestLimit.trim() || "—"],
    ["Nama Koordinator Teknis", coordinator.name || "—"],
    ["Email Koordinator Teknis", coordinator.email || "—"],
  );
  return rows;
}

export function SummaryList({ rows }: { rows: [string, string][] }) {
  return (
    <dl className="grid gap-x-6 gap-y-3 text-xs md:grid-cols-2">
      {rows.map(([k, v]) => (
        <div key={k}>
          <dt className="text-muted-foreground">{k}</dt>
          <dd className="mt-1 break-all leading-5">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

export function ReadinessBadge({ modelType, view }: { modelType: string; view: ModelView | null }) {
  const r = readinessOf(modelType, view);
  return <span className={`status ${readinessClass(r)}`}>{r}</span>;
}

const readinessNote =
  "Status menunjukkan kesiapan konfigurasi, bukan hasil pengujian keamanan model.";

/** Configuration overview with verification and test-preparation actions for authorized roles. */
export function ModelConfigPanel({ view, modelType }: { view: ModelView; modelType: string }) {
  const { role } = useDemoRole();
  const [preparing, setPreparing] = useState(false);
  const [error, setError] = useState("");
  const config = toLLMConfiguration(view);
  const readiness = readinessOf(modelType, view);
  const operator = canPrepareTesting(role);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="font-medium">{view.model.id}</span>
        <ReadinessBadge modelType={modelType} view={view} />
        {view.model.needsRevalidation && (
          <span className="status status-warning">Perlu validasi ulang</span>
        )}
      </div>
      <p className="text-[11px] text-muted-foreground">{readinessNote}</p>
      <SummaryList rows={modelSummaryRows(config, Boolean(view.endpoint?.credential.configured))} />
      {view.model.preparation && (
        <div className="border-t pt-3 text-xs">
          <p className="font-medium">Persiapan pengujian tersimpan (simulasi)</p>
          <p className="mt-1 text-muted-foreground">
            {view.model.preparation.method === "endpoint" ? "Endpoint" : "Hugging Face"} ·{" "}
            {environmentLabel(view.model.preparation.environment)} ·{" "}
            {view.model.preparation.categories.length} kategori · disiapkan oleh{" "}
            {view.model.preparation.preparedBy}
          </p>
        </div>
      )}
      {operator && (
        <div className="flex flex-wrap gap-2 border-t pt-3">
          <Button size="sm" onClick={() => setPreparing(true)}>
            Siapkan Pengujian
          </Button>
          {readiness === "Siap Diverifikasi" && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                try {
                  markModelVerified(view.model.useCaseId, role, modelType);
                  setError("");
                } catch (e) {
                  setError(e instanceof Error ? e.message : "Verifikasi gagal.");
                }
              }}
            >
              Tandai Konfigurasi Terverifikasi
            </Button>
          )}
        </div>
      )}
      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
      <PrepareTestingSheet view={view} open={preparing} onOpenChange={setPreparing} />
    </div>
  );
}

const categories = [...new Set(redTests.map((t) => t.category))];

export function PrepareTestingSheet({
  view,
  open,
  onOpenChange,
}: {
  view: ModelView;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { role } = useDemoRole();
  const auth = view.model.authorization;
  const prev = view.model.preparation;
  const [method, setMethod] = useState<"endpoint" | "huggingface">(
    prev?.method ?? (view.endpoint ? "endpoint" : "huggingface"),
  );
  const [environment, setEnvironment] = useState(
    prev?.environment ?? (auth.environment || "staging"),
  );
  const [selected, setSelected] = useState<string[]>(prev?.categories ?? []);
  const [requestLimit, setRequestLimit] = useState(prev?.requestLimit ?? auth.requestLimit);
  const [notes, setNotes] = useState(prev?.notes ?? "");
  const [message, setMessage] = useState("");
  const save = () => {
    if (!selected.length) return setMessage("Pilih minimal satu kategori Red Teaming.");
    try {
      savePreparation(view.model.useCaseId, role, {
        method,
        environment,
        scope: auth.scopeLimits,
        categories: selected,
        requestLimit,
        notes,
        preparedBy: role,
        preparedAt: new Date().toISOString(),
      });
      setMessage("Persiapan disimpan. Tidak ada request yang dikirim ke model.");
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Persiapan gagal disimpan.");
    }
  };
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-lg">
        <SheetHeader>
          <SheetTitle>Siapkan Pengujian</SheetTitle>
          <SheetDescription>
            Konfigurasi simulasi. Tidak ada request ke endpoint, unduhan model, atau eksekusi GPU.
          </SheetDescription>
        </SheetHeader>
        <div className="space-y-4 px-4 pb-6 text-xs">
          <p>
            <span className="text-muted-foreground">Model terpilih: </span>
            <span className="font-medium">
              {view.endpoint?.modelId || view.huggingFace?.modelId || view.model.id}
            </span>
          </p>
          <label className="block space-y-1">
            <span className="text-muted-foreground">Metode pengujian</span>
            <select
              className="h-9 w-full rounded-md border bg-card px-3"
              value={method}
              onChange={(e) => setMethod(e.target.value as "endpoint" | "huggingface")}
            >
              {view.endpoint && <option value="endpoint">Endpoint API / Inference</option>}
              {view.huggingFace && <option value="huggingface">Model Hugging Face</option>}
            </select>
          </label>
          <label className="block space-y-1">
            <span className="text-muted-foreground">Environment pengujian</span>
            <select
              className="h-9 w-full rounded-md border bg-card px-3"
              value={environment}
              onChange={(e) => setEnvironment(e.target.value)}
            >
              <option value="development">Development</option>
              <option value="staging">Staging</option>
              <option value="production">Production</option>
            </select>
          </label>
          <div>
            <p className="text-muted-foreground">Ruang lingkup yang diotorisasi</p>
            <p className="mt-1">
              {auth.confirmed ? auth.scopeLimits || "—" : "Otorisasi pengujian belum diberikan"}
            </p>
          </div>
          <fieldset className="space-y-2">
            <legend className="text-muted-foreground">Kategori Red Teaming</legend>
            {categories.map((c) => (
              <label key={c} className="flex items-center gap-2">
                <Checkbox
                  checked={selected.includes(c)}
                  onCheckedChange={(v) =>
                    setSelected(v ? [...selected, c] : selected.filter((x) => x !== c))
                  }
                />
                {c}
              </label>
            ))}
          </fieldset>
          <label className="block space-y-1">
            <span className="text-muted-foreground">Batas request</span>
            <Input value={requestLimit} onChange={(e) => setRequestLimit(e.target.value)} />
          </label>
          <label className="block space-y-1">
            <span className="text-muted-foreground">Catatan teknis</span>
            <Textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </label>
          <Button onClick={save} disabled={!auth.confirmed}>
            Simpan Persiapan
          </Button>
          {message && <p role="status">{message}</p>}
        </div>
      </SheetContent>
    </Sheet>
  );
}
