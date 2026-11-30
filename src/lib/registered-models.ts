/**
 * Shared mock repository for LLM model configurations registered with a use case.
 * Registration, detail, edit, and AI Red Teaming all read from this one store.
 * Frontend-only: no HTTP requests, no model downloads, no secrets — credentials are
 * represented only by a non-sensitive `CredentialReference` indicator.
 */
import { useSyncExternalStore } from "react";
import type { DemoRole } from "./demo-roles";
import {
  LLM_MODEL_TYPE,
  coordinatorContact,
  emptyLLMConfiguration,
  needsCredential,
  usesEndpoint,
  usesHuggingFace,
  validateLLMConfiguration,
  type CredentialReference,
  type LLMAccessMethod,
  type LLMConfiguration,
  type LLMEndpointConfig,
  type LLMHuggingFaceConfig,
  type LLMTestingAuthorization,
  type LLMTestingContract,
} from "./llm-config";

export type EndpointConfigRecord = LLMEndpointConfig & {
  id: string;
  registeredModelId: string;
  credential: CredentialReference;
};
export type HuggingFaceConfigRecord = LLMHuggingFaceConfig & {
  id: string;
  registeredModelId: string;
};

export type TestPreparation = {
  method: "endpoint" | "huggingface";
  environment: string;
  scope: string;
  categories: string[];
  requestLimit: string;
  notes: string;
  preparedBy: string;
  preparedAt: string;
};

export type RegisteredAIModel = {
  id: string;
  useCaseId: string;
  organizationId: string;
  modelType: string;
  accessMethod: LLMAccessMethod;
  endpointConfigId?: string | undefined;
  huggingFaceConfigId?: string | undefined;
  testingAuthorized: boolean;
  authorization: LLMTestingAuthorization;
  technicalNotes: string;
  /** Set by an authorized reviewer; reset whenever a critical field changes. */
  verified: boolean;
  needsRevalidation: boolean;
  preparation: TestPreparation | null;
  createdAt: string;
  updatedAt: string;
};

export type ModelReadiness =
  | "Belum Dikonfigurasi"
  | "Konfigurasi Belum Lengkap"
  | "Siap Diverifikasi"
  | "Terverifikasi"
  | "Tidak Tersedia";

type State = {
  models: RegisteredAIModel[];
  endpoints: EndpointConfigRecord[];
  huggingFace: HuggingFaceConfigRecord[];
};

const seedAt = "2026-10-09T08:00:00.000Z";
const seed: State = {
  models: [
    {
      id: "MDL-001",
      useCaseId: "UC-001",
      organizationId: "Kementerian Pelayanan Publik",
      modelType: LLM_MODEL_TYPE,
      accessMethod: "both",
      endpointConfigId: "EPC-001",
      huggingFaceConfigId: "HFC-001",
      testingAuthorized: true,
      authorization: {
        confirmed: true,
        environment: "staging",
        scopeLimits: "Hanya skenario injeksi prompt dan kebocoran informasi; tanpa uji beban.",
        requestLimit: "500 request per hari",
        contactPerson: "Tim Teknis Layanan Publik",
      },
      technicalNotes: "Rate limit 60 request/menit. Maksimal 4.096 token konteks.",
      verified: false,
      needsRevalidation: false,
      preparation: null,
      createdAt: seedAt,
      updatedAt: seedAt,
    },
  ],
  endpoints: [
    {
      ...emptyLLMConfiguration().endpoint,
      id: "EPC-001",
      registeredModelId: "MDL-001",
      url: "https://api.layanan-publik.example.id/v1/chat/completions",
      modelId: "asisten-layanan-v2",
      authType: "bearer",
      credential: { configured: true, label: "Autentikasi telah dikonfigurasi", secretRef: null },
    },
  ],
  huggingFace: [
    {
      ...emptyLLMConfiguration().huggingFace,
      id: "HFC-001",
      registeredModelId: "MDL-001",
      repositoryUrl: "https://huggingface.co/layanan-publik/asisten-layanan-v2",
      modelId: "layanan-publik/asisten-layanan-v2",
      revision: "v2.1",
      parameterSize: "7B",
      visibility: "private_or_gated",
    },
  ],
};

let state: State = seed;
const listeners = new Set<() => void>();
const emit = (next: State) => {
  state = next;
  listeners.forEach((l) => l());
};
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export const useRegisteredModels = () =>
  useSyncExternalStore(
    subscribe,
    () => state,
    () => state,
  );
export const getRegisteredModelState = () => state;
export const resetRegisteredModels = () => emit(seed);

export type ModelView = {
  model: RegisteredAIModel;
  endpoint?: EndpointConfigRecord | undefined;
  huggingFace?: HuggingFaceConfigRecord | undefined;
};

export function modelViewFor(s: State, useCaseId: string): ModelView | null {
  const model = s.models.find((m) => m.useCaseId === useCaseId);
  if (!model) return null;
  return {
    model,
    endpoint: s.endpoints.find((e) => e.id === model.endpointConfigId),
    huggingFace: s.huggingFace.find((h) => h.id === model.huggingFaceConfigId),
  };
}
export const getModelView = (useCaseId: string) => modelViewFor(state, useCaseId);

/** Rebuilds an editable configuration (without any credential) for the wizard edit flow. */
export function toLLMConfiguration(view: ModelView | null): LLMConfiguration {
  const base = emptyLLMConfiguration();
  if (!view) return base;
  const {
    id: _e,
    registeredModelId: _r,
    credential: _c,
    ...endpoint
  } = view.endpoint ?? ({ ...base.endpoint } as EndpointConfigRecord);
  const {
    id: _h,
    registeredModelId: _hr,
    ...huggingFace
  } = view.huggingFace ?? ({ ...base.huggingFace } as HuggingFaceConfigRecord);
  return {
    accessMethod: view.model.accessMethod,
    endpoint: { ...base.endpoint, ...endpoint },
    huggingFace: { ...base.huggingFace, ...huggingFace },
    technicalNotes: view.model.technicalNotes,
    authorization: {
      ...view.model.authorization,
      coordinatorName: coordinatorContact(view.model.authorization).name,
      coordinatorEmail: coordinatorContact(view.model.authorization).email,
    },
  };
}

export function readinessOf(modelType: string, view: ModelView | null): ModelReadiness {
  if (modelType !== LLM_MODEL_TYPE) return "Tidak Tersedia";
  if (!view) return "Belum Dikonfigurasi";
  const errors = validateLLMConfiguration(LLM_MODEL_TYPE, toLLMConfiguration(view));
  const credentialMissing =
    view.endpoint &&
    needsCredential(view.endpoint.authType) &&
    !view.endpoint.credential.configured;
  if (Object.keys(errors).length || credentialMissing) return "Konfigurasi Belum Lengkap";
  return view.model.verified ? "Terverifikasi" : "Siap Diverifikasi";
}

export const readinessClass = (r: ModelReadiness) =>
  r === "Terverifikasi"
    ? "status-success"
    : r === "Siap Diverifikasi"
      ? "status-info"
      : r === "Konfigurasi Belum Lengkap"
        ? "status-warning"
        : "status-neutral";

const criticalSignature = (v: ModelView | null) =>
  JSON.stringify({
    a: v?.model.accessMethod,
    u: v?.endpoint?.url.trim(),
    t: v?.endpoint?.authType,
    r: v?.huggingFace?.repositoryUrl.trim(),
  });

let counter = 100;
const nextId = (prefix: string) => `${prefix}-${String(++counter).padStart(3, "0")}`;

/**
 * Creates or replaces the model configuration owned by a use case. A null contract removes it.
 * Changing the access method, endpoint URL, authentication type, or repository clears verification.
 */
export function saveModelConfiguration(
  useCaseId: string,
  organizationId: string,
  modelType: string,
  contract: LLMTestingContract | null,
): RegisteredAIModel | null {
  const previous = getModelView(useCaseId);
  if (!contract || !contract.accessMethod) {
    if (!previous) return null;
    emit({
      models: state.models.filter((m) => m.id !== previous.model.id),
      endpoints: state.endpoints.filter((e) => e.registeredModelId !== previous.model.id),
      huggingFace: state.huggingFace.filter((h) => h.registeredModelId !== previous.model.id),
    });
    return null;
  }
  const now = new Date().toISOString();
  const modelId = previous?.model.id ?? nextId("MDL");
  const endpoint: EndpointConfigRecord | undefined =
    usesEndpoint(contract.accessMethod) && contract.endpoint
      ? {
          ...contract.endpoint,
          id: previous?.endpoint?.id ?? nextId("EPC"),
          registeredModelId: modelId,
          credential: { ...contract.endpoint.credential, secretRef: null },
        }
      : undefined;
  const huggingFace: HuggingFaceConfigRecord | undefined =
    usesHuggingFace(contract.accessMethod) && contract.huggingFace
      ? {
          ...emptyLLMConfiguration().huggingFace,
          ...contract.huggingFace,
          id: previous?.huggingFace?.id ?? nextId("HFC"),
          registeredModelId: modelId,
        }
      : undefined;
  const authorization = contract.authorization ?? emptyLLMConfiguration().authorization;
  const draft: RegisteredAIModel = {
    id: modelId,
    useCaseId,
    organizationId,
    modelType,
    accessMethod: contract.accessMethod,
    endpointConfigId: endpoint?.id,
    huggingFaceConfigId: huggingFace?.id,
    testingAuthorized: authorization.confirmed,
    authorization,
    technicalNotes: contract.technicalNotes ?? "",
    verified: false,
    needsRevalidation: false,
    preparation: previous?.model.preparation ?? null,
    createdAt: previous?.model.createdAt ?? now,
    updatedAt: now,
  };
  const changed =
    criticalSignature(previous) !== criticalSignature({ model: draft, endpoint, huggingFace });
  draft.verified = Boolean(previous?.model.verified && !changed);
  draft.needsRevalidation =
    Boolean(previous && changed && (previous.model.verified || previous.model.needsRevalidation)) ||
    Boolean(previous?.model.needsRevalidation && !draft.verified && !changed);
  emit({
    models: [...state.models.filter((m) => m.id !== modelId), draft],
    endpoints: [
      ...state.endpoints.filter((e) => e.registeredModelId !== modelId),
      ...(endpoint ? [endpoint] : []),
    ],
    huggingFace: [
      ...state.huggingFace.filter((h) => h.registeredModelId !== modelId),
      ...(huggingFace ? [huggingFace] : []),
    ],
  });
  return draft;
}

/** Whether the existing credential indicator survives an edit without re-entering the secret. */
export function credentialStillConfigured(useCaseId: string, authType: string) {
  const ep = getModelView(useCaseId)?.endpoint;
  return Boolean(ep && ep.authType === authType && ep.credential.configured);
}

export const canPrepareTesting = (role: DemoRole) => role === "admin" || role === "superadmin";

export function markModelVerified(useCaseId: string, role: DemoRole, modelType: string) {
  const view = getModelView(useCaseId);
  if (!view || !canPrepareTesting(role)) throw new Error("Tidak memiliki izin verifikasi.");
  if (readinessOf(modelType, view) !== "Siap Diverifikasi")
    throw new Error("Konfigurasi belum siap diverifikasi.");
  emit({
    ...state,
    models: state.models.map((m) =>
      m.id === view.model.id
        ? { ...m, verified: true, needsRevalidation: false, updatedAt: new Date().toISOString() }
        : m,
    ),
  });
}

export function savePreparation(useCaseId: string, role: DemoRole, preparation: TestPreparation) {
  const view = getModelView(useCaseId);
  if (!view || !canPrepareTesting(role))
    throw new Error("Tidak memiliki izin menyiapkan pengujian.");
  emit({
    ...state,
    models: state.models.map((m) => (m.id === view.model.id ? { ...m, preparation } : m)),
  });
}
