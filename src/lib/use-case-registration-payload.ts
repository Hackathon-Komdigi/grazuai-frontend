import type { RegistrationForm } from "./registration-form";
import type { RegionSelection } from "./regions";
import type { DatasetSubmission } from "./datasets";
import {
  LLM_MODEL_TYPE,
  coordinatorContact,
  usesEndpoint,
  usesHuggingFace,
  type LLMConfiguration,
} from "./llm-config";
import { normalizeUseCaseSelections } from "./use-case-selections";
import type { UseCaseRegistrationPayload } from "./use-case-organizations-api";

export function buildUseCaseRegistrationPayload(
  organizationId: string,
  form: RegistrationForm,
  region: RegionSelection,
  dataset: DatasetSubmission,
  llm: LLMConfiguration,
  credential: string,
): UseCaseRegistrationPayload {
  const data = {
    name: form.name,
    description: form.description,
    systemType: form.systemType,
    devStatus: form.devStatus,
    sector: form.sector,
    priorityArea: form.priorityArea,
    province: form.province,
    city: form.city,
    provinceCode: region.provinceCode,
    cityCode: region.cityCode,
    regionScope: region.scope,
    targetUserCategories: normalizeUseCaseSelections(form.targetUserCategories, form.targetUsers),
    purpose: form.purpose,
    modelType: form.modelType,
    modelProvider: form.modelProvider,
    supportingRepositoryUrl: form.supportingRepositoryUrl?.trim() ?? "",
    fineTuning: form.fineTuning,
    processedDataCategories: normalizeUseCaseSelections(
      form.processedDataCategories,
      form.dataTypes,
    ),
    personalData: form.personalData,
    sensitiveData: form.sensitiveData,
    risk: form.risk,
    impact: form.impact,
    humanOversight: form.humanOversight,
    mitigation: form.mitigation,
    securityPolicy: form.securityPolicy,
    ...(form.modelType === LLM_MODEL_TYPE && {
      technicalCoordinatorName: coordinatorContact(llm.authorization).name,
      technicalCoordinatorEmail: coordinatorContact(llm.authorization).email,
    }),
  };
  const payload: UseCaseRegistrationPayload = { organizationId, title: form.name, data };
  if (form.fineTuning === "Ya") {
    if (dataset.method === "huggingface")
      payload.dataset = {
        method: "huggingface",
        huggingFaceUrl: dataset.huggingFaceUrl?.trim() ?? "",
      };
    if (dataset.method === "upload")
      payload.dataset = {
        method: "upload",
        attachmentIds: (dataset.uploadedFiles ?? []).map((file) => file.id),
      };
  }
  if (form.modelType === LLM_MODEL_TYPE && llm.accessMethod) {
    const coordinator = coordinatorContact(llm.authorization);
    payload.llmConfiguration = {
      accessMethod: llm.accessMethod,
      ...(usesEndpoint(llm.accessMethod) && { endpoint: { ...llm.endpoint } }),
      ...(usesHuggingFace(llm.accessMethod) && { huggingFace: { ...llm.huggingFace } }),
      technicalNotes: llm.technicalNotes,
      authorization: {
        confirmed: llm.authorization.confirmed,
        environment: llm.authorization.environment,
        scopeLimits: llm.authorization.scopeLimits,
        requestLimit: llm.authorization.requestLimit,
        coordinatorName: coordinator.name,
        coordinatorEmail: coordinator.email,
      },
      ...(credential.trim() && usesEndpoint(llm.accessMethod) && { credential: credential.trim() }),
    };
  }
  return payload;
}
