import { grazuRequest } from "./grazu-api";
import type { UseCaseInformation } from "./use-cases";
import type { LLMConfiguration } from "./llm-config";
import type { RegisteredUseCase, RegisteredUseCaseAttachment } from "./use-cases-api";

export type UseCaseDatasetPayload =
  | { method: "huggingface"; huggingFaceUrl: string; metadata?: Record<string, unknown> }
  | { method: "upload"; attachmentIds: string[]; metadata?: Record<string, unknown> };
export type UseCaseLLMPayload = Pick<LLMConfiguration, "accessMethod" | "technicalNotes"> & {
  endpoint?: LLMConfiguration["endpoint"];
  huggingFace?: LLMConfiguration["huggingFace"];
  authorization: Omit<LLMConfiguration["authorization"], "contactPerson">;
  credential?: string;
};
export interface UseCaseRegistrationPayload {
  organizationId: string;
  title: string;
  data: Partial<UseCaseInformation>;
  draft?: boolean;
  declarationAccepted?: boolean;
  dataset?: UseCaseDatasetPayload;
  llmConfiguration?: UseCaseLLMPayload;
}

export interface UseCaseOrganization {
  id: string;
  name: string;
}
export function eligibleUseCaseOrganizations(signal?: AbortSignal) {
  return grazuRequest<{ items: UseCaseOrganization[] }>(
    "/use-cases/organizations",
    signal ? { signal } : {},
  );
}
export function registerUseCaseOrganization(
  organizationId: string,
  title: string,
  data?: Partial<UseCaseInformation>,
) {
  return grazuRequest<{ id: string; organizationId: string; title: string }>("/use-cases", {
    method: "POST",
    body: JSON.stringify({ organizationId, title, data }),
  });
}

export function createUseCaseRegistration(payload: UseCaseRegistrationPayload, idempotencyKey: string) {
  return grazuRequest<{ id: string; organizationId: string; title: string }>("/use-cases", {
    method: "POST",
    headers: { "Idempotency-Key": idempotencyKey },
    body: JSON.stringify(payload),
  });
}

export function updateUseCaseRegistration(id: string, payload: Omit<UseCaseRegistrationPayload, "draft" | "declarationAccepted">) {
  return grazuRequest<{ id: string; organizationId: string; title: string }>(`/use-cases/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export function submitUseCaseRegistration(id: string) {
  return grazuRequest<RegisteredUseCase>(`/use-cases/${encodeURIComponent(id)}/submit`, {
    method: "POST",
    body: JSON.stringify({ declarationAccepted: true }),
  });
}

export function uploadUseCaseAttachment(id: string, kind: "supporting" | "dataset", file: File, title: string, category = "", description = "") {
  const body = new FormData();
  body.set("kind", kind);
  body.set("title", title);
  body.set("category", category);
  body.set("description", description);
  body.set("file", file);
  return grazuRequest<Pick<RegisteredUseCaseAttachment, "id" | "kind" | "fileName" | "mimeType" | "fileSize" | "sha256">>(`/use-cases/${encodeURIComponent(id)}/attachments`, {
    method: "POST",
    body,
  });
}

export function promoteProposalAttachment(id: string, proposalId: string) {
  return grazuRequest<Pick<RegisteredUseCaseAttachment, "id" | "kind" | "fileName" | "mimeType" | "fileSize" | "sha256">>(`/use-cases/${encodeURIComponent(id)}/attachments/from-proposal`, {
    method: "POST",
    body: JSON.stringify({ proposalId }),
  });
}

export function removeUseCaseAttachment(id: string, attachmentId: string) {
  return grazuRequest<{ id: string; status: string }>(`/use-cases/${encodeURIComponent(id)}/attachments/${encodeURIComponent(attachmentId)}`, { method: "DELETE" });
}
export function updateRegisteredUseCaseOrganization(
  id: string,
  organizationId: string,
  title: string,
  data?: Partial<UseCaseInformation>,
) {
  return grazuRequest<{ id: string; organizationId: string; title: string }>(
    `/use-cases/${encodeURIComponent(id)}`,
    { method: "PATCH", body: JSON.stringify({ organizationId, title, data }) },
  );
}
