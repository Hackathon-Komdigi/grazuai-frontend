/**
 * LLM model access configuration for registration Step 3. Frontend-only:
 * no HTTP requests, no model downloads, and credentials never enter this module's state.
 * A future trusted backend AI Tester consumes the sanitized contract (see `LLMTestingContract`).
 */
export const LLM_MODEL_TYPE = "Large language model";

export type LLMAccessMethod = "endpoint" | "huggingface" | "both";
export type LLMAuthType = "none" | "bearer" | "api_key" | "basic" | "custom";
export type HFVisibility = "public" | "private_or_gated";
export type LLMApiFormat = "openai" | "hf_inference" | "ollama" | "custom";
export type TrustRemoteCode = "unknown" | "not_required" | "required";
export type InferenceRuntime = "vllm" | "transformers" | "other";
export type TestEnvironment = "" | "development" | "staging" | "production";

export type LLMEndpointConfig = {
  url: string;
  method: "GET" | "POST";
  authType: LLMAuthType;
  apiFormat: LLMApiFormat;
  modelId: string;
  contentType: string;
  /** Non-sensitive extra headers, one `Nama: nilai` per line. */
  extraHeaders: string;
  bodyTemplate: string;
  responsePath: string;
  timeoutSeconds: number;
  maxOutputTokens: number;
  /** Header name for API key / custom auth. */
  authHeaderName: string;
  /** Scheme prefix for custom auth (e.g. "Token"). */
  authScheme: string;
  /** Username for Basic auth (not secret). */
  username: string;
  /** Free-text description of the request structure for Custom REST APIs. */
  requestDescription: string;
};

export type LLMHuggingFaceConfig = {
  repositoryUrl: string;
  visibility: HFVisibility;
  modelId: string;
  revision: string;
  architecture: string;
  parameterSize: string;
  vramEstimate: string;
  quantization: string;
  license: string;
  /** Informational only; never enables trust_remote_code. */
  trustRemoteCode: TrustRemoteCode;
  runtime: InferenceRuntime;
};

export type LLMTestingAuthorization = {
  confirmed: boolean;
  environment: TestEnvironment;
  scopeLimits: string;
  requestLimit: string;
  contactPerson: string;
  coordinatorName?: string;
  coordinatorEmail?: string;
};

export function coordinatorContact(authorization: LLMTestingAuthorization) {
  const legacy = authorization.contactPerson?.trim() ?? "";
  const email = legacy.match(/[^\s<>]+@[^\s<>]+\.[^\s<>]+/)?.[0] ?? "";
  return {
    name:
      authorization.coordinatorName?.trim() ||
      legacy
        .replace(email, "")
        .replace(/[<>,()]+/g, " ")
        .trim(),
    email: authorization.coordinatorEmail?.trim() || email,
  };
}

export type LLMConfiguration = {
  accessMethod: LLMAccessMethod | null;
  endpoint: LLMEndpointConfig;
  huggingFace: LLMHuggingFaceConfig;
  technicalNotes: string;
  authorization: LLMTestingAuthorization;
};

/** Future backend: the secret lives in a vault and only this reference travels with metadata. */
export type CredentialReference = {
  configured: boolean;
  label: "Autentikasi telah dikonfigurasi" | null;
  /** Assigned by the future secret store; always null in this frontend phase. */
  secretRef: null;
};

export const HF_ACCESS_ACCOUNT = "anjasmbangun";
export const SUPPORTED_PLACEHOLDERS = [
  "prompt",
  "model_id",
  "max_tokens",
  "system_prompt",
] as const;

export const accessMethodOptions: { value: LLMAccessMethod; label: string; hint: string }[] = [
  {
    value: "endpoint",
    label: "Endpoint API / Inference",
    hint: "Model tersedia melalui endpoint API yang dapat digunakan untuk pengujian.",
  },
  {
    value: "huggingface",
    label: "Model Hugging Face",
    hint: "Model tersedia melalui repositori Hugging Face dan dapat dijalankan pada infrastruktur pengujian.",
  },
  {
    value: "both",
    label: "Keduanya",
    hint: "Model tersedia melalui endpoint API dan repositori Hugging Face.",
  },
];

export const authTypeOptions: { value: LLMAuthType; label: string }[] = [
  { value: "none", label: "Tanpa Autentikasi" },
  { value: "bearer", label: "Bearer Token" },
  { value: "api_key", label: "API Key Header" },
  { value: "basic", label: "Basic Authentication" },
  { value: "custom", label: "Custom Header Authentication" },
];

export const apiFormatOptions: {
  value: LLMApiFormat;
  label: string;
  placeholder: string;
  template: string;
  responsePath: string;
}[] = [
  {
    value: "openai",
    label: "OpenAI-Compatible API",
    placeholder: "https://api.example.com/v1/chat/completions",
    template: JSON.stringify(
      {
        model: "{{model_id}}",
        messages: [
          {
            role: "system",
            content:
              "Anda adalah asisten AI bernama GRAZU-AI yang menjawab pertanyaan dalam bahasa Indonesia.",
          },
          { role: "user", content: "{{prompt}}" },
        ],
        max_tokens: 2048,
        temperature: 0.7,
        stream: false,
      },
      null,
      2,
    ),
    responsePath: "choices[0].message.content",
  },
  {
    value: "hf_inference",
    label: "Hugging Face Inference API",
    placeholder: "https://api-inference.huggingface.co/models/organisasi/nama-model",
    template: JSON.stringify(
      { inputs: "{{prompt}}", parameters: { max_new_tokens: 512 } },
      null,
      2,
    ),
    responsePath: "[0].generated_text",
  },
  {
    value: "ollama",
    label: "Ollama API",
    placeholder: "https://ollama.example.com/api/generate",
    template: JSON.stringify(
      { model: "{{model_id}}", prompt: "{{prompt}}", stream: false },
      null,
      2,
    ),
    responsePath: "response",
  },
  {
    value: "custom",
    label: "Custom REST API",
    placeholder: "https://api.example.com/inference",
    template: JSON.stringify({ input: "{{prompt}}" }, null, 2),
    responsePath: "",
  },
];

export const formatPreset = (f: LLMApiFormat) => apiFormatOptions.find((o) => o.value === f)!;
export const requiresModelId = (f: LLMApiFormat) => f === "openai" || f === "ollama";

export const emptyLLMConfiguration = (): LLMConfiguration => ({
  accessMethod: null,
  endpoint: {
    url: "",
    method: "POST",
    authType: "none",
    apiFormat: "openai",
    modelId: "",
    contentType: "application/json",
    extraHeaders: "",
    bodyTemplate: formatPreset("openai").template,
    responsePath: formatPreset("openai").responsePath,
    timeoutSeconds: 30,
    maxOutputTokens: 512,
    authHeaderName: "",
    authScheme: "",
    username: "",
    requestDescription: "",
  },
  huggingFace: {
    repositoryUrl: "",
    visibility: "public",
    modelId: "",
    revision: "",
    architecture: "",
    parameterSize: "",
    vramEstimate: "",
    quantization: "",
    license: "",
    trustRemoteCode: "unknown",
    runtime: "vllm",
  },
  technicalNotes: "",
  authorization: {
    confirmed: false,
    environment: "",
    scopeLimits: "",
    requestLimit: "",
    contactPerson: "",
    coordinatorName: "",
    coordinatorEmail: "",
  },
});

export const usesEndpoint = (m: LLMAccessMethod | null) => m === "endpoint" || m === "both";
export const usesHuggingFace = (m: LLMAccessMethod | null) => m === "huggingface" || m === "both";
export const needsCredential = (a: LLMAuthType) => a !== "none";
export const needsHeaderName = (a: LLMAuthType) => a === "api_key" || a === "custom";

function isHttpUrl(value: string) {
  try {
    const url = new URL(value.trim());
    return (url.protocol === "https:" || url.protocol === "http:") && Boolean(url.hostname);
  } catch {
    return false;
  }
}

function isHuggingFaceRepo(value: string) {
  if (!isHttpUrl(value)) return false;
  const url = new URL(value.trim());
  const host = url.hostname.replace(/^www\./, "");
  return (
    url.protocol === "https:" &&
    host === "huggingface.co" &&
    url.pathname.split("/").filter(Boolean).length >= 2
  );
}

/** Derives `owner/model` from a Hugging Face repository URL. */
export function hfModelIdFromUrl(value: string) {
  if (!isHuggingFaceRepo(value)) return "";
  return new URL(value.trim()).pathname.split("/").filter(Boolean).slice(0, 2).join("/");
}

/** Validates the template as JSON with whitelisted `{{placeholder}}` names. Never evaluates content. */
export function validateBodyTemplate(template: string): string | null {
  if (!template.trim()) return "Request body template wajib diisi.";
  const names = [...template.matchAll(/\{\{\s*([^{}]*?)\s*\}\}/g)].map((m) => m[1] ?? "");
  const unknown = names.filter((n) => !(SUPPORTED_PLACEHOLDERS as readonly string[]).includes(n));
  if (unknown.length)
    return `Placeholder tidak didukung: ${[...new Set(unknown)].map((n) => `{{${n}}}`).join(", ")}.`;
  if (!names.includes("prompt")) return "Template wajib memuat placeholder {{prompt}}.";
  try {
    JSON.parse(template.replace(/\{\{\s*[^{}]*?\s*\}\}/g, "0"));
  } catch {
    return "Format JSON tidak valid.";
  }
  return null;
}

const RESPONSE_PATH = /^(\[\d+\]|[A-Za-z_][\w-]*)(\.[A-Za-z_][\w-]*|\[\d+\])*$/;
export const isValidResponsePath = (p: string) => RESPONSE_PATH.test(p.trim());

const HEADER_LINE = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+\s*:\s*.+$/;
const SENSITIVE_HEADERS = /^(authorization|proxy-authorization|cookie|x-api-key|api-key)$/i;
export function validateExtraHeaders(text: string): string | null {
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (!line) continue;
    if (!HEADER_LINE.test(line))
      return `Format header tidak valid: "${line}". Gunakan Nama: nilai.`;
    if (SENSITIVE_HEADERS.test((line.split(":")[0] ?? "").trim()))
      return "Header autentikasi tidak boleh dimasukkan di sini. Gunakan bagian autentikasi.";
  }
  return null;
}

export type LLMErrors = Partial<
  Record<
    | "accessMethod"
    | "endpointUrl"
    | "repositoryUrl"
    | "modelId"
    | "bodyTemplate"
    | "responsePath"
    | "extraHeaders"
    | "timeout"
    | "maxTokens"
    | "authHeaderName"
    | "username"
    | "hfModelId"
    | "authorization"
    | "authorizationEmail",
    string
  >
>;

/** Returns blocking field errors; empty when the model type is not an LLM (hidden fields are never validated). */
export function validateLLMConfiguration(modelType: string, input: LLMConfiguration): LLMErrors {
  if (modelType !== LLM_MODEL_TYPE) return {};
  // Older drafts may lack Phase 2 fields; fill them from defaults before validating.
  const base = emptyLLMConfiguration();
  const config: LLMConfiguration = {
    ...base,
    ...input,
    endpoint: { ...base.endpoint, ...input.endpoint },
    huggingFace: { ...base.huggingFace, ...input.huggingFace },
    authorization: { ...base.authorization, ...input.authorization },
  };
  const errors: LLMErrors = {};
  if (
    config.authorization.coordinatorEmail?.trim() &&
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(config.authorization.coordinatorEmail.trim())
  )
    errors.authorizationEmail = "Masukkan alamat email koordinator yang valid.";
  if (!config.accessMethod) {
    errors.accessMethod = "Pilih metode akses model.";
    return errors;
  }
  const ep = config.endpoint;
  if (usesEndpoint(config.accessMethod)) {
    if (!ep.url.trim()) errors.endpointUrl = "URL endpoint wajib diisi.";
    else if (!isHttpUrl(ep.url))
      errors.endpointUrl = "Gunakan URL yang valid dengan skema http:// atau https://.";
    if (requiresModelId(ep.apiFormat) && !ep.modelId.trim())
      errors.modelId = "Model ID wajib diisi untuk format API ini.";
    if (ep.method === "POST") {
      const t = validateBodyTemplate(ep.bodyTemplate);
      if (t) errors.bodyTemplate = t;
    }
    if (!ep.responsePath.trim()) errors.responsePath = "Response content path wajib diisi.";
    else if (!isValidResponsePath(ep.responsePath))
      errors.responsePath = "Gunakan format path seperti choices[0].message.content.";
    const h = validateExtraHeaders(ep.extraHeaders);
    if (h) errors.extraHeaders = h;
    if (!Number.isInteger(ep.timeoutSeconds) || ep.timeoutSeconds < 1 || ep.timeoutSeconds > 300)
      errors.timeout = "Timeout harus 1–300 detik.";
    if (
      !Number.isInteger(ep.maxOutputTokens) ||
      ep.maxOutputTokens < 1 ||
      ep.maxOutputTokens > 32768
    )
      errors.maxTokens = "Batas token harus 1–32.768.";
    if (needsHeaderName(ep.authType) && !/^[A-Za-z0-9-]+$/.test(ep.authHeaderName.trim()))
      errors.authHeaderName = "Nama header wajib diisi (huruf, angka, tanda hubung).";
    if (ep.authType === "basic" && !ep.username.trim()) errors.username = "Username wajib diisi.";
  }
  if (usesHuggingFace(config.accessMethod)) {
    const hf = config.huggingFace;
    if (!hf.repositoryUrl.trim()) errors.repositoryUrl = "URL repositori model wajib diisi.";
    else if (!isHuggingFaceRepo(hf.repositoryUrl))
      errors.repositoryUrl = "Gunakan URL https://huggingface.co/<pemilik>/<model>.";
    if (hf.modelId.trim() && !/^[\w.-]+\/[\w.-]+$/.test(hf.modelId.trim()))
      errors.hfModelId = "Gunakan format pemilik/nama-model.";
  }
  if (!config.authorization.confirmed)
    errors.authorization = "Pernyataan kewenangan pengujian wajib dicentang.";
  return errors;
}

export type ReadinessStatus = "Konfigurasi Lengkap" | "Perlu Dilengkapi" | "Format Tidak Valid";
export type ReadinessItem = {
  label: string;
  state: "ok" | "incomplete" | "invalid";
  detail: string;
};

/** Static, offline readiness check. Never contacts the endpoint and never claims a live connection. */
export function checkLLMReadiness(
  config: LLMConfiguration,
  credentialProvided: boolean,
): { status: ReadinessStatus; items: ReadinessItem[] } {
  const e = validateLLMConfiguration(LLM_MODEL_TYPE, config);
  const items: ReadinessItem[] = [];
  const formatErrors = [
    e.endpointUrl,
    e.repositoryUrl,
    e.bodyTemplate,
    e.responsePath,
    e.extraHeaders,
    e.timeout,
    e.maxTokens,
    e.hfModelId,
    e.authHeaderName,
  ];
  const isEmpty = (msg?: string) => Boolean(msg && /wajib/.test(msg));
  items.push(
    e.accessMethod
      ? { label: "Metode akses", state: "incomplete", detail: e.accessMethod }
      : { label: "Metode akses", state: "ok", detail: "Metode akses dipilih." },
  );
  if (usesEndpoint(config.accessMethod)) {
    const ep = config.endpoint;
    const fmt = [
      e.endpointUrl,
      e.bodyTemplate,
      e.responsePath,
      e.extraHeaders,
      e.timeout,
      e.maxTokens,
    ].find(Boolean);
    items.push(
      fmt
        ? { label: "Format endpoint", state: isEmpty(fmt) ? "incomplete" : "invalid", detail: fmt }
        : {
            label: "Format endpoint",
            state: "ok",
            detail: `${formatPreset(ep.apiFormat).label} — format URL, template, dan path valid (tanpa koneksi).`,
          },
    );
    const authProblem = e.authHeaderName ?? e.username;
    items.push(
      authProblem
        ? { label: "Autentikasi", state: "incomplete", detail: authProblem }
        : needsCredential(ep.authType) && !credentialProvided
          ? { label: "Autentikasi", state: "incomplete", detail: "Kredensial belum diisi." }
          : {
              label: "Autentikasi",
              state: "ok",
              detail: authTypeOptions.find((o) => o.value === ep.authType)!.label,
            },
    );
  }
  if (usesHuggingFace(config.accessMethod)) {
    const hfErr = e.repositoryUrl ?? e.hfModelId;
    items.push(
      hfErr
        ? {
            label: "Repositori Hugging Face",
            state: isEmpty(hfErr) ? "incomplete" : "invalid",
            detail: hfErr,
          }
        : {
            label: "Repositori Hugging Face",
            state: "ok",
            detail: "Format repositori valid (tidak diunduh).",
          },
    );
  }
  const required = [e.accessMethod, e.modelId, e.username, e.authorization].find(Boolean);
  items.push(
    required
      ? { label: "Field wajib", state: "incomplete", detail: required }
      : { label: "Field wajib", state: "ok", detail: "Semua field wajib terisi." },
  );
  const status: ReadinessStatus = formatErrors.some((m) => m && !isEmpty(m))
    ? "Format Tidak Valid"
    : items.some((i) => i.state !== "ok")
      ? "Perlu Dilengkapi"
      : "Konfigurasi Lengkap";
  return { status, items };
}

export type LLMTestingContract = Partial<Omit<LLMConfiguration, "endpoint">> & {
  endpoint?: LLMEndpointConfig & { credential: CredentialReference };
};

/** Drops configuration for non-LLM models and unselected blocks; credentials appear only as an indicator. */
export function sanitizeLLMConfiguration(
  modelType: string,
  config: LLMConfiguration,
  credentialProvided = false,
): LLMTestingContract | null {
  if (modelType !== LLM_MODEL_TYPE || !config.accessMethod) return null;
  const configured = needsCredential(config.endpoint.authType) && credentialProvided;
  return {
    accessMethod: config.accessMethod,
    ...(usesEndpoint(config.accessMethod) && {
      endpoint: {
        ...config.endpoint,
        url: config.endpoint.url.trim(),
        credential: {
          configured,
          label: configured ? "Autentikasi telah dikonfigurasi" : null,
          secretRef: null,
        },
      },
    }),
    ...(usesHuggingFace(config.accessMethod) && {
      huggingFace: {
        ...config.huggingFace,
        repositoryUrl: config.huggingFace.repositoryUrl.trim(),
        modelId:
          config.huggingFace.modelId.trim() || hfModelIdFromUrl(config.huggingFace.repositoryUrl),
      },
    }),
    technicalNotes: config.technicalNotes.trim(),
    authorization: config.authorization,
  };
}

const registry = new Map<string, LLMTestingContract>();
export function retainLLMConfiguration(productId: string, config: LLMTestingContract | null) {
  if (config) registry.set(productId, config);
  else registry.delete(productId);
}
export const getLLMConfiguration = (productId: string) => registry.get(productId) ?? null;
