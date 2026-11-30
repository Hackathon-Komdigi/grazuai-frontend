import { grazuRequest } from "./grazu-api";

export interface AssessmentActivity {
  id: string;
  module: "risk" | "ethics" | "red_teaming" | "devsecops";
  action: "started" | "retried";
  status: string;
  createdAt: string;
  actor: string;
}

export function getUseCaseAssessmentActivity(id: string, signal?: AbortSignal) {
  return grazuRequest<{ items: AssessmentActivity[] }>(`/use-cases/${id}/assessment-activity`, { signal: signal ?? null });
}
import {
  registrationStatusLabels,
  type RegistrationStatus,
  type UseCase,
  type UseCaseInformation,
} from "./use-cases";

export interface RegisteredUseCase {
  id: string;
  organizationId: string;
  organizationName: string;
  title: string;
  data: Partial<UseCaseInformation>;
  createdBy: string | null;
  status: string;
  registrationStatus: RegistrationStatus;
  revision: number;
  reviewNote?: string | null;
  lastReview?: UseCase["lastReview"] | null;
  revisions?: UseCase["revisions"];
  history?: {
    id?: string;
    previousStatus: RegistrationStatus | null;
    newStatus: RegistrationStatus;
    actor: string;
    note?: string | null;
    createdAt: string;
  }[];
  createdAt: string;
  updatedAt: string;
  canEdit: boolean;
  dataset?: {
    method: "huggingface" | "upload";
    huggingFaceUrl: string | null;
    metadata: Record<string, unknown>;
    analysisStatus: "not_started" | "queued" | "processing" | "completed" | "failed";
    attachmentIds: string[];
  };
  llmConfiguration?: {
    accessMethod: "endpoint" | "huggingface" | "both";
    endpoint?: Record<string, unknown> | null;
    huggingFace?: Record<string, unknown> | null;
    technicalNotes: string;
    authorization: Record<string, unknown>;
  };
  hasLLMCredential?: boolean;
  attachments?: RegisteredUseCaseAttachment[];
}

export interface RegisteredUseCaseAttachment {
  id: string;
  kind: "supporting" | "dataset";
  category: string | null;
  title: string;
  description: string;
  fileName: string;
  mimeType: string;
  fileSize: number;
  sha256: string;
  createdAt: string;
}

export function toUseCase(record: RegisteredUseCase): UseCase {
  const data = record.data ?? {};
  const registrationStatus =
    record.registrationStatus in registrationStatusLabels
      ? record.registrationStatus
      : "registered";
  return {
    description: "",
    systemType: "",
    devStatus: "",
    sector: "",
    priorityArea: "",
    province: "",
    city: "",
    targetUsers: "",
    purpose: "",
    modelType: "",
    modelProvider: "",
    dataSource: "",
    dataTypes: "",
    personalData: "Tidak",
    sensitiveData: "Tidak",
    risk: "Rendah",
    impact: "",
    humanOversight: "",
    mitigation: "",
    securityPolicy: "",
    ...data,
    id: record.id,
    name: record.title,
    org: record.organizationName,
    organizationId: record.organizationId,
    status: registrationStatusLabels[registrationStatus],
    registrationStatus,
    date: record.createdAt,
    updatedAt: record.updatedAt,
    revision: record.revision,
    awaitingReview: registrationStatus === "registered" || registrationStatus === "under_review",
    revisions: record.revisions ?? [],
    canEdit: record.canEdit,
    ...(record.reviewNote ? { reviewNote: record.reviewNote } : {}),
    ...(record.lastReview ? { lastReview: record.lastReview } : {}),
    history: record.history ?? [],
  };
}

export function reviewRegisteredUseCase(
  id: string,
  action: "start" | "approve" | "reject" | "revise" | "reopen",
  note: string,
) {
  return grazuRequest<RegisteredUseCase>(`/use-cases/${encodeURIComponent(id)}/review`, {
    method: "POST",
    body: JSON.stringify({ action, note }),
  });
}

export function listRegisteredUseCases(signal?: AbortSignal) {
  return grazuRequest<{ items: RegisteredUseCase[] }>("/use-cases", signal ? { signal } : {});
}
export function getRegisteredUseCase(id: string, signal?: AbortSignal) {
  return grazuRequest<RegisteredUseCase>(
    `/use-cases/${encodeURIComponent(id)}`,
    signal ? { signal } : {},
  );
}
