import { useEffect, useRef, useState, type ReactNode } from "react";
import { Download, Eye, MoreHorizontal } from "lucide-react";
import { ContentSkeleton } from "./loading";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { grazuResponse } from "@/lib/grazu-api";
import type { PolicyFileVersion } from "@/lib/policy-metadata-api";

type FileIdentity = Pick<
  PolicyFileVersion,
  "versionId" | "versionNumber" | "originalFilename" | "mimeType"
>;
export function PolicyFileActions({
  menu = false,
  children,
  documentId,
  file,
  admin,
  title,
  unavailableMessage,
}: {
  menu?: boolean;
  children?: ReactNode;
  documentId: string;
  file: FileIdentity | null;
  admin: boolean;
  title: string;
  unavailableMessage?: string;
}) {
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const request = useRef<AbortController | null>(null);
  useEffect(
    () => () => {
      request.current?.abort();
    },
    [],
  );
  useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url);
    },
    [url],
  );
  useEffect(() => {
    request.current?.abort();
    setOpen(false);
    setUrl(null);
    setBusy(false);
    setError("");
  }, [documentId, file?.versionId, admin]);
  const pdf = file?.mimeType === "application/pdf";
  async function load(preview: boolean) {
    if (!file || busy) return;
    if (preview) setOpen(true);
    setError("");
    setBusy(true);
    const controller = new AbortController();
    request.current = controller;
    const path = admin
      ? `/admin/regulatory/documents/${encodeURIComponent(documentId)}/versions/${encodeURIComponent(file.versionId)}/download?disposition=${preview ? "inline" : "attachment"}`
      : `/regulatory/documents/${encodeURIComponent(documentId)}/download?versionId=${encodeURIComponent(file.versionId)}&disposition=${preview ? "inline" : "attachment"}`;
    try {
      const response = await grazuResponse(path, { signal: controller.signal });
      const blob = await response.blob();
      if (controller.signal.aborted) return;
      const next = URL.createObjectURL(blob);
      if (preview) setUrl(next);
      else {
        const link = document.createElement("a");
        link.href = next;
        link.download = file.originalFilename;
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(next), 5000);
      }
    } catch (cause) {
      if (!controller.signal.aborted)
        setError(cause instanceof Error ? cause.message : "Berkas tidak tersedia.");
    } finally {
      if (!controller.signal.aborted) setBusy(false);
    }
  }
  return (
    <div className="grid gap-2 text-left">
      {menu ? (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="size-11"
              aria-label={`Aksi dokumen ${title}`}
              onClick={(event) => event.stopPropagation()}
            >
              <MoreHorizontal size={18} />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="end"
            className="w-56"
            onClick={(event) => event.stopPropagation()}
          >
            {children}
            <DropdownMenuSeparator />
            <DropdownMenuItem
              disabled={!file || !pdf || busy}
              title={
                !file
                  ? unavailableMessage
                  : !pdf
                    ? "Pratinjau hanya tersedia untuk PDF."
                    : file.originalFilename
              }
              onSelect={() => {
                setTimeout(() => void load(true), 0);
              }}
            >
              <Eye size={14} />
              Preview
            </DropdownMenuItem>
            <DropdownMenuItem
              disabled={!file || busy}
              title={file?.originalFilename ?? unavailableMessage}
              onSelect={() => void load(false)}
            >
              <Download size={14} />
              {busy ? "Memuat…" : "Unduh"}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ) : (
        <>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              className="h-11"
              disabled={!file || !pdf || busy}
              onClick={() => void load(true)}
              title={
                !file
                  ? unavailableMessage
                  : pdf
                    ? "Pratinjau PDF asli"
                    : "Pratinjau hanya tersedia untuk PDF; gunakan Unduh."
              }
            >
              <Eye className="h-4 w-4" /> Preview
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="h-11"
              disabled={!file || busy}
              onClick={() => void load(false)}
            >
              <Download className="h-4 w-4" /> {busy ? "Memuat…" : "Unduh"}
            </Button>
          </div>{" "}
        </>
      )}

      {!menu && file && (
        <p className="break-all text-xs text-muted-foreground">
          {file.originalFilename} · versi {file.versionNumber}
          {!pdf ? " · Pratinjau tidak tersedia; gunakan Unduh." : ""}
        </p>
      )}
      {!menu && !file && (
        <p className="text-xs text-muted-foreground">{unavailableMessage ?? "Belum ada berkas."}</p>
      )}
      {error && !open && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
      <Dialog
        open={open}
        onOpenChange={(value) => {
          setOpen(value);
          if (!value) {
            request.current?.abort();
            setBusy(false);
            setUrl(null);
          }
        }}
      >
        <DialogContent className="flex h-[90dvh] max-w-5xl flex-col gap-3 p-4 sm:p-6">
          <DialogTitle className="pr-8">{title}</DialogTitle>
          <DialogDescription className="break-all">
            {file?.originalFilename} · versi {file?.versionNumber}
          </DialogDescription>
          {error ? (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          ) : url ? (
            <iframe
              title={`Pratinjau ${title}`}
              src={`${url}#toolbar=1&view=FitH`}
              className="min-h-0 w-full flex-1 rounded-md border"
            />
          ) : (
            <ContentSkeleton label="Memuat PDF asli…" className="flex-1" />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
