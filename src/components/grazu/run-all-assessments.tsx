import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { queueRiskRun } from "@/lib/risk-assessment-api";
import { queueEthicsRun } from "@/lib/ethics-assessment-api";
import { requestDefaultRedTeamRun } from "@/lib/red-teaming-api";
import { startDevSecOpsScan } from "@/lib/devsecops-api";
import { useGrazuSession } from "@/lib/grazu-api";
import { useOrganizationSummary } from "@/lib/organization-api";
import type { RegisteredUseCase } from "@/lib/use-cases-api";

type Assessment = "risk" | "ethics" | "redTeam" | "devsecops";
type RunResult = { message: string; success: boolean };
const names: Record<Assessment, string> = {
  risk: "Penilaian Risiko",
  ethics: "Penilaian Etika",
  redTeam: "AI Red Teaming",
  devsecops: "AI DevSecOps",
};
const order: Assessment[] = ["risk", "ethics", "redTeam", "devsecops"];

export function RunAllAssessments({ record }: { record: RegisteredUseCase }) {
  const session = useGrazuSession();
  const organizations = useOrganizationSummary();
  const client = useQueryClient();
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<Assessment[]>([]);
  const [running, setRunning] = useState(false);
  const [finished, setFinished] = useState(false);
  const [results, setResults] = useState<Partial<Record<Assessment, RunResult>>>({});
  const platformAdmin = session.data?.roles?.some((role) => role === "admin" || role === "superadmin") === true;
  const balance = organizations.data?.memberships.find((item) => item.organizationId === record.organizationId)?.aiCredit;
  const repository = record.data?.supportingRepositoryUrl?.trim() ?? "";
  const endpoint = record.llmConfiguration?.endpoint?.["url"];
  const endpointURL = typeof endpoint === "string" ? endpoint.trim() : "";
  const available: Record<Assessment, boolean> = {
    risk: true,
    ethics: true,
    redTeam: endpointURL.length > 0,
    devsecops: repository.length > 0,
  };
  const insufficient = !platformAdmin && balance !== undefined && selected.length > balance;
  const unknownBalance = !platformAdmin && balance === undefined;

  function openDialog() {
    setSelected(order.filter((item) => available[item]));
    setResults({});
    setFinished(false);
    setOpen(true);
    void client.invalidateQueries({ queryKey: ["organization-summary"] });
  }

  async function run() {
    if (running || selected.length === 0 || insufficient || unknownBalance) return;
    setRunning(true);
    setResults({});
    for (const item of selected) {
      try {
        if (item === "risk") await queueRiskRun(record.id);
        if (item === "ethics") await queueEthicsRun(record.id);
        if (item === "redTeam") await requestDefaultRedTeamRun(record.id);
        if (item === "devsecops") await startDevSecOpsScan(record.id);
        setResults((current) => ({ ...current, [item]: { message: "Permintaan asesmen dikirim.", success: true } }));
      } catch (cause) {
        setResults((current) => ({ ...current, [item]: { message: cause instanceof Error ? cause.message : "Asesmen belum dapat dimulai.", success: false } }));
      }
      await client.invalidateQueries({ queryKey: ["organization-summary"] });
    }
    await Promise.all([
      client.invalidateQueries({ queryKey: ["risk-runs"] }),
      client.invalidateQueries({ queryKey: ["ethics-runs"] }),
      client.invalidateQueries({ queryKey: ["red-team-overview"] }),
      client.invalidateQueries({ queryKey: ["devsecops"] }),
    ]);
    setRunning(false);
    setFinished(true);
  }

  return (
    <>
      <Button size="sm" onClick={openDialog}>Jalankan Semua Asesmen</Button>
      <AlertDialog open={open} onOpenChange={(next) => { if (!running) setOpen(next); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Jalankan asesmen use case</AlertDialogTitle>
            <AlertDialogDescription>
              Pilih asesmen yang ingin dijalankan untuk {record.title}.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="space-y-3" role="group" aria-label="Pilihan asesmen">
            {order.map((item) => (
              <label key={item} className="flex items-start gap-3 text-sm">
                <input
                  type="checkbox"
                  className="mt-0.5 size-4 accent-primary"
                  checked={selected.includes(item)}
                  disabled={!available[item] || running || finished}
                  onChange={(event) => setSelected((current) => event.target.checked ? [...current, item] : current.filter((value) => value !== item))}
                />
                <span>
                  <span className="font-medium">{names[item]}</span>
                  {item === "redTeam" && !available[item] && <span className="mt-1 block text-xs text-destructive">Isi Base URL / Endpoint Model di langkah 3 untuk menjalankan AI Red Teaming.</span>}
                  {item === "devsecops" && !available[item] && <span className="mt-1 block text-xs text-destructive">Isi Repositori Pendukung di langkah 3 untuk menjalankan AI DevSecOps.</span>}
                  {results[item] && <span role={results[item].success ? "status" : "alert"} className={`mt-1 block text-xs ${results[item].success ? "text-muted-foreground" : "text-destructive"}`}>{results[item].message}</span>}
                </span>
              </label>
            ))}
          </div>
          <p className="text-sm">
            {platformAdmin
              ? "Admin platform: asesmen yang dipilih tidak mengurangi Kredit AI organisasi."
              : `Asesmen yang dipilih menggunakan ${selected.length} Kredit AI. Sisa kredit organisasi: ${balance ?? "belum tersedia"}.`}
          </p>
          {insufficient && <p role="alert" className="text-sm text-destructive">Kredit AI organisasi tidak cukup untuk seluruh asesmen yang dipilih.</p>}
          {unknownBalance && <p role="alert" className="text-sm text-destructive">Saldo Kredit AI belum dapat diperiksa. Muat ulang organisasi lalu coba lagi.</p>}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={running}>{finished ? "Tutup" : "Batalkan"}</AlertDialogCancel>
            {!finished && <Button onClick={() => void run()} disabled={running || selected.length === 0 || insufficient || unknownBalance}>
              {running ? "Menjalankan…" : "Setuju Jalankan Asesmen"}
            </Button>}
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
