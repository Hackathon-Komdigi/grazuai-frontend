import { useQuery } from "@tanstack/react-query";
import { Download, ExternalLink, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { getPolicyDocumentPreview, type PolicyDocument } from "@/lib/policy-api";
import { ContentSkeleton } from "./loading";

/** PDF previewer for a regulation document; non-PDF files fall back to download. */
export function PolicyPreviewDialog({
  document,
  onOpenChange,
}: {
  document: PolicyDocument | null;
  onOpenChange: (open: boolean) => void;
}) {
  const preview = useQuery({
    queryKey: ["policy-preview", document?.id, document?.current_version],
    queryFn: () => getPolicyDocumentPreview(document!.id),
    enabled: Boolean(document),
    retry: false,
  });
  const data = preview.data;
  const isPdf = data?.mime_type === "application/pdf";

  return (
    <Dialog open={Boolean(document)} onOpenChange={onOpenChange}>
      <DialogContent className="flex h-[90vh] max-w-5xl flex-col gap-3 p-4 sm:p-6">
        <DialogHeader className="pr-8">
          <DialogTitle className="line-clamp-2">{document?.title}</DialogTitle>
          <DialogDescription className="break-all">
            {data
              ? `${data.filename} · versi ${document?.current_version}`
              : document?.document_number || "Pratinjau dokumen"}
          </DialogDescription>
        </DialogHeader>

        {data?.is_placeholder && (
          <p className="rounded-md border bg-muted px-3 py-2 text-xs text-muted-foreground">
            Mode demo: dokumen ini belum memiliki berkas asli, sehingga ditampilkan PDF contoh.
          </p>
        )}

        <div className="min-h-0 flex-1 overflow-hidden rounded-md border bg-muted">
          {preview.isPending ? (
            <ContentSkeleton label="Memuat pratinjau…" className="p-6" />
          ) : preview.isError ? (
            <p role="alert" className="p-6 text-sm text-destructive">
              {preview.error instanceof Error ? preview.error.message : "Pratinjau tidak tersedia."}
            </p>
          ) : isPdf ? (
            <iframe
              title={`Pratinjau ${document?.title ?? "dokumen"}`}
              src={`${data.url}#toolbar=1&view=FitH`}
              className="h-full w-full"
            />
          ) : (
            <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
              <FileText className="h-10 w-10 text-muted-foreground" aria-hidden />
              <p className="text-sm font-medium">Pratinjau hanya tersedia untuk berkas PDF</p>
              <p className="max-w-sm text-xs text-muted-foreground">
                Berkas {data?.filename} dapat diunduh untuk dibuka di aplikasi lain.
              </p>
            </div>
          )}
        </div>

        {data && (
          <div className="flex flex-wrap justify-end gap-2">
            {isPdf && (
              <Button asChild variant="outline" className="h-11">
                <a href={data.url} target="_blank" rel="noopener noreferrer">
                  <ExternalLink className="h-4 w-4" /> Buka di Tab Baru
                </a>
              </Button>
            )}
            <Button asChild className="h-11">
              <a href={data.url} download={data.filename}>
                <Download className="h-4 w-4" /> Unduh
              </a>
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
