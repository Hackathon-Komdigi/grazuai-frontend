/** Assignment of platform AI tasks to registered models — MOCK store. */
import { useSyncExternalStore } from "react";
import type { AIModel, AIModelCapability } from "./ai-model-registry";

export type AITask = "regulatory_chat" | "document_embedding" | "retrieval_rerank" | "risk_summary";

export const aiTasks: { id: AITask; label: string; capability: AIModelCapability }[] = [
  { id: "regulatory_chat", label: "Chatbot Regulasi", capability: "chat" },
  { id: "document_embedding", label: "Embedding Dokumen", capability: "embedding" },
  { id: "retrieval_rerank", label: "Rerank Hasil Retrieval", capability: "rerank" },
  { id: "risk_summary", label: "Ringkasan Penilaian Risiko", capability: "chat" },
];

export type AITaskAssignments = Record<AITask, string | null>;

const seed = (): AITaskAssignments => ({
  regulatory_chat: "mdl-001",
  document_embedding: "mdl-002",
  retrieval_rerank: "mdl-003",
  risk_summary: null,
});

let assignments = seed();
const listeners = new Set<() => void>();
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export const useAITaskAssignments = () =>
  useSyncExternalStore(
    subscribe,
    () => assignments,
    () => assignments,
  );
export const resetAITaskAssignments = () => {
  assignments = seed();
  listeners.forEach((l) => l());
};
export function assignAITask(task: AITask, modelId: string | null) {
  assignments = { ...assignments, [task]: modelId };
  listeners.forEach((l) => l());
}

export type AIConfigurationStatus = "consistent" | "attention" | "incomplete";
export interface AIModelConfigurationSummary {
  totalModels: number;
  activeModels: number;
  configuredAssignments: number;
  status: AIConfigurationStatus;
}

/**
 * incomplete: some task has no model; attention: a task points to an inactive, missing or
 * capability-mismatched model; consistent: every task maps to an active, matching model.
 */
export function getAIModelConfigurationSummary(
  models: AIModel[],
  current: AITaskAssignments,
): AIModelConfigurationSummary {
  const configured = aiTasks.filter((t) => current[t.id]);
  const problems = configured.filter((t) => {
    const model = models.find((m) => m.id === current[t.id]);
    return !model || !model.active || model.capability !== t.capability;
  });
  return {
    totalModels: models.length,
    activeModels: models.filter((m) => m.active).length,
    configuredAssignments: configured.length,
    status:
      configured.length < aiTasks.length
        ? "incomplete"
        : problems.length
          ? "attention"
          : "consistent",
  };
}
