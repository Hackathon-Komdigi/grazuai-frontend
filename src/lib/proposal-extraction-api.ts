import { grazuRequest } from "./grazu-api";
import { validateProposalFile } from "./registration";

export type ProposalExtractionJob = {
  id: string;
  status: "queued" | "processing" | "completed" | "failed";
  fileName: string;
  fileSize: number;
  markdown?: string;
  errorCode?: string;
  message?: string;
};

export async function uploadProposalForExtraction(file: File, signal?: AbortSignal) {
  const problem = validateProposalFile(file);
  if (problem) throw new Error(problem);
  const body = new FormData();
  body.set("file", file);
  return grazuRequest<ProposalExtractionJob>("/proposal-extractions", {
    method: "POST",
    body,
    ...(signal ? { signal } : {}),
  });
}

export function getProposalExtraction(id: string, signal?: AbortSignal) {
  return grazuRequest<ProposalExtractionJob>(`/proposal-extractions/${encodeURIComponent(id)}`, signal ? { signal } : {});
}

export async function waitForProposalMarkdown(id: string, onStatus: (status: ProposalExtractionJob["status"]) => void, signal?: AbortSignal) {
  const deadline = Date.now() + 15 * 60_000;
  while (Date.now() < deadline) {
    const result = await getProposalExtraction(id, signal);
    onStatus(result.status);
    if (result.status === "completed") {
      if (!result.markdown?.trim()) throw new Error("Markdown hasil ekstraksi kosong. Unggah ulang proposal.");
      return result.markdown;
    }
    if (result.status === "failed") throw new Error(result.message || "Ekstraksi proposal gagal. Periksa berkas dan coba lagi.");
    await new Promise<void>((resolve, reject) => {
      const onAbort = () => {
        clearTimeout(timer);
        reject(new DOMException("Ekstraksi dibatalkan", "AbortError"));
      };
      const timer = setTimeout(() => {
        signal?.removeEventListener("abort", onAbort);
        resolve();
      }, 3000);
      if (signal?.aborted) onAbort();
      else signal?.addEventListener("abort", onAbort, { once: true });
    });
  }
  throw new Error("Ekstraksi masih berjalan. Coba periksa kembali beberapa saat lagi.");
}
