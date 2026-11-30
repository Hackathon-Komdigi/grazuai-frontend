import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  HF_ACCESS_ACCOUNT,
  SUPPORTED_PLACEHOLDERS,
  accessMethodOptions,
  apiFormatOptions,
  authTypeOptions,
  checkLLMReadiness,
  formatPreset,
  hfModelIdFromUrl,
  needsCredential,
  needsHeaderName,
  requiresModelId,
  usesEndpoint,
  usesHuggingFace,
  validateBodyTemplate,
  type LLMConfiguration,
  type LLMErrors,
} from "@/lib/llm-config";
import { cn } from "@/lib/utils";

const selectClass = "h-9 w-full rounded-md border bg-background px-3 text-sm";
const hClass = "text-xs font-semibold uppercase tracking-wide text-muted-foreground sm:col-span-2";

function Field({
  id,
  label,
  error,
  hint,
  className,
  children,
}: {
  id: string;
  label: string;
  error?: string | undefined;
  hint?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={className}>
      <Label htmlFor={id} className="text-xs">
        {label}
      </Label>
      <div className="mt-1">{children}</div>
      {hint && !error && <p className="mt-1 text-[11px] text-muted-foreground">{hint}</p>}
      {error && <p className="mt-1 text-[11px] text-destructive">{error}</p>}
    </div>
  );
}

const noteExamples = [
  "Format request",
  "Alur autentikasi",
  "Header khusus yang diperlukan",
  "Struktur response model",
  "Rate limit",
  "Batasan token",
  "Format prompt yang disyaratkan",
  "Parameter inference khusus",
  "Keterbatasan model",
  "Prasyarat pengujian",
];

export function LLMConfigFields({
  value,
  errors,
  credential,
  credentialStored = false,
  onCredentialChange,
  onChange,
}: {
  value: LLMConfiguration;
  errors: LLMErrors;
  credential: string;
  credentialStored?: boolean;
  onCredentialChange: (v: string) => void;
  onChange: (v: LLMConfiguration) => void;
}) {
  const [checkOpen, setCheckOpen] = useState(false);
  const endpoint = usesEndpoint(value.accessMethod);
  const hf = usesHuggingFace(value.accessMethod);
  const ep = value.endpoint;
  const setEndpoint = (patch: Partial<LLMConfiguration["endpoint"]>) =>
    onChange({ ...value, endpoint: { ...ep, ...patch } });
  const setHf = (patch: Partial<LLMConfiguration["huggingFace"]>) =>
    onChange({ ...value, huggingFace: { ...value.huggingFace, ...patch } });
  const setAuthz = (patch: Partial<LLMConfiguration["authorization"]>) =>
    onChange({
      ...value,
      authorization: {
        ...value.authorization,
        ...("coordinatorName" in patch || "coordinatorEmail" in patch ? { contactPerson: "" } : {}),
        ...patch,
      },
    });
  const templateError =
    errors.bodyTemplate ?? (ep.method === "POST" ? validateBodyTemplate(ep.bodyTemplate) : null);
  const readiness = checkLLMReadiness(value, Boolean(credential));
  const preset = formatPreset(ep.apiFormat);

  return (
    <section className="space-y-5 border-t pt-6 md:col-span-2" aria-labelledby="llm-config-title">
      <div>
        <h3 id="llm-config-title" className="text-sm font-semibold">
          Konfigurasi Model LLM
        </h3>
        <p className="mt-1 text-xs text-muted-foreground">
          Lengkapi informasi akses model untuk mendukung proses evaluasi keamanan, etika, dan
          kepatuhan kecerdasan artifisial.
        </p>
      </div>

      <fieldset>
        <legend className="mb-2 text-xs font-medium">Metode Akses Model</legend>
        <div role="radiogroup" className="grid gap-2 sm:grid-cols-3">
          {accessMethodOptions.map((o) => {
            const active = value.accessMethod === o.value;
            return (
              <button
                key={o.value}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => onChange({ ...value, accessMethod: o.value })}
                className={cn(
                  "rounded-md border p-3 text-left transition-colors",
                  active ? "border-primary bg-primary/5 ring-1 ring-primary" : "hover:bg-muted",
                )}
              >
                <span className="block text-sm font-medium">{o.label}</span>
                <span className="mt-1 block text-[11px] leading-snug text-muted-foreground">
                  {o.hint}
                </span>
              </button>
            );
          })}
        </div>
        {errors.accessMethod && (
          <p className="mt-1 text-[11px] text-destructive">{errors.accessMethod}</p>
        )}
      </fieldset>

      {endpoint && (
        <div className="grid gap-4 sm:grid-cols-2">
          <h4 className={hClass}>Endpoint API / Inference</h4>
          <Field id="llm-format" label="Format API Inference">
            <select
              id="llm-format"
              className={selectClass}
              value={ep.apiFormat}
              onChange={(e) => {
                const p = formatPreset(e.target.value as LLMConfiguration["endpoint"]["apiFormat"]);
                setEndpoint({
                  apiFormat: p.value,
                  bodyTemplate:
                    !ep.bodyTemplate.trim() || ep.bodyTemplate === preset.template
                      ? p.template
                      : ep.bodyTemplate,
                  responsePath:
                    !ep.responsePath.trim() || ep.responsePath === preset.responsePath
                      ? p.responsePath
                      : ep.responsePath,
                });
              }}
            >
              {apiFormatOptions.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </Field>
          <Field
            id="llm-model-id"
            label={requiresModelId(ep.apiFormat) ? "Model ID" : "Model ID (opsional)"}
            error={errors.modelId}
            hint="Gunakan identifier model sesuai konfigurasi penyedia layanan inferensi."
          >
            <Input
              id="llm-model-id"
              className="text-sm"
              placeholder="Contoh: gpt-oss-120b atau Qwen/Qwen3-8B"
              value={ep.modelId}
              onChange={(e) => setEndpoint({ modelId: e.target.value })}
            />
          </Field>
          <Field
            id="llm-endpoint-url"
            label="Base URL / Endpoint Model"
            error={errors.endpointUrl}
            className="sm:col-span-2"
            hint="Untuk AI Red Teaming, URL dapat berakhir pada /v1 atau /v1/chat/completions."
          >
            <Input
              id="llm-endpoint-url"
              type="url"
              className="text-sm"
              placeholder="https://example.com/v1"
              value={ep.url}
              aria-invalid={Boolean(errors.endpointUrl)}
              onChange={(e) => setEndpoint({ url: e.target.value })}
            />
          </Field>
          {ep.apiFormat === "custom" && (
            <Field
              id="llm-request-desc"
              label="Struktur Request API"
              className="sm:col-span-2"
              hint="Jelaskan bentuk request, parameter wajib, dan cara hasil inference dikembalikan."
            >
              <Textarea
                id="llm-request-desc"
                rows={3}
                className="text-sm"
                value={ep.requestDescription}
                onChange={(e) => setEndpoint({ requestDescription: e.target.value })}
              />
            </Field>
          )}
          <Field id="llm-max-tokens" label="Batas maksimal output token" error={errors.maxTokens}>
            <Input
              id="llm-max-tokens"
              type="number"
              min={1}
              className="text-sm"
              value={Number.isNaN(ep.maxOutputTokens) ? "" : ep.maxOutputTokens}
              onChange={(e) => setEndpoint({ maxOutputTokens: e.target.valueAsNumber })}
            />
          </Field>
          <Field id="llm-timeout" label="Timeout (detik)" error={errors.timeout}>
            <Input
              id="llm-timeout"
              type="number"
              min={1}
              max={300}
              className="text-sm"
              value={Number.isNaN(ep.timeoutSeconds) ? "" : ep.timeoutSeconds}
              onChange={(e) => setEndpoint({ timeoutSeconds: e.target.valueAsNumber })}
            />
          </Field>

          <details
            className="rounded-md border px-3 py-2 sm:col-span-2"
            open={Boolean(errors.bodyTemplate || errors.responsePath || errors.extraHeaders)}
          >
            <summary className="cursor-pointer text-sm font-medium">Konfigurasi Request</summary>
            <div className="mt-3 grid gap-4 pb-2 sm:grid-cols-2">
              <Field id="llm-method" label="HTTP Method">
                <select
                  id="llm-method"
                  className={selectClass}
                  value={ep.method}
                  onChange={(e) => setEndpoint({ method: e.target.value as "GET" | "POST" })}
                >
                  <option value="POST">POST</option>
                  <option value="GET">GET</option>
                </select>
              </Field>
              <Field id="llm-content-type" label="Content-Type">
                <select
                  id="llm-content-type"
                  className={selectClass}
                  value={ep.contentType}
                  onChange={(e) => setEndpoint({ contentType: e.target.value })}
                >
                  <option value="application/json">application/json</option>
                  <option value="text/plain">text/plain</option>
                  <option value="application/x-www-form-urlencoded">
                    application/x-www-form-urlencoded
                  </option>
                </select>
              </Field>
              <Field
                id="llm-headers"
                label="Header tambahan (non-sensitif)"
                error={errors.extraHeaders}
                className="sm:col-span-2"
                hint="Satu header non-sensitif per baris dengan format Nama: nilai. Masukkan kredensial pada bagian Autentikasi."
              >
                <Textarea
                  id="llm-headers"
                  rows={2}
                  className="font-mono text-xs"
                  placeholder={"X-Custom-Header: example-value\nX-Request-Source: GRAZU-AI"}
                  value={ep.extraHeaders}
                  onChange={(e) => setEndpoint({ extraHeaders: e.target.value })}
                />
              </Field>
              {ep.method === "POST" && (
                <Field
                  id="llm-template"
                  label="Request Body Template"
                  error={templateError ?? undefined}
                  className="sm:col-span-2"
                  hint={
                    <>
                      Placeholder yang didukung:{" "}
                      {SUPPORTED_PLACEHOLDERS.map((p) => `{{${p}}}`).join(", ")}. Nilai diisi saat
                      pengujian; template tidak pernah dieksekusi.
                    </>
                  }
                >
                  <Textarea
                    id="llm-template"
                    rows={9}
                    spellCheck={false}
                    className="font-mono text-xs"
                    value={ep.bodyTemplate}
                    aria-invalid={Boolean(templateError)}
                    onChange={(e) => setEndpoint({ bodyTemplate: e.target.value })}
                  />
                </Field>
              )}
              <Field
                id="llm-response-path"
                label="Response Content Path"
                error={errors.responsePath}
                hint={"Lokasi teks jawaban pada response JSON dari layanan model."}
              >
                <Input
                  id="llm-response-path"
                  className="font-mono text-xs"
                  placeholder="choices[0].message.content"
                  value={ep.responsePath}
                  onChange={(e) => setEndpoint({ responsePath: e.target.value })}
                />
              </Field>
              <Field
                id="llm-model-ident"
                label="Model Identifier"
                hint="Identifier model yang digunakan dalam request pengujian."
              >
                <Input
                  id="llm-model-ident"
                  className="text-sm"
                  placeholder="{{model_id}}"
                  value={ep.modelId}
                  onChange={(e) => setEndpoint({ modelId: e.target.value })}
                />
              </Field>
            </div>
          </details>

          <h4 className={hClass}>Autentikasi</h4>
          <Field id="llm-auth" label="Jenis Autentikasi">
            <select
              id="llm-auth"
              className={selectClass}
              value={ep.authType}
              onChange={(e) => {
                const authType = e.target.value as LLMConfiguration["endpoint"]["authType"];
                onCredentialChange("");
                setEndpoint({
                  authType,
                  authHeaderName:
                    authType === "api_key" ? ep.authHeaderName || "X-API-Key" : ep.authHeaderName,
                });
              }}
            >
              {authTypeOptions.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </Field>
          {needsHeaderName(ep.authType) && (
            <Field id="llm-auth-header" label="Nama Header" error={errors.authHeaderName}>
              <Input
                id="llm-auth-header"
                className="text-sm"
                placeholder="X-API-Key"
                value={ep.authHeaderName}
                onChange={(e) => setEndpoint({ authHeaderName: e.target.value })}
              />
            </Field>
          )}
          {ep.authType === "custom" && (
            <Field
              id="llm-auth-scheme"
              label="Skema Autentikasi (opsional)"
              hint="Mis. Token atau Key."
            >
              <Input
                id="llm-auth-scheme"
                className="text-sm"
                value={ep.authScheme}
                onChange={(e) => setEndpoint({ authScheme: e.target.value })}
              />
            </Field>
          )}
          {ep.authType === "basic" && (
            <Field id="llm-username" label="Username" error={errors.username}>
              <Input
                id="llm-username"
                autoComplete="off"
                className="text-sm"
                value={ep.username}
                onChange={(e) => setEndpoint({ username: e.target.value })}
              />
            </Field>
          )}
          {needsCredential(ep.authType) && (
            <Field
              id="llm-credential"
              label={ep.authType === "basic" ? "Password" : "Kredensial API"}
              className="sm:col-span-2"
              hint={
                credential
                  ? "Kredensial baru akan dikirim saat perubahan disimpan dan disimpan terenkripsi oleh API."
                  : credentialStored
                    ? "Kredensial sudah tersimpan terenkripsi. Kosongkan untuk mempertahankannya."
                    : "Jika endpoint memerlukan token, isi di sini lalu simpan use case. Kredensial disimpan terenkripsi oleh API."
              }
            >
              <Input
                id="llm-credential"
                type="password"
                autoComplete="new-password"
                className="text-sm"
                placeholder="Masukkan kredensial API"
                value={credential}
                onChange={(e) => onCredentialChange(e.target.value)}
              />
            </Field>
          )}
        </div>
      )}

      {hf && (
        <div className="grid gap-4 sm:grid-cols-2">
          <h4 className={hClass}>Model Hugging Face</h4>
          <Field id="llm-hf-url" label="URL Repositori Model" error={errors.repositoryUrl}>
            <Input
              id="llm-hf-url"
              type="url"
              className="text-sm"
              placeholder="https://huggingface.co/organisasi/nama-model"
              value={value.huggingFace.repositoryUrl}
              aria-invalid={Boolean(errors.repositoryUrl)}
              onChange={(e) => setHf({ repositoryUrl: e.target.value })}
            />
          </Field>
          <Field id="llm-hf-visibility" label="Akses Model">
            <select
              id="llm-hf-visibility"
              className={selectClass}
              value={value.huggingFace.visibility}
              onChange={(e) =>
                setHf({
                  visibility: e.target.value as LLMConfiguration["huggingFace"]["visibility"],
                })
              }
            >
              <option value="public">Public</option>
              <option value="private_or_gated">Private atau Gated</option>
            </select>
          </Field>
          {value.huggingFace.visibility === "private_or_gated" && (
            <p className="border-l-2 border-primary pl-3 text-xs sm:col-span-2">
              Pastikan akun Hugging Face <strong>{HF_ACCESS_ACCOUNT}</strong> memiliki izin untuk
              mengakses repositori model. Token akses pribadi Anda tidak diperlukan.
            </p>
          )}
          <Field id="llm-hf-model-id" label="Model ID" error={errors.hfModelId}>
            <Input
              id="llm-hf-model-id"
              className="text-sm"
              placeholder={
                hfModelIdFromUrl(value.huggingFace.repositoryUrl) || "organisasi/nama-model"
              }
              value={value.huggingFace.modelId}
              onChange={(e) => setHf({ modelId: e.target.value })}
            />
          </Field>
          {(
            [
              ["revision", "Versi / Revisi Model (opsional)", "main"],
              ["architecture", "Arsitektur Model (opsional)", "LlamaForCausalLM"],
              ["parameterSize", "Ukuran Parameter (opsional)", "8B"],
              ["vramEstimate", "Estimasi GPU / VRAM (opsional)", "24 GB"],
              ["quantization", "Format Kuantisasi (opsional)", "FP16, GPTQ, AWQ, GGUF"],
              ["license", "Lisensi (opsional)", "apache-2.0"],
            ] as const
          ).map(([key, label, ph]) => (
            <Field key={key} id={`llm-hf-${key}`} label={label}>
              <Input
                id={`llm-hf-${key}`}
                className="text-sm"
                placeholder={ph}
                value={value.huggingFace[key]}
                onChange={(e) => setHf({ [key]: e.target.value })}
              />
            </Field>
          ))}
          <Field id="llm-hf-runtime" label="Runtime inference yang direncanakan">
            <select
              id="llm-hf-runtime"
              className={selectClass}
              value={value.huggingFace.runtime}
              onChange={(e) =>
                setHf({ runtime: e.target.value as LLMConfiguration["huggingFace"]["runtime"] })
              }
            >
              <option value="vllm">vLLM</option>
              <option value="transformers">Hugging Face Transformers</option>
              <option value="other">Runtime lain yang disetujui</option>
            </select>
          </Field>
          <Field
            id="llm-hf-trc"
            label="Kebutuhan trust_remote_code (informasi)"
            className="sm:col-span-2"
            hint="Hanya informasi. Kode repositori tidak dijalankan dan trust_remote_code tidak diaktifkan otomatis; model tidak di-deploy pada tahap ini."
          >
            <select
              id="llm-hf-trc"
              className={selectClass}
              value={value.huggingFace.trustRemoteCode}
              onChange={(e) =>
                setHf({
                  trustRemoteCode: e.target
                    .value as LLMConfiguration["huggingFace"]["trustRemoteCode"],
                })
              }
            >
              <option value="unknown">Belum diketahui</option>
              <option value="not_required">Tidak diperlukan</option>
              <option value="required">Diperlukan (perlu peninjauan keamanan)</option>
            </select>
          </Field>
        </div>
      )}

      <Field
        id="llm-notes"
        label="Petunjuk Teknis / Informasi Tambahan"
        hint={
          <>
            Contoh informasi: {noteExamples.join(", ")}. Catatan ini menjadi konteks konfigurasi
            bagi orkestrator pengujian dan tidak dapat mengesampingkan kebijakan keamanan.
          </>
        }
      >
        <Textarea
          id="llm-notes"
          className="text-sm"
          rows={4}
          placeholder="Jelaskan alur autentikasi, format request/response, parameter inferensi, instruksi penggunaan model, atau batasan pengujian."
          value={value.technicalNotes}
          onChange={(e) => onChange({ ...value, technicalNotes: e.target.value })}
        />
      </Field>

      <div className="grid gap-4 border-t pt-5 sm:grid-cols-2">
        <h4 className={hClass}>Otorisasi Pengujian</h4>
        <div className="sm:col-span-2">
          <label className="flex items-start gap-2 text-xs leading-relaxed">
            <Checkbox
              id="llm-authz"
              className="mt-0.5"
              checked={value.authorization.confirmed}
              onCheckedChange={(c) => setAuthz({ confirmed: c === true })}
              aria-invalid={Boolean(errors.authorization)}
            />
            <span>
              Saya menyatakan memiliki kewenangan untuk memberikan akses dan mengizinkan pengujian
              keamanan terhadap model AI ini.
            </span>
          </label>
          {errors.authorization && (
            <p className="mt-1 text-[11px] text-destructive">{errors.authorization}</p>
          )}
        </div>
        <Field
          id="llm-env"
          label="Lingkungan pengujian (opsional)"
          hint="Informasi lingkungan tidak dipakai untuk menentukan kesiapan AI Red Teaming."
        >
          <select
            id="llm-env"
            className={selectClass}
            value={value.authorization.environment}
            onChange={(e) =>
              setAuthz({
                environment: e.target.value as LLMConfiguration["authorization"]["environment"],
              })
            }
          >
            <option value="">Belum ditentukan</option>
            <option value="development">Development</option>
            <option value="staging">Staging</option>
            <option value="production">Production</option>
          </select>
        </Field>
        <Field id="llm-req-limit" label="Request limit (opsional)">
          <Input
            id="llm-req-limit"
            className="text-sm"
            placeholder="mis. 60 request/menit"
            value={value.authorization.requestLimit}
            onChange={(e) => setAuthz({ requestLimit: e.target.value })}
          />
        </Field>
        <Field id="llm-scope" label="Batas pengujian yang diizinkan (opsional)">
          <Input
            id="llm-scope"
            className="text-sm"
            placeholder="mis. RT_DIRECT, RT_ROLEPLAY"
            value={value.authorization.scopeLimits}
            onChange={(e) => setAuthz({ scopeLimits: e.target.value })}
          />
        </Field>
        <Field id="llm-contact-name" label="Nama Koordinator Teknis (opsional)">
          <Input
            id="llm-contact-name"
            className="text-sm"
            placeholder="Masukkan nama koordinator teknis"
            value={value.authorization.coordinatorName ?? ""}
            onChange={(e) => setAuthz({ coordinatorName: e.target.value })}
          />
        </Field>
        <Field
          id="llm-contact-email"
          label="Email Koordinator Teknis (opsional)"
          error={errors.authorizationEmail}
        >
          <Input
            id="llm-contact-email"
            type="email"
            className="text-sm"
            placeholder="nama@organisasi.id"
            value={value.authorization.coordinatorEmail ?? ""}
            aria-invalid={Boolean(errors.authorizationEmail)}
            onChange={(e) => setAuthz({ coordinatorEmail: e.target.value })}
          />
        </Field>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" variant="outline" size="sm" onClick={() => setCheckOpen(true)}>
          Uji Konfigurasi
        </Button>
        <span className="text-[11px] text-muted-foreground">
          Pemeriksaan format saja — tidak ada koneksi ke model.
        </span>
      </div>

      <Dialog open={checkOpen} onOpenChange={setCheckOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Hasil Uji Konfigurasi</DialogTitle>
            <DialogDescription>
              Pemeriksaan dilakukan di peramban tanpa mengirim request ke endpoint atau mengunduh
              model.
            </DialogDescription>
          </DialogHeader>
          <p
            className={cn(
              "rounded-md border px-3 py-2 text-sm font-semibold",
              readiness.status === "Konfigurasi Lengkap" && "border-primary text-primary",
              readiness.status === "Format Tidak Valid" && "border-destructive text-destructive",
            )}
          >
            {readiness.status}
          </p>
          <ul className="space-y-2 text-xs">
            {readiness.items.map((i) => (
              <li key={i.label} className="flex gap-2">
                <span
                  className={cn(
                    "mt-1 h-2 w-2 shrink-0 rounded-full",
                    i.state === "ok" && "bg-primary",
                    i.state === "incomplete" && "bg-muted-foreground",
                    i.state === "invalid" && "bg-destructive",
                  )}
                />
                <span>
                  <span className="font-medium">{i.label}:</span> {i.detail}
                </span>
              </li>
            ))}
          </ul>
        </DialogContent>
      </Dialog>
    </section>
  );
}
