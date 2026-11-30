import { organizationDisplayName } from "@/lib/admin-orgs";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DocumentsPanel } from "@/components/grazu/documents-panel";
import { UseCaseProposalDocuments } from "@/components/grazu/use-case-proposal-documents";
import { RiskAssessmentTab } from "@/components/grazu/risk-assessment-tab";
import { EthicsAssessmentTab } from "@/components/grazu/ethics-assessment-tab";
import { RunAllAssessments } from "@/components/grazu/run-all-assessments";
import {
  RedTeamAssessmentTab,
  DevSecOpsAssessmentTab,
} from "@/components/grazu/use-case-security-tabs";
import { pageHead } from "@/lib/grazu-navigation";
import { useRepos } from "@/lib/devsecops";
import { useRedTeam } from "@/lib/red-teaming";
import { useQuery } from "@tanstack/react-query";
import { getRegisteredUseCase, toUseCase, type RegisteredUseCase } from "@/lib/use-cases-api";
import { useGrazuSession } from "@/lib/grazu-api";
import { getDatasetRegistration } from "@/lib/datasets";
import { modelViewFor, toLLMConfiguration, useRegisteredModels } from "@/lib/registered-models";
import { SummaryList, modelSummaryRows } from "@/components/grazu/model-config";
import { LLM_MODEL_TYPE, emptyLLMConfiguration } from "@/lib/llm-config";
import { displayUseCaseSelections } from "@/lib/use-case-selections";
import {
  RegistrationReviewActions,
  RegistrationHistory,
} from "@/components/grazu/registration-review";
import {
  formatRegistrationDate,
  registrationStatusLabels,
  riskClass,
  statusClass,
  type UseCase,
} from "@/lib/use-cases";

export const Route = createFileRoute("/app/use-cases/$id/")({
  head: ({ params }) =>
    pageHead(`Detail ${params.id}`, "Detail use case kecerdasan artifisial terdaftar."),
  component: Detail,
});

function Fields({ items }: { items: [string, string][] }) {
  return (
    <dl className="grid gap-x-8 gap-y-5 text-xs md:grid-cols-2">
      {items.map(([k, v]) => (
        <div key={k}>
          <dt className="text-muted-foreground">{k}</dt>
          <dd className="mt-1.5 break-all leading-5">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

function Detail() {
  const { id } = Route.useParams();
  const session = useGrazuSession();
  const query = useQuery({
    queryKey: ["registered-use-case", session.data?.user.id, id],
    queryFn: ({ signal }) => getRegisteredUseCase(id, signal),
    enabled: session.isSuccess,
    retry: false,
  });
  if (query.isPending)
    return (
      <p role="status" className="py-12 text-sm text-muted-foreground">
        Memuat use case…
      </p>
    );
  if (
    query.isError &&
    query.error &&
    !("status" in query.error && [403, 404].includes(Number(query.error.status)))
  )
    return (
      <p role="alert" className="py-12 text-sm text-destructive">
        Use case belum dapat dimuat.{" "}
        <button className="underline" onClick={() => void query.refetch()}>
          Coba lagi
        </button>
      </p>
    );
  if (query.isError && query.error && "status" in query.error && Number(query.error.status) === 403)
    return (
      <div className="py-20 text-center">
        <h1 className="text-lg font-semibold">Anda tidak memiliki akses ke use case ini</h1>
        <Button asChild variant="outline" className="mt-5">
          <Link to="/app/use-cases">Kembali ke registri</Link>
        </Button>
      </div>
    );
  const uc = query.data ? toUseCase(query.data) : null;
  if (!uc) {
    return (
      <div className="py-20 text-center">
        <h1 className="text-lg font-semibold">Use case tidak ditemukan</h1>
        <Button asChild variant="outline" className="mt-5">
          <Link to="/app/use-cases">Kembali ke registri</Link>
        </Button>
      </div>
    );
  }
  return <DetailView uc={uc} record={query.data!} />;
}

function DetailView({ uc, record }: { uc: UseCase; record: RegisteredUseCase }) {
  const session = useGrazuSession();
  const dataset =
    uc.fineTuning === "Ya" && record.dataset
      ? {
          fineTuning: "Ya" as const,
          dataset: {
            method: record.dataset.method,
            huggingFaceUrl: record.dataset.huggingFaceUrl ?? "",
            files: record.dataset.attachmentIds
              .map((id) => record.attachments?.find((item) => item.id === id))
              .filter((item) => item !== undefined)
              .map((item) => ({ name: item.fileName })),
          },
        }
      : getDatasetRegistration(uc.id);
  const repos = useRepos().filter((r) => r.productId === uc.id);
  const endpoints = useRedTeam().endpoints.filter((e) => e.productId === uc.id);
  const modelView = modelViewFor(useRegisteredModels(), uc.id);
  const serverModel = record.llmConfiguration
    ? {
        ...emptyLLMConfiguration(),
        accessMethod: record.llmConfiguration.accessMethod,
        endpoint: {
          ...emptyLLMConfiguration().endpoint,
          ...(record.llmConfiguration.endpoint ?? {}),
        },
        huggingFace: {
          ...emptyLLMConfiguration().huggingFace,
          ...(record.llmConfiguration.huggingFace ?? {}),
        },
        technicalNotes: record.llmConfiguration.technicalNotes,
        authorization: {
          ...emptyLLMConfiguration().authorization,
          ...record.llmConfiguration.authorization,
        },
      }
    : null;
  const archived = uc.revisions.at(-1);
  const previousReview = uc.lastReview ?? archived?.review;
  const previousNote = previousReview?.note ?? uc.reviewNote ?? archived?.reviewNote;
  return (
    <>
      <Link to="/app/use-cases" className="text-xs text-muted-foreground hover:text-primary">
        ← Registrasi Use Case AI
      </Link>
      <header className="mb-6 mt-3 border-b pb-6">
        <p className="text-[11px] text-muted-foreground">{uc.id}</p>
        <h1 className="mt-1.5 text-2xl font-semibold">{uc.name}</h1>
        <p className="mt-1.5 text-sm text-muted-foreground">{organizationDisplayName(uc)}</p>
        <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs">
          <span>
            <span className="text-muted-foreground">Sektor: </span>
            {uc.sector}
          </span>
          <span className={`status ${statusClass(uc.status)}`}>
            {registrationStatusLabels[uc.registrationStatus]}
          </span>
          <span className={`status ${riskClass(uc.risk)}`}>Deklarasi risiko {uc.risk}</span>
          <span>
            <span className="text-muted-foreground">Didaftarkan: </span>
            {formatRegistrationDate(uc.date)}
          </span>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-4 text-xs">
          <p className="text-muted-foreground">
            Terakhir diperbarui: {formatRegistrationDate(uc.updatedAt)}
          </p>
          <p className="text-muted-foreground">Revisi {uc.revision}</p>
          {uc.canEdit && (
            <Button asChild variant="outline" size="sm">
              <Link to="/app/use-cases/$id/edit" params={{ id: uc.id }}>
                Edit Use Case
              </Link>
            </Button>
          )}
          {record.registrationStatus === "registered" && (record.canEdit || session.data?.roles?.some((role) => role === "admin" || role === "superadmin")) && (
            <RunAllAssessments record={record} />
          )}
        </div>
        {uc.registrationStatus === "under_review" && (
          <p className="mt-3 text-xs text-muted-foreground">
            Data tidak dapat diubah selama proses review berlangsung.
          </p>
        )}
        {uc.awaitingReview && (
          <p className="mt-3 text-xs text-primary">
            Menunggu {uc.revision > 0 ? "siklus review baru" : "review registrasi"}.
          </p>
        )}
        {(previousReview || previousNote || uc.registrationStatus === "approved") && (
          <section className="mt-4 border-l-2 border-primary pl-3 text-xs">
            <h2 className="font-semibold">
              {uc.awaitingReview || uc.registrationStatus === "under_review"
                ? "Review sebelumnya"
                : "Informasi Review"}
            </h2>
            {previousReview && (
              <p className="mt-2 text-muted-foreground">
                {registrationStatusLabels[previousReview.status]} · {previousReview.actor} ·{" "}
                {formatRegistrationDate(previousReview.createdAt)} · Revisi{" "}
                {previousReview.revision}
              </p>
            )}
            {previousNote && <p className="mt-2 break-words leading-5">{previousNote}</p>}
            <RegistrationReviewActions uc={uc} inline />
          </section>
        )}
        {uc.registrationStatus !== "approved" && <RegistrationReviewActions uc={uc} />}
      </header>
      <Tabs defaultValue="proposal">
        <div className="overflow-x-auto">
          <TabsList className="w-max">
            <TabsTrigger value="proposal">Proposal</TabsTrigger>
            <TabsTrigger value="risk">Penilaian Risiko</TabsTrigger>
            <TabsTrigger value="ethics">Penilaian Etika</TabsTrigger>
            <TabsTrigger value="red-team">AI Red Teaming</TabsTrigger>
            <TabsTrigger value="devsecops">AI DevSecOps</TabsTrigger>
            <TabsTrigger value="activity">Aktivitas</TabsTrigger>
          </TabsList>
        </div>
        <TabsContent value="proposal" className="mt-5 space-y-6 rounded-md border bg-card p-6">
          <section>
            <h2 className="mb-4 text-sm font-semibold">Informasi Produk</h2>
            <Fields
              items={[
                ["Nama produk AI", uc.name],
                ["Nama organisasi", organizationDisplayName(uc)],
                ["Deskripsi singkat", uc.description || "—"],
                ["Jenis sistem AI", uc.systemType || "—"],
                ["Status pengembangan", uc.devStatus || "—"],
              ]}
            />
          </section>
          <section className="border-t pt-6">
            <h2 className="mb-4 text-sm font-semibold">Pemanfaatan</h2>
            <Fields
              items={[
                ["Sektor pemanfaatan", uc.sector || "—"],
                ["Bidang prioritas AI", uc.priorityArea || "—"],
                ["Provinsi", uc.province || "—"],
                ["Kabupaten/Kota", uc.city || "—"],
                ["Tujuan dan manfaat", uc.purpose],
                [
                  "Target pengguna",
                  displayUseCaseSelections(uc.targetUserCategories, uc.targetUsers),
                ],
              ]}
            />
          </section>
          <section className="border-t pt-6">
            <h2 className="mb-4 text-sm font-semibold">Teknologi & Data</h2>
            <Fields
              items={[
                ["Penyedia model", uc.modelProvider],
                ["Sumber data", uc.dataSource || "—"],
                ["Fine-tuning", dataset?.fineTuning ?? "Tidak"],
                [
                  "Dataset fine-tuning",
                  uc.fineTuning !== "Ya"
                    ? "Tidak diperlukan"
                    : dataset?.dataset.method === "huggingface"
                      ? (dataset.dataset.huggingFaceUrl ?? "—")
                      : dataset?.dataset.files?.map((file) => file.name).join(", ") || "—",
                ],
                ["Jenis data", displayUseCaseSelections(uc.processedDataCategories, uc.dataTypes)],
                ["Jenis model", uc.modelType],
                ["Memproses data pribadi", uc.personalData],
                ["Menggunakan data sensitif", uc.sensitiveData],
              ]}
            />
          </section>
          <section className="border-t pt-6">
            <h2 className="mb-4 text-sm font-semibold">Deklarasi Risiko & Tata Kelola</h2>
            <Fields
              items={[
                ["Deklarasi awal risiko", uc.risk],
                ["Potensi dampak", uc.impact],
                ["Pengawasan manusia", uc.humanOversight],
                ["Mitigasi risiko", uc.mitigation],
                ["Kebijakan keamanan dan privasi", uc.securityPolicy],
              ]}
            />
          </section>
          <p className="text-[11px] text-muted-foreground">
            Deklarasi diisi oleh pengaju dan belum merupakan hasil penilaian resmi.
          </p>
          <section className="border-t pt-6">
            <h2 className="mb-4 text-sm font-semibold">Endpoint AI</h2>
            {serverModel || modelView ? (
              <SummaryList
                rows={modelSummaryRows(
                  serverModel ?? toLLMConfiguration(modelView),
                  serverModel
                    ? Boolean(record.hasLLMCredential)
                    : Boolean(modelView?.endpoint?.credential.configured),
                )}
              />
            ) : (
              <p className="text-xs text-muted-foreground">
                {uc.modelType === LLM_MODEL_TYPE
                  ? "Konfigurasi model belum diisi."
                  : "Konfigurasi endpoint tidak digunakan untuk jenis model ini."}
              </p>
            )}
            {endpoints.length > 0 && (
              <div className="mt-5">
                <Fields
                  items={endpoints.map((endpoint) => [
                    endpoint.name,
                    `${endpoint.method} ${endpoint.url}`,
                  ])}
                />
              </div>
            )}
          </section>
          <section className="border-t pt-6">
            <h2 className="mb-4 text-sm font-semibold">Repositori CI/CD</h2>
            <Fields
              items={[
                ["Repositori Pendukung", uc.supportingRepositoryUrl || "—"],
                ...repos.map((repo): [string, string] => [
                  repo.name,
                  `${repo.url} · Branch ${repo.branch}`,
                ]),
              ]}
            />
          </section>
          {record.attachments ? (
            <UseCaseProposalDocuments useCaseId={uc.id} attachments={record.attachments} />
          ) : (
            <section className="border-t pt-6">
              <DocumentsPanel product={uc} />
            </section>
          )}
        </TabsContent>
        <TabsContent value="risk" className="mt-5">
          <RiskAssessmentTab record={record} />
        </TabsContent>
        <TabsContent value="ethics" className="mt-5">
          <EthicsAssessmentTab record={record} />
        </TabsContent>
        <TabsContent value="red-team" className="mt-5">
          <RedTeamAssessmentTab useCaseId={uc.id} canStart={["registered", "approved"].includes(record.registrationStatus) && (record.canEdit || session.data?.roles?.some((role) => role === "admin" || role === "superadmin") === true)} />
        </TabsContent>
        <TabsContent value="devsecops" className="mt-5">
          <DevSecOpsAssessmentTab
            useCaseId={uc.id}
            canStart={["registered", "approved"].includes(record.registrationStatus) && (record.canEdit || session.data?.roles?.some((role) => role === "admin" || role === "superadmin") === true)}
            repositoryUrl={uc.supportingRepositoryUrl}
            registrationStatus={uc.registrationStatus}
          />
        </TabsContent>
        <TabsContent value="activity" className="mt-5 rounded-md border bg-card p-6">
          <RegistrationHistory id={uc.id} history={uc.history} />
        </TabsContent>
      </Tabs>
    </>
  );
}
