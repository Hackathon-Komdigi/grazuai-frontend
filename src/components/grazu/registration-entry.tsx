import { useRef, useState } from "react";
import { ArrowLeft, ArrowRight, ClipboardPen, FileScan, FileText, Trash2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatSize } from "@/lib/documents";
import { validateProposalFile, type RegistrationMethod } from "@/lib/registration";
import type { ProposalAnalysisStage, ProposalAnalysisStatus, RecoverableAnalysis } from "@/lib/proposal-analysis-api";
import { proposalProcessingSteps } from "@/lib/proposal-extraction";

type Props = {
  screen: "selection" | "proposal";
  proposalFile: File | null;
  onMethod: (method: RegistrationMethod) => void;
  onFile: (file: File | null) => void;
  onContinue: () => void;
  organizations?: { id: string; name: string }[];
  selectedOrganizationId?: string | null;
  onOrganizationSelect?: (id: string) => void;
  onBack: () => void;
  onCancel: () => void;
  processingStatus?: ProposalAnalysisStatus | "uploading" | null;
  currentStage?: ProposalAnalysisStage | "" | null;
  completedStages?: ProposalAnalysisStage[];
  overallProgress?: number;
  currentStageProgress?: number;
  currentTask?: string;
  analysisError?: string | null;
  recovery?: RecoverableAnalysis | null;
  onRestore?: () => void;
  candidateNames?: string[];
  onCandidateSelect?: (index: number) => void;
};
const statusLabels: Record<ProposalAnalysisStatus | "uploading", string> = {
  uploading: "Menunggu pemrosesan",
  queued: "Menunggu pemrosesan",
  processing: "Sedang diproses",
  completed: "Selesai",
  failed: "Gagal",
  cancelled: "Dibatalkan",
  expired: "Kedaluwarsa",
};

export function RegistrationEntry({
  screen, proposalFile, onMethod, onFile, onContinue, onBack, onCancel,
  organizations = [], selectedOrganizationId = null, onOrganizationSelect,
  processingStatus = null, currentStage = null, completedStages = [], analysisError,
  overallProgress, currentStageProgress, currentTask,
  recovery, onRestore, candidateNames = [], onCandidateSelect,
}: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const processing = processingStatus === "uploading" || processingStatus === "queued" || processingStatus === "processing";
  const pick = (files: File[]) => {
    if (processing) return;
    if (files.length !== 1) { setError("Pilih satu dokumen proposal."); return; }
    const file = files[0];
    if (!file) return;
    const problem = validateProposalFile(file);
    setError(problem);
    if (!problem) onFile(file);
  };
  const recoveryPanel = recovery && (
    <div className="mt-5 flex flex-wrap items-center gap-3 rounded-md border bg-card p-4 text-sm">
      <FileText className="size-5 shrink-0 text-primary" />
      <div className="min-w-0 flex-1">
        <p className="break-all font-medium">{recovery.fileName}</p>
        <p className="mt-1 text-xs text-muted-foreground">
          {recovery.fileName.split(".").pop()?.toUpperCase() ?? "Dokumen"} · {formatSize(recovery.fileSize)} · {statusLabels[recovery.status]}
        </p>
      </div>
      <Button variant="outline" onClick={onRestore}>Lanjutkan Analisis</Button>
    </div>
  );
  return (
    <div className="mx-auto max-w-4xl">
      <h1 className="text-2xl font-semibold">Daftarkan Use Case AI</h1>
      <p className="mt-3 max-w-2xl text-sm text-muted-foreground">
        {screen === "selection"
          ? "Pilih metode pendaftaran use case AI yang paling sesuai dengan kebutuhan organisasi Anda."
          : "Unggah dokumen proposal AI organisasi Anda."}
      </p>
      {screen === "selection" ? (
        <>
          <div className="mt-8 grid items-stretch gap-5 md:grid-cols-2">
            {[
              { method: "manual" as const, title: "Isi Form Manual", description: "Lengkapi informasi produk AI secara bertahap melalui formulir registrasi.", cta: "Mulai Isi Manual", icon: ClipboardPen },
              { method: "proposal" as const, title: "Upload Proposal AI", description: "Unggah proposal untuk menyiapkan isian awal yang dapat Anda periksa sebelum mengajukan.", cta: "Upload Proposal", icon: FileScan },
            ].map((item) => (
              <section key={item.method} className="flex flex-col rounded-md border bg-card p-6 transition-colors hover:border-primary">
                <item.icon className="mb-6 size-8 text-primary" strokeWidth={1.5} />
                <h2 className="text-lg font-semibold">{item.title}</h2>
                <p className="mb-8 mt-3 flex-1 text-sm leading-relaxed text-muted-foreground">{item.description}</p>
                <Button className="w-full justify-between" variant={item.method === "manual" ? "default" : "outline"} onClick={() => onMethod(item.method)}>
                  {item.cta}<ArrowRight className="size-4" />
                </Button>
              </section>
            ))}
          </div>
          {recoveryPanel}
        </>
      ) : (
        <section className="mt-7 space-y-5" aria-labelledby="proposal-heading">
          <h2 id="proposal-heading" className="text-lg font-semibold">Upload Proposal AI</h2>
          <div className="space-y-1.5">
            <label htmlFor="proposal-credit-organization" className="text-sm font-medium">Organisasi yang menggunakan Kredit AI</label>
            <select id="proposal-credit-organization" className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={selectedOrganizationId ?? ""} disabled={processing} onChange={(event) => onOrganizationSelect?.(event.target.value)}>
              <option value="">Pilih organisasi</option>
              {organizations.map((organization) => <option key={organization.id} value={organization.id}>{organization.name}</option>)}
            </select>
            <p className="text-xs text-muted-foreground">Analisis proposal ini memakai 1 Kredit AI organisasi yang dipilih.</p>
          </div>
          <input ref={input} className="hidden" type="file" accept=".pdf,.docx,.txt" aria-label="Pilih dokumen proposal" onChange={(event) => { pick(Array.from(event.target.files ?? [])); event.target.value = ""; }} />
          <div className="flex min-h-52 flex-col items-center justify-center gap-4 rounded-md border border-dashed bg-card p-6 text-center" onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); pick(Array.from(event.dataTransfer.files)); }}>
            <Upload className="size-8 text-primary" strokeWidth={1.5} />
            <p className="text-sm font-medium">Letakkan dokumen proposal di sini</p>
            <Button disabled={processing} variant="outline" onClick={() => input.current?.click()}>
              <Upload className="size-4" />{proposalFile ? "Ganti Dokumen" : "Pilih Dokumen"}
            </Button>
            <p className="text-xs text-muted-foreground">PDF, DOCX, atau TXT · Maksimal 20 MB · Satu dokumen</p>
          </div>
          {proposalFile && (
            <div className="flex items-center gap-3 border-b py-3">
              <FileText className="size-5 shrink-0 text-primary" />
              <div className="min-w-0 flex-1">
                <p className="break-all text-sm font-medium">{proposalFile.name}</p>
                <p className="mt-1 text-xs text-muted-foreground">{formatSize(proposalFile.size)} · Format dan ukuran valid</p>
              </div>
              <Button disabled={processing} variant="ghost" size="icon" title="Hapus dokumen proposal" aria-label="Hapus dokumen proposal" onClick={() => { onFile(null); setError(null); }}><Trash2 className="size-4" /></Button>
            </div>
          )}
          {!proposalFile && recoveryPanel}
          {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
          {analysisError && <p role="alert" className="text-xs text-destructive">{analysisError}</p>}
          <p className="text-xs leading-relaxed text-muted-foreground">Hasil analisis adalah isian awal sementara. Periksa dan lengkapi semuanya sebelum mengajukan.</p>
          {processingStatus && (
            <div role="status" aria-live="polite" className="border-l-2 border-primary pl-4">
              <p className="text-sm font-medium">Memproses dan menganalisa dokumen · {statusLabels[processingStatus]}</p>
              <div className="mt-2 flex items-center justify-between text-xs text-muted-foreground">
                <span>Progres alur kerja</span>
                <span>{overallProgress ?? (processingStatus === "completed" ? 100 : completedStages.length * 20)}%</span>
              </div>
              <div role="progressbar" aria-label="Progres analisis proposal" aria-valuemin={0} aria-valuemax={100} aria-valuenow={overallProgress ?? (processingStatus === "completed" ? 100 : completedStages.length * 20)} className="mt-1 h-2 overflow-hidden rounded-full bg-muted">
                <div className="h-full bg-primary transition-[width]" style={{ width: `${overallProgress ?? (processingStatus === "completed" ? 100 : completedStages.length * 20)}%` }} />
              </div>
              <ol className="mt-2 space-y-1 text-xs">
                {proposalProcessingSteps.map((stage, index) => {
                  const done = completedStages.includes(stage.code);
                  const active = !done && currentStage === stage.code && processing;
                  return <li key={stage.code} className={active ? "font-medium text-primary" : "text-muted-foreground"}>
                    {index + 1}. {stage.label} · {done ? 100 : active ? (currentStageProgress ?? 0) : 0}%{done ? " ✓" : active ? " · Sedang diproses" : ""}
                    {active && currentTask && <span className="mt-0.5 block pl-3 text-muted-foreground">{currentTask}</span>}
                  </li>;
                })}
              </ol>
            </div>
          )}
          {candidateNames.length > 1 && (
            <section className="space-y-2 rounded-md border bg-card p-4" aria-label="Pilih produk AI dari proposal">
              <h3 className="text-sm font-semibold">Pilih produk AI yang akan didaftarkan</h3>
              <p className="text-xs text-muted-foreground">Proposal memuat beberapa kandidat. Setiap produk perlu ditinjau secara terpisah.</p>
              {candidateNames.map((name, index) => <Button key={`${name}-${index}`} variant="outline" className="w-full justify-start" onClick={() => onCandidateSelect?.(index)}>{name || `Kandidat ${index + 1}`}</Button>)}
            </section>
          )}
          <div className="flex flex-wrap justify-between gap-3 border-t pt-5">
            <Button disabled={processing} variant="outline" onClick={onBack}><ArrowLeft className="size-4" />Kembali ke Pilihan Metode</Button>
            <Button disabled={!proposalFile || !selectedOrganizationId || processing} onClick={() => { const problem = validateProposalFile(proposalFile); setError(problem); if (!problem) onContinue(); }}>
              {processing ? "Memproses dan menganalisa dokumen" : processingStatus === "failed" || processingStatus === "expired" || (processingStatus === "completed" && !!analysisError && candidateNames.length === 0) ? "Analisis Ulang" : "Analisis Proposal dan Daftarkan Usecase"}
              <ArrowRight className="size-4" />
            </Button>
          </div>
        </section>
      )}
      <div className="mt-6">
        <Button variant="ghost" className="text-muted-foreground" onClick={onCancel}>Batalkan Pendaftaran</Button>
      </div>
    </div>
  );
}
