import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { grazuResponse } from "@/lib/grazu-api";
import type { RegisteredUseCaseAttachment } from "@/lib/use-cases-api";

export function UseCaseProposalDocuments({
  useCaseId,
  attachments,
}: {
  useCaseId: string;
  attachments: RegisteredUseCaseAttachment[];
}) {
  const documents = attachments.filter((item) => item.kind === "supporting");
  const [preview, setPreview] = useState<{
    name: string;
    url?: string;
    mimeType?: string;
    text?: string;
  } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState("");

  useEffect(
    () => () => {
      if (preview?.url) URL.revokeObjectURL(preview.url);
    },
    [preview],
  );

  async function openDocument(item: RegisteredUseCaseAttachment, action: "preview" | "download") {
    setBusyId(item.id);
    setError("");
    try {
      if (action === "preview" && item.mimeType.includes("wordprocessingml")) {
        const response = await grazuResponse(
          `/use-cases/${encodeURIComponent(useCaseId)}/attachments/${encodeURIComponent(item.id)}/markdown`,
        );
        const text = response.headers.get("content-type")?.startsWith("text/markdown")
          ? await response.text()
          : "Pratinjau sedang disiapkan. Coba lagi nanti atau gunakan Unduh untuk membuka dokumen.";
        setPreview({ name: item.title || item.fileName, text });
        return;
      }
      const response = await grazuResponse(
        `/use-cases/${encodeURIComponent(useCaseId)}/attachments/${encodeURIComponent(item.id)}/download`,
      );
      const url = URL.createObjectURL(await response.blob());
      if (action === "preview") {
        setPreview({ name: item.title || item.fileName, url, mimeType: item.mimeType });
      } else {
        const link = document.createElement("a");
        link.href = url;
        link.download = item.fileName;
        document.body.append(link);
        link.click();
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
      }
    } catch {
      setError(`Dokumen ${item.fileName} belum dapat dibuka. Coba lagi.`);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className="border-t pt-6">
      <h2 className="mb-4 text-sm font-semibold">Dokumen Proposal</h2>
      {documents.length ? (
        <ul className="divide-y text-xs">
          {documents.map((item) => (
            <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <span className="min-w-0 break-all">{item.title || item.fileName}</span>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={busyId === item.id}
                  onClick={() => void openDocument(item, "preview")}
                >
                  Preview
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={busyId === item.id}
                  onClick={() => void openDocument(item, "download")}
                >
                  Unduh
                </Button>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-xs text-muted-foreground">Belum ada dokumen dilampirkan.</p>
      )}
      {error && (
        <p role="alert" className="mt-3 text-xs text-destructive">
          {error}
        </p>
      )}
      <Dialog
        open={Boolean(preview)}
        onOpenChange={(open) => {
          if (!open) setPreview(null);
        }}
      >
        <DialogContent className="max-h-[90vh] max-w-4xl overflow-auto">
          <DialogHeader>
            <DialogTitle>{preview?.name}</DialogTitle>
          </DialogHeader>
          {preview &&
            (preview.text !== undefined ? (
              <pre className="max-h-[70vh] overflow-auto whitespace-pre-wrap break-words text-sm leading-6">
                {preview.text}
              </pre>
            ) : preview.url &&
              (preview.mimeType === "application/pdf" ||
                preview.mimeType?.startsWith("image/") ||
                preview.mimeType?.startsWith("text/")) ? (
              <iframe
                title={`Preview ${preview.name}`}
                src={preview.url}
                className="h-[70vh] w-full rounded border"
              />
            ) : (
              <p className="text-sm text-muted-foreground">
                Pratinjau tidak didukung untuk format ini. Gunakan tombol Unduh untuk membuka
                dokumen.
              </p>
            ))}
        </DialogContent>
      </Dialog>
    </section>
  );
}
