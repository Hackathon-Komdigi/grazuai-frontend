import { useRef, useState } from "react";
import { FileUp, Info, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { formatSize } from "@/lib/documents";
import {
  datasetStatusLabels,
  maxDatasetFiles,
  validateDatasetFile,
  type DatasetSubmission,
} from "@/lib/datasets";

type Props = {
  value: DatasetSubmission;
  onChange: (value: DatasetSubmission) => void;
  error: string | null;
};

export function DatasetSubmissionFields({ value, onChange, error }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [rejected, setRejected] = useState<{ name: string; size: number; error: string }[]>([]);
  const files = value.files ?? [];
  const uploadedFiles = value.uploadedFiles ?? [];
  const selectFiles = (selected: File[]) => {
    const accepted = [...files];
    const invalid: typeof rejected = [];
    for (const file of selected) {
      const problem =
        validateDatasetFile(file) ??
        (accepted.some(
          (item) =>
            item.name === file.name &&
            item.size === file.size &&
            item.lastModified === file.lastModified,
        )
          ? "File sudah dipilih."
          : accepted.length + uploadedFiles.length >= maxDatasetFiles
            ? `Maksimal ${maxDatasetFiles} file dataset per pengajuan.`
            : null);
      if (problem) invalid.push({ name: file.name, size: file.size, error: problem });
      else accepted.push(file);
    }
    setRejected(invalid);
    onChange({ ...value, files: accepted });
  };

  return (
    <div className="space-y-5 border-t pt-5 md:col-span-2">
      <h2 className="text-sm font-semibold">Dataset Fine-Tuning</h2>
      <RadioGroup
        aria-label="Metode pengiriman dataset"
        value={value.method ?? ""}
        onValueChange={(method) => {
          if (method !== "huggingface" && method !== "upload") return;
          setRejected([]);
          onChange({ ...value, method });
        }}
        className="gap-3 sm:grid-cols-2"
      >
        <label className="flex items-center gap-2 text-sm" htmlFor="dataset-huggingface">
          <RadioGroupItem value="huggingface" id="dataset-huggingface" /> Link Hugging Face Dataset
        </label>
        <label className="flex items-center gap-2 text-sm" htmlFor="dataset-upload">
          <RadioGroupItem value="upload" id="dataset-upload" /> Upload File Dataset
        </label>
      </RadioGroup>

      {value.method === "huggingface" && (
        <div className="space-y-2">
          <label htmlFor="hugging-face-url" className="block text-xs font-medium">
            URL Dataset Hugging Face <span className="text-destructive">*</span>
          </label>
          <Input
            id="hugging-face-url"
            type="url"
            maxLength={2048}
            placeholder="https://huggingface.co/datasets/username/dataset-name"
            value={value.huggingFaceUrl ?? ""}
            aria-invalid={Boolean(error)}
            aria-describedby="hugging-face-help dataset-validation"
            onChange={(event) => onChange({ ...value, huggingFaceUrl: event.target.value })}
          />
          <p id="hugging-face-help" className="text-xs text-muted-foreground">
            Masukkan tautan repositori dataset Hugging Face yang digunakan untuk fine-tuning.
          </p>
          <p className="text-xs text-muted-foreground">
            Jika dataset bersifat private, berikan akses baca ke akun Hugging Face:{" "}
            <strong className="text-foreground">anjasmbangun</strong>.
          </p>
        </div>
      )}

      {value.method === "upload" && (
        <div className="space-y-3">
          <input
            ref={input}
            type="file"
            multiple
            accept=".csv,.json,.jsonl,.parquet"
            className="hidden"
            aria-label="Pilih file dataset"
            onChange={(event) => {
              selectFiles(Array.from(event.target.files ?? []));
              event.target.value = "";
            }}
          />
          <div className="flex flex-wrap items-center gap-3">
            <Button
              variant="outline"
              onClick={() => input.current?.click()}
              disabled={files.length + uploadedFiles.length >= maxDatasetFiles}
            >
              <FileUp className="size-4" /> Pilih File Dataset
            </Button>
            <span className="text-xs text-muted-foreground">
              {files.length + uploadedFiles.length}/{maxDatasetFiles} file
            </span>
          </div>
          <p className="text-xs text-muted-foreground">
            CSV, JSON, JSONL, atau Parquet · Maksimal 50 MB per file · Maksimal {maxDatasetFiles}{" "}
            file dataset per pengajuan.
          </p>
          <p className="text-xs text-muted-foreground">
            File yang dipilih akan diunggah saat pengajuan dikirim.
          </p>
          {uploadedFiles.length > 0 && (
            <ul className="divide-y text-xs">
              {uploadedFiles.map((file) => (
                <li key={file.id} className="flex items-center gap-3 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="break-all font-medium">{file.name}</p>
                    <p className="mt-1 text-muted-foreground">{formatSize(file.size)} · Tersimpan</p>
                  </div>
                  <Button variant="ghost" size="icon" aria-label={`Hapus ${file.name}`} title={`Hapus ${file.name}`} onClick={() => onChange({ ...value, uploadedFiles: uploadedFiles.filter((item) => item.id !== file.id) })}>
                    <Trash2 className="size-4" />
                  </Button>
                </li>
              ))}
            </ul>
          )}
          {files.length > 0 && (
            <ul className="divide-y text-xs">
              {files.map((file, index) => (
                <li
                  key={`${file.name}-${file.lastModified}-${index}`}
                  className="flex items-center gap-3 py-3"
                >
                  <div className="min-w-0 flex-1">
                    <p className="break-all font-medium">{file.name}</p>
                    <p className="mt-1 text-muted-foreground">
                      {formatSize(file.size)} · Format dan ukuran valid
                    </p>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Hapus ${file.name}`}
                    title={`Hapus ${file.name}`}
                    onClick={() =>
                      onChange({ ...value, files: files.filter((_, i) => i !== index) })
                    }
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </li>
              ))}
            </ul>
          )}
          {rejected.length > 0 && (
            <ul role="alert" className="space-y-2 text-xs text-destructive">
              {rejected.map((file, index) => (
                <li key={index} className="break-all">
                  {file.name} · {formatSize(file.size)} · Ditolak: {file.error}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      {error && (
        <p id="dataset-validation" role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}

      <aside className="flex gap-3 border-l-2 border-primary pl-3 text-xs">
        <Info className="mt-0.5 size-4 shrink-0 text-primary" />
        <div className="space-y-2">
          <p className="font-medium">
            Dataset berukuran besar disarankan untuk diunggah melalui Hugging Face.
          </p>
          <p className="text-muted-foreground">
            Apabila diperlukan, pecah dataset menjadi beberapa file dengan ukuran yang disarankan
            maksimal 20 MB per bagian. Untuk pemeriksaan awal, Anda dapat menggunakan sampel dataset
            yang representatif tanpa mengunggah seluruh dataset.
          </p>
          <p className="text-muted-foreground">
            20 MB adalah ukuran bagian yang disarankan; batas unggahan tetap 50 MB per file.
            Pemeriksaan sampel bukan audit lengkap seluruh dataset pelatihan.
          </p>
        </div>
      </aside>
      <section className="space-y-3 border-t pt-4" aria-labelledby="dataset-analysis-heading">
        <h3 id="dataset-analysis-heading" className="text-sm font-semibold">
          Analisis Dataset AI
        </h3>
        <dl className="grid gap-3 sm:grid-cols-3">
          {["Etika AI", "AI Red Teaming", "Kepatuhan Regulasi"].map((category) => (
            <div key={category}>
              <dt className="text-xs font-medium">{category}</dt>
              <dd className="mt-1 text-xs text-muted-foreground">
                {datasetStatusLabels[value.analysisStatus]}
              </dd>
            </div>
          ))}
        </dl>
        <p className="text-xs text-muted-foreground">
          Belum ada analisis yang dijalankan. Pemeriksaan dataset tidak setara dengan pengujian
          keamanan model atau endpoint, sertifikasi etika menyeluruh, maupun persetujuan regulasi.
        </p>
      </section>
    </div>
  );
}
