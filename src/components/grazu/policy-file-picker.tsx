import { useEffect, useRef } from "react";
import { FileText, Paperclip, X } from "lucide-react";
import { Button } from "@/components/ui/button";

export function PolicyFilePicker({
  id,
  file,
  onChange,
  disabled = false,
  error,
}: {
  id: string;
  file: File | null;
  onChange: (file: File | null) => void;
  disabled?: boolean;
  error?: string | undefined;
}) {
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!file && input.current) input.current.value = "";
  }, [file]);
  const type = file
    ? /\.pdf$/i.test(file.name)
      ? "PDF"
      : /\.docx$/i.test(file.name)
        ? "DOCX"
        : "File"
    : "";
  const size = file ? `${(file.size / (1024 * 1024)).toFixed(1)} MB` : "";
  return (
    <div className="min-w-0 space-y-2">
      <input
        id={id}
        ref={input}
        type="file"
        accept=".pdf,.docx"
        tabIndex={-1}
        className="sr-only"
        aria-invalid={!!error}
        aria-describedby={error ? `${id}-error` : undefined}
        disabled={disabled}
        onChange={(event) => onChange(event.target.files?.[0] ?? null)}
      />
      {file && (
        <div className="flex min-w-0 items-center gap-3 rounded-md border border-input bg-white p-3 text-sm dark:bg-background">
          <FileText className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <p className="truncate font-medium" title={file.name}>
              {file.name}
            </p>
            <p className="text-xs text-muted-foreground">
              {type} · {size}
            </p>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={`Hapus file ${file.name}`}
            disabled={disabled}
            onClick={() => onChange(null)}
          >
            <X className="size-4" />
          </Button>
        </div>
      )}
      <Button
        type="button"
        variant="outline"
        className="h-10 w-full justify-start gap-2 bg-white text-sm dark:bg-background"
        disabled={disabled}
        onClick={() => input.current?.click()}
      >
        <Paperclip className="size-4" aria-hidden="true" />
        {file ? "Ganti file" : "Pilih file"}
      </Button>
    </div>
  );
}
