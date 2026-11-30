import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  useUploadPolicyVersion,
  validatePolicyFile,
  policyFileSignature,
} from "@/lib/policy-metadata-api";
import { useQueryClient } from "@tanstack/react-query";
import { GrazuApiError } from "@/lib/grazu-api";
import { PolicyFilePicker } from "./policy-file-picker";

export function PolicyVersionUpload({
  documentId,
  currentVersionId,
}: {
  documentId: string;
  currentVersionId: string | null;
}) {
  const upload = useUploadPolicyVersion();
  const client = useQueryClient();
  const [preparing, setPreparing] = useState(false);
  const [conflict, setConflict] = useState(false);
  const sending = useRef(false);
  const attempt = useRef<{
    signature: string;
    notes: string;
    expected: string;
    key: string;
  } | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");
  async function submit() {
    if (sending.current) return;
    const invalid = validatePolicyFile(file);
    if (invalid || !file) {
      setError(invalid ?? "Pilih berkas.");
      return;
    }
    sending.current = true;
    setPreparing(true);
    setConflict(false);
    setError("");
    setSaved("");
    try {
      const signature = await policyFileSignature(file, notes);
      if (!attempt.current || attempt.current.signature !== signature)
        attempt.current = {
          signature,
          notes: notes.trim(),
          expected: currentVersionId ?? "",
          key: crypto.randomUUID(),
        };
      const result = await upload.mutateAsync({
        documentId,
        file,
        changeNotes: attempt.current.notes,
        expectedCurrentVersionId: attempt.current.expected,
        key: attempt.current.key,
      });
      setSaved(
        `Versi ${result.versionNumber} tersimpan. Pemrosesan masuk antrean. Lihat status job pada detail dokumen.`,
      );
      setFile(null);
      setNotes("");
      attempt.current = null;
    } catch (cause) {
      setConflict(cause instanceof GrazuApiError && cause.status === 409);
      setError(
        cause instanceof Error
          ? cause.message
          : "Unggahan gagal. Coba kembali dengan berkas yang sama.",
      );
    } finally {
      sending.current = false;
      setPreparing(false);
    }
  }
  return (
    <section className="rounded-md border bg-card p-4 sm:p-5">
      <h2 className="text-sm font-medium">Unggah Versi Baru</h2>
      <form
        className="mt-4 grid gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <Label htmlFor="new-policy-version">Berkas PDF/DOCX (maksimal 20 MB)</Label>
        <PolicyFilePicker
          id="new-policy-version"
          file={file}
          disabled={preparing || upload.isPending}
          onChange={(next) => {
            setFile(next);
            setSaved("");
          }}
        />
        <Label htmlFor="new-policy-version-notes">Catatan Perubahan</Label>
        <Textarea
          id="new-policy-version-notes"
          value={notes}
          maxLength={2000}
          disabled={preparing || upload.isPending}
          onChange={(event) => setNotes(event.target.value)}
        />
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        {saved && (
          <p role="status" className="text-sm">
            {saved}
          </p>
        )}
        {conflict && (
          <Button
            type="button"
            variant="outline"
            onClick={async () => {
              await client.invalidateQueries({ queryKey: ["policy-metadata-detail", documentId] });
              attempt.current = null;
              setConflict(false);
              setError("Versi terbaru dimuat. Periksa berkas lalu unggah kembali.");
            }}
          >
            Muat Ulang Versi
          </Button>
        )}
        <Button type="submit" className="h-11" disabled={!file || preparing || upload.isPending}>
          {preparing || upload.isPending ? "Mengunggah berkas…" : "Unggah Versi Baru"}
        </Button>
      </form>
    </section>
  );
}
