/** Platform AI model registry — MOCK store (in-memory demo data, no real inference). */
import { useSyncExternalStore } from "react";

export type AIModelProvider = "openai_compatible" | "huggingface" | "ollama" | "internal";
export type AIModelCapability = "chat" | "embedding" | "rerank" | "classification";

export interface AIModel {
  id: string;
  name: string;
  provider: AIModelProvider;
  modelId: string;
  capability: AIModelCapability;
  endpoint: string;
  active: boolean;
  updatedAt: string;
}
export type AIModelInput = Omit<AIModel, "id" | "updatedAt">;

export const providerLabels: Record<AIModelProvider, string> = {
  openai_compatible: "OpenAI-compatible",
  huggingface: "Hugging Face",
  ollama: "Ollama",
  internal: "Internal",
};
export const capabilityLabels: Record<AIModelCapability, string> = {
  chat: "Chat / Generasi",
  embedding: "Embedding",
  rerank: "Rerank",
  classification: "Klasifikasi",
};

export type AIModelRegistryViewState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready" };

const seed = (): AIModel[] => [
  {
    id: "mdl-001",
    name: "Sahabat-AI 8B Instruct",
    provider: "huggingface",
    modelId: "GoToCompany/llama3-8b-cpt-sahabatai-v1-instruct",
    capability: "chat",
    endpoint: "https://inference.grazu.example/v1/chat",
    active: true,
    updatedAt: "2026-09-12T08:00:00.000Z",
  },
  {
    id: "mdl-002",
    name: "Multilingual E5 Large",
    provider: "huggingface",
    modelId: "intfloat/multilingual-e5-large",
    capability: "embedding",
    endpoint: "https://inference.grazu.example/v1/embeddings",
    active: true,
    updatedAt: "2026-09-12T08:00:00.000Z",
  },
  {
    id: "mdl-003",
    name: "BGE Reranker v2",
    provider: "internal",
    modelId: "BAAI/bge-reranker-v2-m3",
    capability: "rerank",
    endpoint: "https://inference.grazu.example/v1/rerank",
    active: false,
    updatedAt: "2026-08-30T08:00:00.000Z",
  },
  {
    id: "mdl-004",
    name: "Qwen 2.5 7B (Ollama)",
    provider: "ollama",
    modelId: "qwen2.5:7b",
    capability: "chat",
    endpoint: "https://ollama.grazu.example/api/chat",
    active: true,
    updatedAt: "2026-10-02T08:00:00.000Z",
  },
];

let models = seed();
let seq = 100;
const listeners = new Set<() => void>();
const emit = (next: AIModel[]) => {
  models = next;
  listeners.forEach((l) => l());
};
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
const readyState: AIModelRegistryViewState = { status: "ready" };

export const useAIModelRegistry = () =>
  useSyncExternalStore(
    subscribe,
    () => models,
    () => models,
  );
/** Kept as a hook so a future API-backed registry can surface loading/error states. */
export const useAIModelRegistryViewState = (): AIModelRegistryViewState => readyState;
export const getAIModels = () => models;
export const resetAIModelRegistry = () => emit(seed());

export function validateAIModel(input: AIModelInput): string | null {
  if (input.name.trim().length < 3) return "Nama model minimal 3 karakter.";
  if (!input.modelId.trim()) return "ID model wajib diisi.";
  if (!/^https?:\/\//.test(input.endpoint.trim())) return "Endpoint harus berupa URL http(s).";
  return null;
}

export const aiModelActions = {
  add(input: AIModelInput) {
    const error = validateAIModel(input);
    if (error) throw new Error(error);
    const model: AIModel = { ...input, id: `mdl-${++seq}`, updatedAt: new Date().toISOString() };
    emit([...models, model]);
    return model;
  },
  update(id: string, patch: Partial<AIModelInput>) {
    emit(
      models.map((m) => (m.id === id ? { ...m, ...patch, updatedAt: new Date().toISOString() } : m)),
    );
  },
  remove(id: string) {
    emit(models.filter((m) => m.id !== id));
  },
};
