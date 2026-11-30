import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useGrazuSession } from "@/lib/grazu-api";
import { getUseCaseAssessmentActivity, reviewRegisteredUseCase } from "@/lib/use-cases-api";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { CertificateIssueDialog } from "@/components/grazu/certificate-issue-dialog";
import { useDemoRole, demoRoles } from "@/lib/demo-roles";
import { useOrganization } from "@/lib/organization";
import {
  canReviewUseCase,
  reviewUseCase,
  registrationStatusLabels,
  formatRegistrationDate,
  useRegistrationHistory,
  useUseCases,
  type ReviewAction,
  type UseCase,
} from "@/lib/use-cases";

export function RegistrationReviewActions({
  uc,
  inline = false,
}: {
  uc: UseCase;
  inline?: boolean;
}) {
  if (uc.organizationId && /^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(uc.id))
    return <ConnectedRegistrationReviewActions uc={uc} inline={inline} />;
  return <LocalRegistrationReviewActions uc={uc} inline={inline} />;
}
function ConnectedRegistrationReviewActions({ uc, inline }: { uc: UseCase; inline: boolean }) {
  const session = useGrazuSession();
  const client = useQueryClient();
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  if (
    !session.data?.permissions.includes("usecases.review") ||
    !session.data.roles?.some((r) => r === "admin" || r === "superadmin")
  )
    return null;
  const act = async (action: ReviewAction) => {
    setBusy(true);
    setError("");
    try {
      await reviewRegisteredUseCase(uc.id, action, note);
      await client.invalidateQueries({
        queryKey: ["registered-use-case", session.data?.user.id, uc.id],
      });
      await client.invalidateQueries({ queryKey: ["registered-use-cases"] });
      setNote("");
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "Review gagal diperbarui.");
    } finally {
      setBusy(false);
    }
  };
  if (inline)
    return uc.registrationStatus === "approved" ? (
      <>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button size="sm" disabled={busy} onClick={() => void act("reopen")}>
            Ubah Persetujuan
          </Button>
          <CertificateIssueDialog useCaseId={uc.id} />
        </div>
        {error && (
          <p role="alert" className="mt-3 text-xs text-destructive">
            {error}
          </p>
        )}
      </>
    ) : null;
  return (
    <section className="mt-5 border-t pt-5">
      <h2 className="text-sm font-semibold">Review Registrasi</h2>
      <p className="mt-2 text-xs text-muted-foreground">
        Keputusan registrasi bukan hasil penilaian risiko atau sertifikasi regulator.
      </p>
      {uc.registrationStatus === "registered" && (
        <Button size="sm" className="mt-3" disabled={busy} onClick={() => void act("start")}>
          Mulai Review
        </Button>
      )}
      {uc.registrationStatus === "under_review" && (
        <div className="mt-3 max-w-xl space-y-3">
          <label htmlFor="registration-review-note" className="block text-xs font-medium">
            Catatan review
          </label>
          <Textarea
            id="registration-review-note"
            value={note}
            onChange={(event) => setNote(event.target.value)}
            rows={3}
          />
          <div className="flex flex-wrap gap-2">
            <Button size="sm" disabled={busy} onClick={() => void act("approve")}>
              Setujui
            </Button>
            <Button
              size="sm"
              variant="destructive"
              disabled={busy}
              onClick={() => void act("reject")}
            >
              Tolak
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={busy || !note.trim()}
              onClick={() => void act("revise")}
            >
              Minta Perbaikan
            </Button>
          </div>
        </div>
      )}
      {error && (
        <p role="alert" className="mt-3 text-xs text-destructive">
          {error}
        </p>
      )}
    </section>
  );
}
function LocalRegistrationReviewActions({ uc, inline }: { uc: UseCase; inline: boolean }) {
  const { role } = useDemoRole();
  const { org } = useOrganization();
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  if (!canReviewUseCase(role)) return null;
  const act = (action: ReviewAction) => {
    try {
      reviewUseCase(
        uc.id,
        action,
        { actorId: role, name: demoRoles[role].label, role, orgKey: org.key },
        note,
      );
      setNote("");
      setError("");
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "Review gagal diperbarui.");
    }
  };
  if (inline)
    return uc.registrationStatus === "approved" ? (
      <>
        <Button size="sm" className="mt-3" onClick={() => act("reopen")}>
          Ubah Persetujuan
        </Button>
        {error && (
          <p role="alert" className="mt-3 text-xs text-destructive">
            {error}
          </p>
        )}
      </>
    ) : null;
  return (
    <section className="mt-5 border-t pt-5">
      <h2 className="text-sm font-semibold">Review Registrasi</h2>
      <p className="mt-2 text-xs text-muted-foreground">
        Keputusan registrasi bukan hasil penilaian risiko atau sertifikasi regulator.
      </p>
      {uc.registrationStatus === "registered" && (
        <Button size="sm" className="mt-3" onClick={() => act("start")}>
          Mulai Review
        </Button>
      )}
      {uc.registrationStatus === "under_review" && (
        <div className="mt-3 max-w-xl space-y-3">
          <label htmlFor="registration-review-note" className="block text-xs font-medium">
            Catatan review{" "}
            <span className="text-muted-foreground">(wajib untuk meminta perbaikan)</span>
          </label>
          <Textarea
            id="registration-review-note"
            value={note}
            onChange={(event) => setNote(event.target.value)}
            rows={3}
            placeholder="Silakan lengkapi informasi teknologi dan dataset fine-tuning."
          />
          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={() => act("approve")}>
              Setujui
            </Button>
            <Button size="sm" variant="destructive" onClick={() => act("reject")}>
              Tolak
            </Button>
            <Button size="sm" variant="outline" onClick={() => act("revise")}>
              Minta Perbaikan
            </Button>
          </div>
        </div>
      )}
      {error && (
        <p role="alert" className="mt-3 text-xs text-destructive">
          {error}
        </p>
      )}
    </section>
  );
}
export function RegistrationHistory({ id, history }: { id: string; history?: UseCase["history"] }) {
  const session = useGrazuSession();
  const assessmentActivity = useQuery({
    queryKey: ["use-case-assessment-activity", session.data?.user.id, id],
    queryFn: ({ signal }) => getUseCaseAssessmentActivity(id, signal),
    enabled: session.isSuccess && /^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(id),
    retry: false,
    refetchInterval: 10000,
  });
  const localEvents = useRegistrationHistory(id);
  const events =
    history?.map((event, index) => ({
      ...event,
      id: event.id ?? String(index),
      useCaseId: id,
      actorId: "",
    })) ?? localEvents;
  const revisions = useUseCases().find((uc) => uc.id === id)?.revisions ?? [];
  const assessmentNames: Record<string, string> = {
    risk: "Penilaian Risiko",
    ethics: "Penilaian Etika",
    red_teaming: "AI Red Teaming",
    devsecops: "AI DevSecOps",
  };
  return (
    <section>
      <div className="mb-6">
        <h2 className="mb-4 text-sm font-semibold">Riwayat Eksekusi Asesmen</h2>
        {assessmentActivity.isError ? (
          <p role="alert" className="text-xs text-destructive">Riwayat asesmen belum dapat dimuat.</p>
        ) : assessmentActivity.data?.items.length ? (
          <ol className="divide-y">
            {assessmentActivity.data.items.map((event) => (
              <li key={event.id} className="py-3 first:pt-0">
                <p className="text-xs font-medium">
                  {assessmentNames[event.module] ?? event.module} {event.action === "retried" ? "dijalankan ulang" : "dijalankan"}
                </p>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  {formatRegistrationDate(event.createdAt)} · {event.actor}
                </p>
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-xs text-muted-foreground">
            {assessmentActivity.isPending ? "Memuat riwayat asesmen…" : "Belum ada asesmen yang dijalankan."}
          </p>
        )}
      </div>
      <h2 className="mb-4 text-sm font-semibold">Riwayat Status Registrasi</h2>
      {events.length === 0 ? (
        <p className="text-xs text-muted-foreground">Belum ada perubahan status yang dicatat.</p>
      ) : (
        <ol className="divide-y">
          {events.map((event) => (
            <li key={event.id} className="py-4 first:pt-0">
              <p className="text-xs font-medium">
                {event.previousStatus === event.newStatus
                  ? "Informasi diperbarui"
                  : registrationStatusLabels[event.newStatus]}
              </p>
              <p className="mt-1 text-[11px] text-muted-foreground">
                {formatRegistrationDate(event.createdAt)} · {event.actor}
              </p>
              {event.previousStatus && (
                <p className="mt-1 text-[11px] text-muted-foreground">
                  {registrationStatusLabels[event.previousStatus]} →{" "}
                  {registrationStatusLabels[event.newStatus]}
                </p>
              )}
              {event.note && <p className="mt-2 text-xs leading-5">{event.note}</p>}
            </li>
          ))}
        </ol>
      )}
      {revisions.length > 0 && (
        <div className="mt-6 border-t pt-5">
          <h3 className="mb-3 text-sm font-semibold">Keputusan Sebelum Revisi</h3>
          <ol className="divide-y">
            {[...revisions].reverse().map((revision) => (
              <li key={revision.revision} className="py-3 text-xs">
                <p className="font-medium">
                  Revisi {revision.revision} · {registrationStatusLabels[revision.previousStatus]}
                </p>
                {revision.review && (
                  <p className="mt-1 text-muted-foreground">
                    {revision.review.actor} · {formatRegistrationDate(revision.review.createdAt)}
                  </p>
                )}
                {(revision.review?.note || revision.reviewNote) && (
                  <p className="mt-2 leading-5">{revision.review?.note ?? revision.reviewNote}</p>
                )}
                <p className="mt-2 text-muted-foreground">
                  Digantikan revisi {revision.revision + 1} pada{" "}
                  {formatRegistrationDate(revision.savedAt)}
                </p>
              </li>
            ))}
          </ol>
        </div>
      )}
    </section>
  );
}
