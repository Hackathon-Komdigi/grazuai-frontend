import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { getRegisteredUseCase, toUseCase, type RegisteredUseCase } from "@/lib/use-cases-api";
import { Link, useBlocker, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { UploadDocumentDialog } from "@/components/grazu/upload-document-dialog";
import {
  documentLimitMessage,
  maxDocuments,
  validateDocumentBatch,
  formatSize,
  type DocInput,
} from "@/lib/documents";
import { useOrganization } from "@/lib/organization";
import { OrganizationSelect } from "@/components/grazu/organization-select";
import {
  eligibleUseCaseOrganizations,
  createUseCaseRegistration,
  updateUseCaseRegistration,
  submitUseCaseRegistration,
  uploadUseCaseAttachment,
  promoteProposalAttachment,
  removeUseCaseAttachment,
} from "@/lib/use-case-organizations-api";
import {
  organizationDisplayName,
  organizationSelectionError,
  resolveOrganization,
  useOrganizations,
} from "@/lib/admin-orgs";
import { GrazuApiError, useGrazuSession } from "@/lib/grazu-api";
import { chooseProposalOrganization } from "@/lib/proposal-organization-match";
import { RegionSelect } from "@/components/grazu/region-select";
import {
  emptyRegion,
  normalizeRegion,
  validateRegion,
  type RegionErrors,
  type RegionSelection,
} from "@/lib/regions";
import { type UseCase } from "@/lib/use-cases";
import { buildUseCaseRegistrationPayload } from "@/lib/use-case-registration-payload";
import { DatasetSubmissionFields } from "@/components/grazu/dataset-submission";
import { LLMConfigFields } from "@/components/grazu/llm-config-fields";
import { UseCaseMultiSelect } from "@/components/grazu/use-case-multi-select";
import { createUseCaseOption, listUseCaseOptions } from "@/lib/use-case-options-api";
import {
  displayUseCaseSelections,
  normalizeUseCaseSelections,
  type UseCaseOptionKind,
} from "@/lib/use-case-selections";
import { modelSummaryRows, SummaryList } from "@/components/grazu/model-config";
import {
  credentialStillConfigured,
  getModelView,
  saveModelConfiguration,
  toLLMConfiguration,
} from "@/lib/registered-models";
import {
  LLM_MODEL_TYPE,
  emptyLLMConfiguration,
  retainLLMConfiguration,
  sanitizeLLMConfiguration,
  needsCredential,
  validateLLMConfiguration,
  type LLMErrors,
} from "@/lib/llm-config";
import {
  emptyDatasetSubmission,
  getDatasetRegistration,
  sameDatasetSubmission,
  validateDatasetSubmission,
} from "@/lib/datasets";
import {
  registrationSteps as steps,
  registrationStepIssues,
  type RegistrationForm as Form,
} from "@/lib/registration-form";
import {
  mapProposalCandidate,
  mergeProposalCandidates,
  proposalReviewNotes,
  type ProposalExtractionResult,
} from "@/lib/proposal-extraction";
import { uploadProposalForExtraction } from "@/lib/proposal-extraction-api";
import {
  startProposalAnalysis,
  waitForProposalAnalysis,
  listActiveProposalAnalyses,
  getProposalAnalysisResult,
  cancelProposalAnalysis,
  ProposalAnalysisJobError,
  type ProposalAnalysisResult,
  type ProposalAnalysisStage,
  type ProposalAnalysisStatus,
  type RecoverableAnalysis,
} from "@/lib/proposal-analysis-api";
import { RegistrationEntry } from "@/components/grazu/registration-entry";
import {
  emptyRegistrationWorkflow,
  hasUnsavedRegistration,
  type RegistrationMethod,
} from "@/lib/registration";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
  AlertDialogAction,
} from "@/components/ui/alert-dialog";

const titles = [...steps.map((s) => s.title), "Review & Pengajuan"];
const registrationErrorLabel = (field: string) => {
  const key = field.replace(/^data\./, "");
  for (const group of steps) {
    const matched = group.fields.find((item) => item.key === key);
    if (matched) return `${group.title} · ${matched.label}`;
  }
  if (key.startsWith("dataset")) return "Teknologi & Data · Dataset fine-tuning";
  if (key.startsWith("llmConfiguration")) return "Teknologi & Data · Konfigurasi Model LLM";
  if (key === "attachments" || key === "proposalId")
    return "Review & Pengajuan · Dokumen Pendukung";
  return "Review & Pengajuan";
};
const empty = {
  ...Object.fromEntries(steps.flatMap((s) => s.fields.map((f) => [f.key, ""]))),
  targetUserCategories: [],
  processedDataCategories: [],
} as unknown as Form;

export function RegistrationWizard({
  existing,
  record,
}: {
  existing?: UseCase;
  record?: RegisteredUseCase | undefined;
}) {
  const serverDataset =
    record?.dataset && existing?.fineTuning === "Ya"
      ? {
          fineTuning: "Ya" as const,
          dataset: {
            method: record.dataset.method,
            huggingFaceUrl: record.dataset.huggingFaceUrl ?? "",
            uploadedFiles: (record.dataset.attachmentIds ?? []).flatMap((id) => {
              const file = record.attachments?.find((attachment) => attachment.id === id);
              return file ? [{ id, name: file.fileName, size: file.fileSize }] : [];
            }),
            analysisStatus: record.dataset.analysisStatus,
          },
        }
      : undefined;
  const initialDataset =
    serverDataset ?? (existing ? getDatasetRegistration(existing.id) : undefined);
  const initialForm: Form = existing
    ? {
        ...existing,
        fineTuning: existing.fineTuning ?? initialDataset?.fineTuning ?? "Tidak",
        targetUserCategories: normalizeUseCaseSelections(
          existing.targetUserCategories,
          existing.targetUsers,
        ),
        processedDataCategories: normalizeUseCaseSelections(
          existing.processedDataCategories,
          existing.dataTypes,
        ),
      }
    : empty;
  const [workflow, setWorkflow] = useState(() =>
    existing
      ? { ...emptyRegistrationWorkflow(), method: "manual" as const }
      : emptyRegistrationWorkflow(),
  );
  const [screen, setScreen] = useState<"selection" | "proposal" | "wizard">(
    existing ? "wizard" : "selection",
  );
  const step = workflow.currentStep;
  const setStep = (currentStep: number) => setWorkflow((value) => ({ ...value, currentStep }));
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [form, setForm] = useState<Form>(initialForm);
  const targetOptions = useQuery({
    queryKey: ["use-case-options", "target_user"],
    queryFn: ({ signal }) => listUseCaseOptions("target_user", signal),
    retry: false,
  });
  const dataOptions = useQuery({
    queryKey: ["use-case-options", "data_type"],
    queryFn: ({ signal }) => listUseCaseOptions("data_type", signal),
    retry: false,
  });
  const createOption = async (kind: UseCaseOptionKind, name: string) => {
    const created = await createUseCaseOption(kind, name);
    await queryClient.invalidateQueries({ queryKey: ["use-case-options", kind] });
    return created.name;
  };
  const [selectedOrganizationId, setSelectedOrganizationId] = useState<string | null>(
    existing?.organizationId ?? null,
  );
  const organizationManuallySelected = useRef(false);
  const realSession = useGrazuSession();
  const eligibleOrganizations = useQuery({
    queryKey: ["use-case-organizations"],
    queryFn: ({ signal }) => eligibleUseCaseOrganizations(signal),
    enabled: true,
    retry: false,
    staleTime: 0,
    refetchOnMount: "always",
  });
  const proposalOrganizations =
    workflow.method === "proposal"
      ? (eligibleOrganizations.data?.items ?? []).filter((item) =>
          realSession.data?.organizations?.some(
            (membership) => membership.id === item.id && membership.status === "active",
          ),
        )
      : (eligibleOrganizations.data?.items ?? []);
  const selectedOrganization = proposalOrganizations.find(
    (item) => item.id === selectedOrganizationId,
  );
  useEffect(() => {
    if (existing || !eligibleOrganizations.isSuccess) return;
    const items = proposalOrganizations;
    if (selectedOrganizationId && !items.some((item) => item.id === selectedOrganizationId)) {
      organizationManuallySelected.current = false;
      setSelectedOrganizationId(null);
      setForm((current) => ({ ...current, org: "" }));
    } else if (!selectedOrganizationId && items.length === 1) {
      setSelectedOrganizationId(items[0]!.id);
    }
  }, [existing, eligibleOrganizations.isSuccess, proposalOrganizations, selectedOrganizationId]);
  useEffect(() => {
    if (!existing && selectedOrganization)
      setForm((current) =>
        current.org === selectedOrganization.name
          ? current
          : { ...current, org: selectedOrganization.name },
      );
  }, [existing, selectedOrganization]);
  const [errors, setErrors] = useState<string[]>([]);
  const [agree, setAgree] = useState(false);
  const [done, setDone] = useState<UseCase | null>(null);
  const [attachments, setAttachments] = useState<DocInput[]>([]);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const submitPending = useRef(false);
  const draftId = useRef<string | null>(null);
  const createKey = useRef(crypto.randomUUID());
  const initialDraftPayload = useRef<ReturnType<typeof buildUseCaseRegistrationPayload> | null>(
    null,
  );
  const uploadedDatasetFiles = useRef(new Map<File, { id: string; name: string; size: number }>());
  const uploadedDocuments = useRef(new Map<DocInput, string>());
  const [dataset, setDataset] = useState(() =>
    initialDataset
      ? {
          ...initialDataset.dataset,
          ...("files" in initialDataset.dataset && initialDataset.dataset.files
            ? { files: [...initialDataset.dataset.files] }
            : {}),
        }
      : emptyDatasetSubmission(),
  );
  const [datasetError, setDatasetError] = useState<string | null>(null);
  const [llm, setLlm] = useState(() =>
    existing
      ? (() => {
          const base = emptyLLMConfiguration();
          const server = record?.llmConfiguration;
          const config = server
            ? ({
                ...base,
                accessMethod: server.accessMethod,
                endpoint: { ...base.endpoint, ...(server.endpoint ?? {}) },
                huggingFace: { ...base.huggingFace, ...(server.huggingFace ?? {}) },
                technicalNotes: server.technicalNotes ?? "",
                authorization: { ...base.authorization, ...(server.authorization ?? {}) },
              } as typeof base)
            : toLLMConfiguration(getModelView(existing.id));
          return {
            ...config,
            authorization: {
              ...config.authorization,
              coordinatorName:
                existing.technicalCoordinatorName || config.authorization.coordinatorName || "",
              coordinatorEmail:
                existing.technicalCoordinatorEmail || config.authorization.coordinatorEmail || "",
            },
          };
        })()
      : emptyLLMConfiguration(),
  );
  // Kredensial hanya berada di memori komponen sebelum dikirim ke penyimpanan terenkripsi API.
  const [llmCredential, setLlmCredential] = useState("");
  const [llmErrors, setLlmErrors] = useState<LLMErrors>({});
  const llmCredentialConfigured =
    needsCredential(llm.endpoint.authType) &&
    (Boolean(llmCredential) ||
      Boolean(
        record
          ? record.hasLLMCredential
          : existing && credentialStillConfigured(existing.id, llm.endpoint.authType),
      ));
  const [extraction, setExtraction] = useState<ProposalExtractionResult | null>(null);
  const [showAllReviewNotes, setShowAllReviewNotes] = useState(false);
  useEffect(() => {
    if (
      existing ||
      workflow.method !== "proposal" ||
      !extraction ||
      selectedOrganizationId ||
      organizationManuallySelected.current ||
      !realSession.isSuccess ||
      !eligibleOrganizations.isSuccess
    )
      return;
    const choice = chooseProposalOrganization(
      extraction.proposedOrganizationName,
      proposalOrganizations,
    );
    if (!choice.organization) return;
    setSelectedOrganizationId(choice.organization.id);
    setForm((current) => ({ ...current, org: choice.organization!.name }));
  }, [
    existing,
    workflow.method,
    extraction,
    selectedOrganizationId,
    realSession.isSuccess,
    eligibleOrganizations.isSuccess,
    proposalOrganizations,
  ]);
  const [analysisStatus, setAnalysisStatus] = useState<ProposalAnalysisStatus | "uploading" | null>(
    null,
  );
  const [currentStage, setCurrentStage] = useState<ProposalAnalysisStage | "" | null>(null);
  const [completedStages, setCompletedStages] = useState<ProposalAnalysisStage[]>([]);
  const [analysisProgress, setAnalysisProgress] = useState<{
    overallProgress: number;
    currentStageProgress: number;
    currentTask: string;
  } | null>(null);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [analysisRecovery, setAnalysisRecovery] = useState<RecoverableAnalysis | null>(null);
  const [candidateResult, setCandidateResult] = useState<ProposalAnalysisResult | null>(null);
  const [proposalReference, setProposalReference] = useState<{
    jobId: string;
    fileName: string;
    fileSize: number;
    mimeType: string;
  } | null>(null);
  const [reviewEditing, setReviewEditing] = useState(false);
  const [confirmedGroups, setConfirmedGroups] = useState<number[]>([]);
  const analysisVersion = useRef(0);
  const analysisAbort = useRef<AbortController | null>(null);
  const proposalJob = useRef<{ file: File; id: string } | null>(null);
  const activeAnalysisJobId = useRef<string | null>(null);
  useEffect(() => {
    if (existing) return;
    const controller = new AbortController();
    void listActiveProposalAnalyses(controller.signal)
      .then(({ items }) => {
        const latest = items.find(
          (item) =>
            item.status === "queued" || item.status === "processing" || item.status === "completed",
        );
        if (latest) setAnalysisRecovery(latest);
      })
      .catch(() => {});
    return () => controller.abort();
  }, [existing]);
  useEffect(
    () => () => {
      analysisVersion.current += 1;
      analysisAbort.current?.abort();
    },
    [],
  );
  const staged = useRef<DocInput[]>([]);
  const transferred = useRef(false);
  useEffect(() => {
    staged.current = attachments;
  }, [attachments]);
  useEffect(
    () => () => {
      if (!transferred.current)
        staged.current.forEach((a) => {
          if (a.previewUrl) URL.revokeObjectURL(a.previewUrl);
        });
    },
    [],
  );
  const [region, setRegion] = useState<RegionSelection>(() => {
    if (!existing) return emptyRegion;
    const normalized = normalizeRegion(existing.province, existing.city);
    return {
      provinceCode: existing.provinceCode ?? normalized?.provinceCode ?? null,
      provinceName: normalized?.provinceName ?? existing.province,
      cityCode: existing.cityCode ?? normalized?.cityCode ?? null,
      cityName: normalized?.cityName ?? existing.city,
      scope: existing.regionScope ?? normalized?.scope ?? null,
    };
  });
  const [regionErrors, setRegionErrors] = useState<RegionErrors>({});
  const allIssues = steps.map((_, i) => {
    const issues = registrationStepIssues(form, region, dataset, i, llm);
    if (i !== 0) return issues;
    if (existing?.organizationId) return issues.filter((key) => key !== "org");
    const other = issues.filter((key) => key !== "org");
    return selectedOrganization ? other : [...other, "org"];
  });
  const incomplete = allIssues.some((issues) => issues.length > 0);
  const reviewNotes = proposalReviewNotes(
    extraction?.warnings ?? [],
    extraction?.proposedOrganizationName,
    selectedOrganization?.name,
  );
  const hasMoreReviewNotes =
    reviewNotes.length > 5 || reviewNotes.some((note) => note.message !== note.full);
  const { org } = useOrganization();
  useOrganizations(); // re-render when master names change
  // Perwakilan Organisasi mendaftar atas nama organisasinya — nama terisi otomatis dan tidak dapat diubah.
  const orgLocked = Boolean(existing);
  const savedDocuments = (record?.attachments ?? [])
    .filter((attachment) => attachment.kind === "supporting")
    .map((attachment) => ({
      ...attachment,
      category: attachment.category ?? "Dokumen pendukung lainnya",
      fileName: attachment.fileName,
      format: attachment.fileName.split(".").pop()?.toUpperCase() ?? "",
      size: attachment.fileSize,
    }));
  const proposalDocument =
    workflow.method === "proposal" && proposalReference
      ? { fileName: proposalReference.fileName, size: proposalReference.fileSize }
      : null;
  const attachmentCount = savedDocuments.length + attachments.length + (proposalDocument ? 1 : 0);
  useEffect(() => {
    setAgree(false);
  }, [form, dataset, attachments]);
  useEffect(() => {
    if (orgLocked && !existing && selectedOrganization)
      setForm((f) =>
        f.org === selectedOrganization.name ? f : { ...f, org: selectedOrganization.name },
      );
  }, [orgLocked, selectedOrganization, existing]);
  const dirty =
    !done &&
    (existing
      ? JSON.stringify(form) !== JSON.stringify(initialForm) ||
        !sameDatasetSubmission(dataset, initialDataset?.dataset ?? emptyDatasetSubmission()) ||
        attachments.length > 0 ||
        agree
      : hasUnsavedRegistration(
          form,
          orgLocked ? (selectedOrganization?.name ?? org.key) : null,
          workflow.proposalFile,
          attachments.length,
          dataset.method !== null,
          agree,
        ));
  const blocker = useBlocker({
    shouldBlockFn: () => dirty,
    enableBeforeUnload: dirty,
    withResolver: true,
  });
  const discardDialog = (
    <AlertDialog
      open={blocker.status === "blocked"}
      onOpenChange={(open) => {
        if (!open) blocker.reset?.();
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {existing ? "Batalkan perubahan?" : "Batalkan pendaftaran?"}
          </AlertDialogTitle>
          <AlertDialogDescription>
            Isian pendaftaran belum disimpan. Meninggalkan halaman akan membuang isian yang sedang
            Anda kerjakan.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel onClick={() => blocker.reset?.()}>Lanjutkan Mengisi</AlertDialogCancel>
          <AlertDialogAction onClick={() => blocker.proceed?.()}>
            Buang Isian dan Keluar
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
  const chooseMethod = (method: RegistrationMethod) => {
    setWorkflow((value) => ({ ...value, method, currentStep: 0 }));
    setReviewEditing(false);
    setErrors([]);
    setRegionErrors({});
    setDatasetError(null);
    setAgree(false);
    setScreen(method === "manual" ? "wizard" : "proposal");
  };
  const backToMethods = () => {
    setWorkflow((value) => ({ ...value, method: null }));
    setScreen("selection");
  };
  const applyProposalCandidate = (result: ProposalAnalysisResult, index: number) => {
    const candidate = result.candidates[index];
    if (!candidate) return;
    const choice = chooseProposalOrganization(
      candidate.proposedOrganizationName,
      proposalOrganizations,
      organizationManuallySelected.current ? selectedOrganizationId : null,
    );
    const organization = choice.organization;
    if (choice.reason !== "manual") setSelectedOrganizationId(organization?.id ?? null);
    const mapped = mapProposalCandidate(
      candidate,
      result,
      organization?.name,
      choice.reason === "matched",
    );
    setForm((current) => ({
      ...mergeProposalCandidates(current, mapped.extraction),
      org: organization?.name ?? "",
    }));
    setRegion((current) => (current.provinceCode ? current : mapped.region));
    setDataset((current) => (current.method ? current : mapped.dataset));
    setLlm((current) =>
      current.accessMethod || current.endpoint.url || current.huggingFace.repositoryUrl
        ? current
        : mapped.llm,
    );
    setLlmCredential("");
    setExtraction(mapped.extraction);
    setShowAllReviewNotes(false);
    setConfirmedGroups([]);
    setAgree(false);
    setCandidateResult(null);
    setReviewEditing(false);
    setStep(4);
    setScreen("wizard");
  };
  const receiveProposalResult = (result: ProposalAnalysisResult) => {
    if (!result.candidates.length) {
      setAnalysisError(
        "Tidak ada produk AI yang dapat diidentifikasi dari proposal. Periksa dokumen lalu pilih Analisis Ulang.",
      );
      proposalJob.current = null;
      return;
    }
    if (result.candidates.length > 1) {
      setCandidateResult(result);
      setAnalysisError(null);
      return;
    }
    applyProposalCandidate(result, 0);
  };
  const trackProposal = async (id: string, controller: AbortController, version: number) => {
    const { result } = await waitForProposalAnalysis(
      id,
      (job) => {
        if (version !== analysisVersion.current) return;
        setAnalysisStatus(job.status);
        setCurrentStage(job.currentStage ?? "");
        setCompletedStages(job.completedStages ?? []);
        setAnalysisProgress({
          overallProgress:
            job.overallProgress ??
            (job.status === "completed" ? 100 : (job.completedStages?.length ?? 0) * 20),
          currentStageProgress: job.currentStageProgress ?? 0,
          currentTask: job.currentTask ?? "",
        });
      },
      controller.signal,
    );
    if (version !== analysisVersion.current) return;
    setAnalysisStatus("completed");
    receiveProposalResult(result);
  };
  const analyzeProposal = async () => {
    const file = workflow.proposalFile;
    if (
      !file ||
      analysisStatus === "uploading" ||
      analysisStatus === "queued" ||
      analysisStatus === "processing"
    )
      return;
    const version = ++analysisVersion.current;
    const sameJob = proposalJob.current?.file === file && activeAnalysisJobId.current;
    setAnalysisStatus("uploading");
    if (!sameJob) {
      setCurrentStage("");
      setCompletedStages([]);
      setAnalysisProgress(null);
    }
    setAnalysisError(null);
    setCandidateResult(null);
    const controller = new AbortController();
    analysisAbort.current = controller;
    try {
      if (sameJob) {
        await trackProposal(activeAnalysisJobId.current!, controller, version);
        return;
      }
      let id = proposalJob.current?.file === file ? proposalJob.current.id : null;
      if (!id) {
        const job = await uploadProposalForExtraction(file, controller.signal);
        id = job.id;
        proposalJob.current = { file, id };
      }
      if (version !== analysisVersion.current) return;
      setAnalysisStatus("queued");
      const job = await startProposalAnalysis(id, selectedOrganizationId, controller.signal);
      void queryClient.invalidateQueries({ queryKey: ["organization-summary"] });
      activeAnalysisJobId.current = job.jobId;
      setProposalReference({
        jobId: job.jobId,
        fileName: file.name,
        fileSize: file.size,
        mimeType: file.type,
      });
      await trackProposal(job.jobId, controller, version);
    } catch (error) {
      if (
        version === analysisVersion.current &&
        !(error instanceof DOMException && error.name === "AbortError")
      ) {
        if (error instanceof ProposalAnalysisJobError) {
          setAnalysisStatus(error.status);
          proposalJob.current = null;
        } else setAnalysisStatus(null);
        setAnalysisError(
          error instanceof Error ? error.message : "Analisis proposal gagal. Silakan coba lagi.",
        );
      }
    } finally {
      if (analysisAbort.current === controller) analysisAbort.current = null;
    }
  };
  const restoreProposal = async () => {
    const job = analysisRecovery;
    if (!job) return;
    const version = ++analysisVersion.current;
    const controller = new AbortController();
    analysisAbort.current = controller;
    setScreen("proposal");
    setWorkflow((current) => ({ ...current, method: "proposal" }));
    setProposalReference({
      jobId: job.jobId,
      fileName: job.fileName,
      fileSize: job.fileSize,
      mimeType: job.mimeType,
    });
    activeAnalysisJobId.current = job.jobId;
    setAnalysisStatus(job.status);
    setCurrentStage(job.currentStage ?? "");
    setAnalysisProgress(null);
    setAnalysisError(null);
    try {
      if (job.status === "completed") {
        const { result } = await getProposalAnalysisResult(job.jobId, controller.signal);
        if (version === analysisVersion.current) receiveProposalResult(result);
      } else await trackProposal(job.jobId, controller, version);
    } catch (error) {
      if (
        version === analysisVersion.current &&
        !(error instanceof DOMException && error.name === "AbortError")
      ) {
        setAnalysisStatus(null);
        setAnalysisError(
          error instanceof Error
            ? error.message
            : "Hasil analisis tidak dapat dipulihkan. Unggah ulang proposal.",
        );
      }
    } finally {
      if (analysisAbort.current === controller) analysisAbort.current = null;
    }
  };
  const submit = async () => {
    if (!agree || submitPending.current) return;
    const invalidStep = allIssues.findIndex((issues) => issues.length > 0);
    if (invalidStep >= 0) {
      setErrors(allIssues[invalidStep] ?? []);
      setRegionErrors(invalidStep === 1 ? validateRegion(region) : {});
      setDatasetError(
        invalidStep === 2 ? validateDatasetSubmission(form.fineTuning, dataset) : null,
      );
      setLlmErrors(invalidStep === 2 ? validateLLMConfiguration(form.modelType, llm) : {});
      setReviewEditing(true);
      setStep(invalidStep);
      return;
    }
    const datasetProblem = validateDatasetSubmission(form.fineTuning, dataset);
    if (datasetProblem) {
      setDatasetError(datasetProblem);
      setStep(2);
      return;
    }
    const error = validateDocumentBatch(
      attachments,
      proposalDocument ? [...savedDocuments, proposalDocument] : savedDocuments,
    );
    if (error) {
      setSubmitError(error);
      return;
    }
    submitPending.current = true;
    setSubmitting(true);
    setSubmitError("");
    try {
      if (workflow.method === "proposal" && !proposalReference)
        throw new Error(
          "Referensi proposal belum tersedia. Analisis ulang proposal sebelum mengajukan.",
        );
      if (!existing && (!eligibleOrganizations.isSuccess || !selectedOrganization)) {
        setSubmitError("Pilih organisasi aktif yang dapat Anda wakili.");
        setStep(0);
        return;
      }
      const organizationId = existing?.organizationId ?? selectedOrganization!.id;
      if (!organizationId || !realSession.isSuccess)
        throw new Error("Sesi atau organisasi belum tersedia. Masuk kembali dan coba lagi.");
      let id = existing?.id ?? draftId.current;
      if (!existing && id) {
        const previous = await getRegisteredUseCase(id).catch(() => null);
        if (previous?.registrationStatus === "registered") {
          await queryClient.invalidateQueries({ queryKey: ["registered-use-cases"] });
          transferred.current = true;
          setDone(toUseCase(previous));
          return;
        }
      }
      if (!id) {
        initialDraftPayload.current ??= buildUseCaseRegistrationPayload(
          organizationId,
          form,
          region,
          dataset,
          llm,
          llmCredential,
        );
        const created = await createUseCaseRegistration(
          {
            organizationId: initialDraftPayload.current.organizationId,
            title: initialDraftPayload.current.title,
            data: initialDraftPayload.current.data,
            draft: true,
          },
          createKey.current,
        );
        id = created.id;
        draftId.current = id;
      }
      for (const [file, uploaded] of uploadedDatasetFiles.current) {
        if (
          form.fineTuning !== "Ya" ||
          dataset.method !== "upload" ||
          !dataset.files?.includes(file)
        ) {
          await removeUseCaseAttachment(id, uploaded.id);
          uploadedDatasetFiles.current.delete(file);
        }
      }
      for (const [document, attachmentId] of uploadedDocuments.current) {
        if (!attachments.includes(document)) {
          await removeUseCaseAttachment(id, attachmentId);
          uploadedDocuments.current.delete(document);
        }
      }
      if (form.fineTuning === "Ya" && dataset.method === "upload") {
        for (const file of dataset.files ?? []) {
          if (uploadedDatasetFiles.current.has(file)) continue;
          const uploaded = await uploadUseCaseAttachment(id, "dataset", file, file.name);
          uploadedDatasetFiles.current.set(file, {
            id: uploaded.id,
            name: uploaded.fileName,
            size: uploaded.fileSize,
          });
        }
      }
      for (const document of attachments) {
        if (uploadedDocuments.current.has(document)) continue;
        if (!document.file)
          throw new Error(`Berkas ${document.fileName} perlu dipilih kembali sebelum dikirim.`);
        const uploaded = await uploadUseCaseAttachment(
          id,
          "supporting",
          document.file,
          document.title,
          document.category,
          document.description,
        );
        uploadedDocuments.current.set(document, uploaded.id);
      }
      if (workflow.method === "proposal" && proposalReference)
        await promoteProposalAttachment(id, proposalReference.jobId);
      const selectedDataset =
        form.fineTuning === "Ya" && dataset.method === "upload"
          ? {
              ...dataset,
              uploadedFiles: [
                ...(dataset.uploadedFiles ?? []),
                ...(dataset.files ?? []).flatMap((file) => {
                  const uploaded = uploadedDatasetFiles.current.get(file);
                  return uploaded ? [uploaded] : [];
                }),
              ],
            }
          : dataset;
      const payload = buildUseCaseRegistrationPayload(
        organizationId,
        form,
        region,
        selectedDataset,
        llm,
        llmCredential,
      );
      await updateUseCaseRegistration(id, payload);
      if (!existing || existing.registrationStatus === "draft") await submitUseCaseRegistration(id);
      const record = await getRegisteredUseCase(id);
      const uc = toUseCase(record);
      await queryClient.invalidateQueries({ queryKey: ["registered-use-cases"] });
      await queryClient.invalidateQueries({
        queryKey: ["registered-use-case", realSession.data?.user.id, uc.id],
      });
      const contract = sanitizeLLMConfiguration(form.modelType, llm, llmCredentialConfigured);
      retainLLMConfiguration(uc.id, contract);
      saveModelConfiguration(uc.id, uc.org, form.modelType, contract);
      setLlmCredential("");
      transferred.current = true;
      setDone(uc);
    } catch (error) {
      if (error instanceof GrazuApiError && error.details.length) {
        const detail = error.details[0]!;
        setSubmitError(`${registrationErrorLabel(detail.field ?? "")}: ${detail.message}`);
      } else setSubmitError(error instanceof Error ? error.message : "Perubahan gagal disimpan.");
    } finally {
      submitPending.current = false;
      setSubmitting(false);
    }
  };

  const validate = (i: number) => {
    const current = steps[i];
    if (!current) return false;
    const missing = allIssues[i] ?? [];
    const hasRegion = current.fields.some((f) => f.type === "region");
    const re = hasRegion ? validateRegion(region) : {};
    setErrors(missing);
    setRegionErrors(re);
    const datasetProblem = i === 2 ? validateDatasetSubmission(form.fineTuning, dataset) : null;
    setDatasetError(datasetProblem);
    setLlmErrors(i === 2 ? validateLLMConfiguration(form.modelType, llm) : {});
    return missing.length === 0 && !re.province && !re.city && !datasetProblem;
  };
  const next = () => {
    if (!validate(step)) return;
    if (reviewEditing) {
      setConfirmedGroups((groups) => [...new Set([...groups, step])]);
      setReviewEditing(false);
      setStep(4);
    } else setStep(step + 1);
  };

  if (done) {
    return (
      <section className="mx-auto max-w-xl rounded-md border bg-card p-8 text-center">
        <span className="status status-success">
          {existing ? "Perubahan disimpan" : "Pengajuan terkirim"}
        </span>
        <h1 className="mt-5 text-xl font-semibold">{done.name}</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Use case tercatat dengan nomor {done.id} berstatus {done.status}.
          {attachments.length > 0 && ` ${attachments.length} dokumen pendukung tersimpan.`}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Button asChild>
            <Link to="/app/use-cases/$id" params={{ id: done.id }}>
              Lihat Detil & Jalankan Asesmen
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link to="/app/use-cases">Kembali ke registri</Link>
          </Button>
        </div>
      </section>
    );
  }

  if (
    !existing &&
    (!realSession.isSuccess || !realSession.data.permissions.includes("usecases.create"))
  )
    return (
      <section className="border-y py-8">
        <h1 className="text-xl font-semibold">Pendaftaran tidak tersedia untuk peran ini</h1>
        <Button asChild variant="outline" className="mt-4">
          <Link to="/app/use-cases">Kembali ke registri</Link>
        </Button>
      </section>
    );

  if (screen !== "wizard") {
    return (
      <>
        <RegistrationEntry
          screen={screen}
          proposalFile={workflow.proposalFile}
          organizations={proposalOrganizations}
          selectedOrganizationId={selectedOrganizationId}
          onOrganizationSelect={(id) => {
            const picked = proposalOrganizations.find((item) => item.id === id);
            organizationManuallySelected.current = Boolean(picked);
            setSelectedOrganizationId(picked?.id ?? null);
            setForm((current) => ({ ...current, org: picked?.name ?? "" }));
          }}
          onMethod={chooseMethod}
          onFile={(proposalFile) => {
            analysisAbort.current?.abort();
            analysisVersion.current += 1;
            if (
              activeAnalysisJobId.current &&
              (analysisStatus === "queued" || analysisStatus === "processing")
            )
              void cancelProposalAnalysis(activeAnalysisJobId.current).catch(() => {});
            activeAnalysisJobId.current = null;
            proposalJob.current = null;
            setAnalysisStatus(null);
            setCurrentStage(null);
            setCompletedStages([]);
            setAnalysisProgress(null);
            setCandidateResult(null);
            setProposalReference(null);
            setAnalysisRecovery(null);
            setAnalysisError(null);
            setWorkflow((value) => ({ ...value, proposalFile }));
          }}
          onContinue={() => {
            void analyzeProposal();
          }}
          processingStatus={analysisStatus}
          currentStage={currentStage}
          completedStages={completedStages}
          overallProgress={analysisProgress?.overallProgress ?? 0}
          currentStageProgress={analysisProgress?.currentStageProgress ?? 0}
          currentTask={analysisProgress?.currentTask ?? ""}
          analysisError={analysisError}
          recovery={analysisRecovery}
          onRestore={() => {
            void restoreProposal();
          }}
          candidateNames={
            candidateResult?.candidates.map((candidate) =>
              String(candidate.data?.["name"] ?? ""),
            ) ?? []
          }
          onCandidateSelect={(index) => {
            if (candidateResult) applyProposalCandidate(candidateResult, index);
          }}
          onBack={backToMethods}
          onCancel={() => {
            if (
              activeAnalysisJobId.current &&
              (analysisStatus === "queued" || analysisStatus === "processing")
            )
              void cancelProposalAnalysis(activeAnalysisJobId.current).catch(() => {});
            void navigate({ to: "/app/use-cases" });
          }}
        />
        {discardDialog}
      </>
    );
  }

  return (
    <>
      {discardDialog}
      <div className="mb-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          {!existing && (
            <Button variant="ghost" size="sm" onClick={backToMethods}>
              <ArrowLeft className="size-4" />
              Kembali ke Pilihan Metode
            </Button>
          )}
          <Button
            variant="ghost"
            size="sm"
            className="text-muted-foreground"
            onClick={() => {
              void navigate({ to: "/app/use-cases" });
            }}
          >
            {existing ? "Batalkan Perubahan" : "Batalkan Pendaftaran"}
          </Button>
        </div>
        <h1 className="mt-3 text-2xl font-semibold">
          {existing ? "Edit Use Case" : "Daftarkan Use Case"}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Langkah {step + 1} dari {titles.length} · {titles[step]}
        </p>
      </div>
      {workflow.method === "proposal" && (workflow.proposalFile || proposalReference) && (
        <div className="mb-5 flex flex-wrap items-center gap-3 border-b pb-4 text-xs">
          <FileText className="size-4 shrink-0 text-primary" />
          <div className="min-w-0 flex-1">
            <p className="break-all font-medium">
              {workflow.proposalFile?.name ?? proposalReference?.fileName} ·{" "}
              {formatSize(workflow.proposalFile?.size ?? proposalReference?.fileSize ?? 0)}
            </p>
            <p className="mt-1 text-muted-foreground">
              Isian awal diambil dari proposal. Periksa dan lengkapi sebelum mengajukan. Proposal
              hanya disimpan sementara.
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={() => setScreen("proposal")}>
            Ubah Proposal
          </Button>
        </div>
      )}
      <ol className="mb-6 grid grid-cols-5 gap-2" aria-label="Progres pendaftaran">
        {titles.map((t, i) => (
          <li key={t}>
            <div className={`h-1 rounded-full ${i <= step ? "bg-primary" : "bg-border"}`} />
            <p
              className={`mt-2 hidden text-[11px] md:block ${i === step ? "font-medium text-foreground" : "text-muted-foreground"}`}
            >
              {i + 1}. {t}
            </p>
          </li>
        ))}
      </ol>
      <section className="rounded-md border bg-card p-5 md:p-7">
        {step < steps.length ? (
          <div className="grid gap-5 md:grid-cols-2">
            {steps[step]?.fields.map((f) => {
              if (f.key === "city") return null;
              if (f.key === "province")
                return (
                  <RegionSelect
                    key="region"
                    value={region}
                    errors={regionErrors}
                    onChange={(r) => {
                      setRegion(r);
                      setRegionErrors({});
                      setForm({
                        ...form,
                        province: r.provinceName ?? "",
                        city: r.cityName ?? "",
                        provinceCode: r.provinceCode,
                        cityCode: r.cityCode,
                        regionScope: r.scope,
                      });
                    }}
                  />
                );
              const err = errors.includes(f.key);
              const common = {
                id: f.key,
                value: String(form[f.key] ?? ""),
                "aria-invalid": err,
                onChange: (e: { target: { value: string } }) => {
                  setForm({ ...form, [f.key]: e.target.value });
                  if (f.key === "fineTuning") {
                    setDatasetError(null);
                    setErrors((list) => list.filter((key) => key !== "fineTuning"));
                    if (e.target.value === "Tidak") setDataset(emptyDatasetSubmission());
                  }
                  if (f.key === "modelType" && e.target.value !== LLM_MODEL_TYPE) {
                    setLlm(emptyLLMConfiguration());
                    setLlmCredential("");
                    setLlmErrors({});
                  }
                },
              };
              return (
                <div key={f.key} className={f.type === "area" ? "md:col-span-2" : ""}>
                  <label htmlFor={f.key} className="mb-1.5 block text-xs font-medium">
                    {f.label} {!f.optional && <span className="text-destructive">*</span>}
                  </label>
                  {f.key === "targetUsers" || f.key === "dataTypes" ? (
                    <UseCaseMultiSelect
                      id={f.key}
                      label={f.label}
                      value={
                        f.key === "targetUsers"
                          ? (form.targetUserCategories ?? [])
                          : (form.processedDataCategories ?? [])
                      }
                      options={
                        (f.key === "targetUsers"
                          ? targetOptions.data
                          : dataOptions.data
                        )?.items.map((item) => item.name) ?? []
                      }
                      loading={(f.key === "targetUsers" ? targetOptions : dataOptions).isPending}
                      loadError={(f.key === "targetUsers" ? targetOptions : dataOptions).isError}
                      onRetry={() =>
                        void (f.key === "targetUsers" ? targetOptions : dataOptions).refetch()
                      }
                      onCreateCustom={(name) =>
                        createOption(f.key === "targetUsers" ? "target_user" : "data_type", name)
                      }
                      onChange={(values) => {
                        setForm((current) => ({
                          ...current,
                          [f.key === "targetUsers"
                            ? "targetUserCategories"
                            : "processedDataCategories"]: values,
                        }));
                        setErrors((current) => current.filter((key) => key !== f.key));
                      }}
                      error={err ? "Pilih setidaknya satu kategori." : undefined}
                    />
                  ) : f.type === "area" ? (
                    <Textarea {...common} rows={3} className="text-sm" />
                  ) : f.type === "select" ? (
                    <select
                      {...common}
                      className="h-9 w-full rounded-md border bg-card px-3 text-sm aria-[invalid=true]:border-destructive"
                    >
                      <option value="">Pilih...</option>
                      {f.options?.map((o) => (
                        <option key={o}>{o}</option>
                      ))}
                    </select>
                  ) : f.key === "org" && orgLocked ? (
                    <>
                      <Input
                        id={f.key}
                        value={
                          existing
                            ? organizationDisplayName({ org: existing.org })
                            : (selectedOrganization?.name ?? "Organisasi belum dipilih")
                        }
                        readOnly
                        aria-readonly
                        className="bg-muted text-sm text-muted-foreground"
                      />
                      <p className="mt-1 text-[11px] text-muted-foreground">
                        Terisi otomatis dari profil organisasi Anda.
                      </p>
                    </>
                  ) : f.key === "org" ? (
                    <OrganizationSelect
                      id={f.key}
                      value={
                        existing
                          ? (resolveOrganization({ org: form.org })?.id ?? (form.org || null))
                          : selectedOrganizationId
                      }
                      options={
                        existing
                          ? undefined
                          : (proposalOrganizations.map((item) => ({
                              ...item,
                              isActive: true,
                            })) ?? [])
                      }
                      error={err ? "invalid" : undefined}
                      onChange={(id) => {
                        const picked = proposalOrganizations.find((item) => item.id === id);
                        if (picked) {
                          organizationManuallySelected.current = true;
                          setSelectedOrganizationId(picked.id);
                          setForm((prev) => ({ ...prev, org: picked.name }));
                        }
                      }}
                    />
                  ) : (
                    <Input
                      {...common}
                      className="text-sm"
                      type={f.key === "supportingRepositoryUrl" ? "url" : "text"}
                      placeholder={
                        f.key === "supportingRepositoryUrl"
                          ? "https://github.com/organisasi/repositori"
                          : undefined
                      }
                    />
                  )}
                  {f.key === "supportingRepositoryUrl" && (
                    <p className="mt-1 text-xs text-muted-foreground">
                      repositori ini akan dilakukan audit scanning DevSecOps
                    </p>
                  )}
                  {err && f.key !== "targetUsers" && f.key !== "dataTypes" && (
                    <p className="mt-1 text-[11px] text-destructive">
                      {f.key === "supportingRepositoryUrl"
                        ? "Gunakan URL HTTPS GitHub, GitLab, atau Bitbucket yang valid."
                        : f.key === "org" && !orgLocked
                          ? ((existing
                              ? organizationSelectionError({ org: form.org })
                              : "Pilih organisasi aktif yang dapat Anda wakili.") ?? "Wajib diisi.")
                          : "Wajib diisi."}
                    </p>
                  )}
                  {f.key === "org" && !existing && eligibleOrganizations.isPending && (
                    <p className="mt-1 text-[11px] text-muted-foreground">Memuat organisasi…</p>
                  )}
                  {f.key === "org" &&
                    !existing &&
                    eligibleOrganizations.isSuccess &&
                    eligibleOrganizations.data.items.length === 0 && (
                      <p className="mt-1 text-[11px] text-muted-foreground">
                        Belum ada organisasi yang dapat dipilih.{" "}
                        <Link to="/app/organization" className="underline">
                          Kelola organisasi Anda
                        </Link>
                        {" · "}
                        <button
                          type="button"
                          className="underline"
                          onClick={() => void eligibleOrganizations.refetch()}
                        >
                          Muat ulang
                        </button>
                      </p>
                    )}
                  {f.key === "org" && !existing && eligibleOrganizations.isError && (
                    <p className="mt-1 text-[11px] text-destructive">
                      Organisasi belum dapat dimuat.{" "}
                      <button
                        type="button"
                        className="underline"
                        onClick={() => void eligibleOrganizations.refetch()}
                      >
                        Coba lagi
                      </button>
                    </p>
                  )}
                </div>
              );
            })}
            {step === 2 && form.fineTuning === "Ya" && (
              <DatasetSubmissionFields
                value={dataset}
                error={datasetError}
                onChange={(value) => {
                  setDataset(value);
                  setDatasetError(null);
                }}
              />
            )}
            {step === 2 && form.modelType === LLM_MODEL_TYPE && (
              <LLMConfigFields
                value={llm}
                errors={llmErrors}
                credential={llmCredential}
                credentialStored={Boolean(record?.hasLLMCredential)}
                onCredentialChange={setLlmCredential}
                onChange={(value) => {
                  setLlm(value);
                  setLlmErrors({});
                }}
              />
            )}
          </div>
        ) : (
          <div className="space-y-6">
            {extraction && (
              <div className="border-l-2 border-primary pl-4 text-xs leading-relaxed">
                <h2 className="font-semibold">Catatan registrasi usecase otomatis:</h2>
                <ul className="mt-2 list-disc space-y-1.5 pl-4 text-muted-foreground">
                  {(showAllReviewNotes ? reviewNotes : reviewNotes.slice(0, 5)).map(
                    (note, index) => (
                      <li key={`${note.title}-${index}`}>
                        <strong className="text-foreground">{note.title}:</strong>{" "}
                        {showAllReviewNotes ? note.full : note.message}
                      </li>
                    ),
                  )}
                </ul>
                {hasMoreReviewNotes && (
                  <Button
                    variant="link"
                    size="sm"
                    className="mt-1 h-auto p-0 text-xs"
                    onClick={() => setShowAllReviewNotes((value) => !value)}
                  >
                    {showAllReviewNotes ? "Ringkas catatan" : "Lihat semua catatan"}
                  </Button>
                )}
              </div>
            )}
            {incomplete && (
              <p role="alert" className="text-xs text-destructive">
                Terdapat beberapa field yang perlu ditinjau kembali. Silahkan melengkapi isian wajib
                yang belum terisi atau tidak valid melalui tombol Ubah sebelum mengajukan
                pendaftaran usecase.
              </p>
            )}
            {steps.map((s, i) => (
              <div key={s.title} className="border-b pb-5 last:border-0">
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="text-sm font-semibold">{s.title}</h2>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-primary"
                    onClick={() => {
                      setReviewEditing(true);
                      setErrors([]);
                      setStep(i);
                    }}
                  >
                    Ubah
                  </Button>
                </div>
                <dl className="grid gap-x-6 gap-y-3 text-xs md:grid-cols-2">
                  {s.fields.map((f) => (
                    <div key={f.key}>
                      <dt className="text-muted-foreground">{f.label}</dt>
                      <dd className="mt-1 break-all">
                        {f.key === "org"
                          ? existing
                            ? organizationDisplayName({ org: form.org })
                            : (selectedOrganization?.name ?? "Organisasi belum dipilih")
                          : f.key === "targetUsers"
                            ? displayUseCaseSelections(form.targetUserCategories, form.targetUsers)
                            : f.key === "dataTypes"
                              ? displayUseCaseSelections(
                                  form.processedDataCategories,
                                  form.dataTypes,
                                )
                              : String(form[f.key] ?? "").trim() || "—"}
                      </dd>
                      {(extraction || allIssues[i]?.includes(f.key)) && (
                        <p
                          className={`mt-1 text-[11px] ${allIssues[i]?.includes(f.key) ? "text-destructive" : "text-muted-foreground"}`}
                        >
                          {!(f.key === "targetUsers"
                            ? form.targetUserCategories?.length
                            : f.key === "dataTypes"
                              ? form.processedDataCategories?.length
                              : String(form[f.key] ?? "").trim())
                            ? "Belum Terisi"
                            : allIssues[i]?.includes(f.key)
                              ? "Perlu Diperiksa"
                              : extraction?.fields[f.key] !== undefined &&
                                  !confirmedGroups.includes(i)
                                ? "Perlu Diperiksa"
                                : "Terisi"}
                        </p>
                      )}
                    </div>
                  ))}
                </dl>
                {i === 2 && (
                  <div className="mt-3 text-xs">
                    <p className="text-muted-foreground">Dataset fine-tuning</p>
                    <p className="mt-1 break-words">
                      {form.fineTuning === "Tidak"
                        ? "Tidak diperlukan"
                        : dataset.method === "huggingface"
                          ? dataset.huggingFaceUrl
                          : dataset.method === "upload"
                            ? [
                                ...(dataset.uploadedFiles ?? []).map((file) => file.name),
                                ...(dataset.files ?? []).map((file) => file.name),
                              ].join(", ") || "Belum Terisi"
                            : "Belum Terisi"}
                    </p>
                    {allIssues[i]?.includes("dataset") && (
                      <p className="mt-1 text-destructive">
                        {validateDatasetSubmission(form.fineTuning, dataset)}
                      </p>
                    )}
                  </div>
                )}
              </div>
            ))}
            {form.modelType === LLM_MODEL_TYPE && (
              <div className="border-b pb-5">
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="text-sm font-semibold">Konfigurasi Model LLM</h2>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-primary"
                    onClick={() => {
                      setReviewEditing(true);
                      setErrors([]);
                      setStep(2);
                    }}
                  >
                    Ubah
                  </Button>
                </div>
                <SummaryList rows={modelSummaryRows(llm, llmCredentialConfigured)} />
              </div>
            )}
            <div className="border-b pb-5">
              <div className="mb-3 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 sm:flex sm:justify-between">
                <h2 className="min-w-0 text-sm font-semibold">
                  Dokumen Pendukung{" "}
                  <span className="font-normal text-muted-foreground">
                    (opsional) · {attachmentCount}/5
                  </span>
                </h2>
                <Button
                  variant="outline"
                  size="sm"
                  className="shrink-0"
                  disabled={attachmentCount >= maxDocuments}
                  onClick={() => setUploadOpen(true)}
                >
                  + Unggah Dokumen
                </Button>
              </div>
              {attachmentCount >= maxDocuments && (
                <p className="mb-3 text-xs text-muted-foreground">{documentLimitMessage}</p>
              )}
              {savedDocuments.length > 0 && (
                <ul className="mb-3 divide-y border-y text-xs">
                  {savedDocuments.map((doc) => (
                    <li key={doc.id} className="py-2">
                      <p className="font-medium">{doc.title}</p>
                      <p className="mt-1 text-muted-foreground">
                        {doc.category} · {doc.fileName} · {formatSize(doc.size)}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
              {workflow.method === "proposal" && proposalReference && (
                <div className="mb-3 rounded-md border px-3 py-2 text-xs">
                  <p className="font-medium">{proposalReference.fileName}</p>
                  <p className="mt-1 text-muted-foreground">
                    Proposal sementara ·{" "}
                    {proposalReference.fileName.split(".").pop()?.toUpperCase() ?? "Dokumen"} ·{" "}
                    {formatSize(proposalReference.fileSize)}
                  </p>
                  <p className="mt-1 text-muted-foreground">Belum menjadi lampiran permanen.</p>
                </div>
              )}
              {savedDocuments.length + attachments.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  {proposalDocument
                    ? "Belum ada dokumen pendukung lain."
                    : "Belum ada dokumen pendukung permanen."}
                </p>
              ) : (
                <ul className="divide-y rounded-md border text-xs">
                  {attachments.map((a, i) => (
                    <li
                      key={`${a.fileName}-${i}`}
                      className="flex items-center justify-between gap-2 px-3 py-2"
                    >
                      <span className="min-w-0">
                        <span className="block truncate font-medium">{a.title}</span>
                        <span className="break-words text-muted-foreground">
                          {a.category} · {a.format} · {formatSize(a.size)}
                        </span>
                      </span>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="shrink-0 text-destructive"
                        onClick={() => {
                          if (a.previewUrl) URL.revokeObjectURL(a.previewUrl);
                          setAttachments(attachments.filter((_, j) => j !== i));
                        }}
                      >
                        Hapus
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
              <UploadDocumentDialog
                open={uploadOpen}
                onOpenChange={setUploadOpen}
                existingDocuments={
                  proposalDocument
                    ? [...savedDocuments, ...attachments, proposalDocument]
                    : [...savedDocuments, ...attachments]
                }
                productLabel={
                  existing?.name ?? (form.name ? `${form.name} (pengajuan baru)` : "Use case baru")
                }
                onSubmit={(batch) => {
                  const error = validateDocumentBatch(
                    batch,
                    proposalDocument
                      ? [...savedDocuments, ...attachments, proposalDocument]
                      : [...savedDocuments, ...attachments],
                  );
                  if (error) throw new Error(error);
                  setAttachments((list) => [...list, ...batch]);
                }}
              />
            </div>
            <label className="flex items-start gap-2 text-xs">
              <input
                type="checkbox"
                checked={agree}
                onChange={(e) => setAgree(e.target.checked)}
                className="mt-0.5 accent-primary"
              />
              Saya menyatakan bahwa informasi yang disampaikan benar dan dapat
              dipertanggungjawabkan.
            </label>
            {!existing && <p className="text-xs text-muted-foreground">Pengajuan tidak langsung menjalankan asesmen. Setiap asesmen menggunakan 1 Kredit AI organisasi saat Anda menyetujui untuk menjalankannya di halaman detail use case.</p>}
          </div>
        )}
        <div className="mt-7 flex justify-between gap-3 border-t pt-5">
          <Button
            variant="outline"
            disabled={step === 0 && !reviewEditing}
            onClick={() => {
              setErrors([]);
              if (reviewEditing) {
                setReviewEditing(false);
                setStep(4);
              } else setStep(step - 1);
            }}
          >
            {reviewEditing ? "Kembali ke Review" : "Sebelumnya"}
          </Button>
          {step < steps.length ? (
            <Button onClick={next}>
              {reviewEditing ? "Simpan & Kembali ke Review" : "Selanjutnya"}
            </Button>
          ) : (
            <Button disabled={!agree || incomplete || submitting} onClick={submit}>
              {existing ? "Simpan Perubahan" : "Kirim Pengajuan"}
            </Button>
          )}
        </div>
        {submitError && (
          <p role="alert" className="mt-3 text-xs text-destructive">
            {submitError}
          </p>
        )}
      </section>
    </>
  );
}
