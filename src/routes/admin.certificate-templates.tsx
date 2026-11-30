import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { RequireGrazuPermission } from "@/components/grazu/require-grazu-permission";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useGrazuSession, grazuRequest } from "@/lib/grazu-api";
import { accountRole } from "@/lib/real-access";
import { pageHead } from "@/lib/grazu-navigation";
import { certificateKinds, certificateLabels, type CertificateKind } from "@/lib/certificates-api";

type Template = {
  type: CertificateKind;
  filename: string;
  version: number;
  sha256: string;
  updatedAt: string | null;
  updatedByName: string;
};

type NumberFormat = { type: CertificateKind; prefix: string; suffix: string };

export const Route = createFileRoute("/admin/certificate-templates")({
  head: () => pageHead("Template Sertifikat", "Kelola template PPTX untuk sertifikat AI."),
  component: () => (
    <RequireGrazuPermission permission="platform.settings.manage">
      <CertificateTemplates />
    </RequireGrazuPermission>
  ),
});

function CertificateTemplates() {
  const session = useGrazuSession();
  const client = useQueryClient();
  const role = accountRole(session.data);
  const permitted = role === "admin" || role === "superadmin";
  const [files, setFiles] = useState<Partial<Record<CertificateKind, File>>>({});
  const [busy, setBusy] = useState<CertificateKind | null>(null);
  const [savingConfiguration, setSavingConfiguration] = useState(false);
  const [validityDraft, setValidityDraft] = useState<string | null>(null);
  const [signerDraft, setSignerDraft] = useState<string | null>(null);
  const [signatureFile, setSignatureFile] = useState<File | null>(null);
  const [savingSignature, setSavingSignature] = useState(false);
  const [numberDraft, setNumberDraft] = useState<Partial<Record<CertificateKind, { prefix?: string; suffix?: string }>>>({});
  const [savingNumbers, setSavingNumbers] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const query = useQuery({
    queryKey: ["certificate-templates", session.data?.user.id],
    queryFn: ({ signal }) =>
      grazuRequest<{
        items: Template[];
        validityDays: number;
        signerName: string;
        signatureFilename: string | null;
        numberFormats: NumberFormat[];
      }>("/admin/certificate-templates", {
        signal,
      }),
    enabled: permitted,
  });

  if (!permitted)
    return <p role="alert">Halaman ini hanya tersedia untuk Admin dan Superadmin platform.</p>;

  async function upload(kind: CertificateKind) {
    const file = files[kind];
    if (!file || busy) return;
    setBusy(kind);
    setError("");
    setNotice("");
    try {
      const form = new FormData();
      form.append("file", file);
      await grazuRequest(`/admin/certificate-templates/${kind}`, {
        method: "PUT",
        body: form,
      });
      setFiles((current) => ({ ...current, [kind]: undefined }));
      setNotice(
        `${certificateLabels[kind]} diperbarui. Sertifikat yang sudah terbit tetap memakai PDF sebelumnya.`,
      );
      await client.invalidateQueries({
        queryKey: ["certificate-templates", session.data?.user.id],
      });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Template belum dapat disimpan.");
    } finally {
      setBusy(null);
    }
  }

  async function saveConfiguration() {
    const validityDays = Number(validityDraft ?? query.data?.validityDays);
    const signerName = (signerDraft ?? query.data?.signerName ?? "").trim();
    if (!Number.isInteger(validityDays) || validityDays < 1 || validityDays > 3650) {
      setError("Masa berlaku harus berupa bilangan bulat antara 1 dan 3650 hari.");
      return;
    }
    if (!signerName || signerName.length > 120) {
      setError("Nama penandatangan wajib diisi, maksimal 120 karakter.");
      return;
    }
    setSavingConfiguration(true);
    setError("");
    setNotice("");
    try {
      await grazuRequest("/admin/certificate-templates/configuration", {
        method: "PUT",
        body: JSON.stringify({ validityDays, signerName }),
      });
      await client.invalidateQueries({
        queryKey: ["certificate-templates", session.data?.user.id],
      });
      setValidityDraft(null);
      setSignerDraft(null);
      setNotice("Konfigurasi tersimpan dan akan digunakan untuk sertifikat yang baru diterbitkan.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Konfigurasi belum dapat disimpan.");
    } finally {
      setSavingConfiguration(false);
    }
  }

  async function uploadSignature() {
    if (!signatureFile || savingSignature) return;
    setSavingSignature(true);
    setError("");
    setNotice("");
    try {
      const form = new FormData();
      form.append("file", signatureFile);
      await grazuRequest("/admin/certificate-templates/signature", {
        method: "PUT",
        body: form,
      });
      setSignatureFile(null);
      await client.invalidateQueries({
        queryKey: ["certificate-templates", session.data?.user.id],
      });
      setNotice("Gambar tanda tangan tersimpan untuk sertifikat yang baru diterbitkan.");
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Gambar tanda tangan belum dapat disimpan.",
      );
    } finally {
      setSavingSignature(false);
    }
  }

  async function saveNumberFormats() {
    if (!query.data || savingNumbers) return;
    const current = new Map(query.data.numberFormats.map((item) => [item.type, item]));
    const items = certificateKinds.map((type) => ({
      type,
      prefix: numberDraft[type]?.prefix ?? current.get(type)?.prefix ?? "",
      suffix: numberDraft[type]?.suffix ?? current.get(type)?.suffix ?? "",
    }));
    setSavingNumbers(true);
    setError("");
    setNotice("");
    try {
      await grazuRequest("/admin/certificate-templates/number-formats", {
        method: "PUT",
        body: JSON.stringify({ items }),
      });
      await client.invalidateQueries({ queryKey: ["certificate-templates", session.data?.user.id] });
      setNumberDraft({});
      setNotice("Format nomor sertifikat tersimpan untuk penerbitan berikutnya.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Format nomor belum dapat disimpan.");
    } finally {
      setSavingNumbers(false);
    }
  }

  const templates = new Map(query.data?.items.map((item) => [item.type, item]));
  const numberFormats = new Map(query.data?.numberFormats.map((item) => [item.type, item]));
  return (
    <>
      <header className="mb-7">
        <h1 className="text-2xl font-semibold">Template Sertifikat</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Unduh template PPTX untuk disunting, lalu unggah hasilnya pada jenis sertifikat yang
          sesuai.
        </p>
      </header>
      {error && (
        <p role="alert" className="mb-4 text-sm text-destructive">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="mb-4 text-sm text-primary">
          {notice}
        </p>
      )}
      {query.isPending && <p role="status">Memuat template sertifikat…</p>}
      {query.isError && (
        <p role="alert">
          Template belum dapat dimuat.{" "}
          <button type="button" className="underline" onClick={() => void query.refetch()}>
            Coba lagi
          </button>
        </p>
      )}
      {query.isSuccess && (
        <div className="space-y-4">
          <section
            className="rounded-md border bg-card p-5"
            aria-labelledby="certificate-configuration"
          >
            <h2 id="certificate-configuration" className="text-sm font-semibold">
              Konfigurasi Sertifikat
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Masa berlaku dihitung sejak tanggal terbit. Nama dan gambar tanda tangan digunakan
              pada sertifikat baru; sertifikat yang sudah terbit tetap sama.
            </p>
            <div className="mt-4 flex flex-wrap items-end gap-3">
              <label className="grid gap-1 text-xs" htmlFor="certificate-validity-days">
                Masa berlaku sertifikat (hari)
                <input
                  id="certificate-validity-days"
                  type="number"
                  min={1}
                  max={3650}
                  step={1}
                  value={validityDraft ?? String(query.data.validityDays)}
                  onChange={(event) => setValidityDraft(event.target.value)}
                  className="h-9 w-40 rounded-md border border-input bg-background px-3 text-sm"
                />
              </label>
              <label className="grid gap-1 text-xs" htmlFor="certificate-signer-name">
                Nama penandatangan
                <input
                  id="certificate-signer-name"
                  type="text"
                  maxLength={120}
                  value={signerDraft ?? query.data.signerName}
                  onChange={(event) => setSignerDraft(event.target.value)}
                  className="h-9 w-72 max-w-full rounded-md border border-input bg-background px-3 text-sm"
                />
              </label>
              <Button
                size="sm"
                disabled={
                  savingConfiguration ||
                  busy !== null ||
                  savingSignature ||
                  ((validityDraft === null || validityDraft === String(query.data.validityDays)) &&
                    (signerDraft === null || signerDraft === query.data.signerName))
                }
                onClick={() => void saveConfiguration()}
              >
                {savingConfiguration ? "Menyimpan…" : "Simpan Konfigurasi"}
              </Button>
            </div>
            <div className="mt-4 flex flex-wrap items-end gap-3">
              <label className="grid gap-1 text-xs" htmlFor="certificate-signature-file">
                Gambar tanda tangan (PNG, maksimal 2 MB)
                <input
                  id="certificate-signature-file"
                  type="file"
                  accept=".png,image/png"
                  onChange={(event) => setSignatureFile(event.target.files?.[0] ?? null)}
                  className="block max-w-full text-sm file:mr-3 file:rounded-md file:border file:border-input file:bg-background file:px-3 file:py-2 file:text-xs file:font-medium file:text-foreground file:shadow-sm hover:file:bg-muted"
                />
              </label>
              <Button
                size="sm"
                disabled={!signatureFile || savingSignature || savingConfiguration || busy !== null}
                onClick={() => void uploadSignature()}
              >
                {savingSignature ? "Menyimpan…" : "Simpan Tanda Tangan"}
              </Button>
              <span className="text-xs text-muted-foreground">
                {query.data.signatureFilename ?? "Menggunakan tanda tangan bawaan"}
              </span>
            </div>
            <div className="mt-5 border-t pt-4">
              <h3 className="text-sm font-semibold">Format Nomor Sertifikat</h3>
              <p className="mt-1 text-xs text-muted-foreground">
                Nomor lengkap terdiri dari prefix, nomor urut 10 digit, dan suffix. Teks dan placeholder dapat digabungkan; perubahan hanya berlaku untuk sertifikat baru.
              </p>
              <div className="mt-4 space-y-4">
                {certificateKinds.map((kind) => (
                  <div key={kind} className="grid gap-2 sm:grid-cols-2">
                    <p className="text-xs font-medium sm:col-span-2">{certificateLabels[kind]}</p>
                    {(["prefix", "suffix"] as const).map((part) => (
                      <label key={part} className="grid min-w-0 gap-1 text-xs" htmlFor={`certificate-number-${kind}-${part}`}>
                        {part === "prefix" ? "Prefix nomor sertifikat" : "Suffix nomor sertifikat"}
                        <input
                          id={`certificate-number-${kind}-${part}`}
                          type="text"
                          maxLength={150}
                          value={numberDraft[kind]?.[part] ?? numberFormats.get(kind)?.[part] ?? ""}
                          onChange={(event) => setNumberDraft((draft) => ({ ...draft, [kind]: { ...draft[kind], [part]: event.target.value } }))}
                          className="h-9 w-full rounded-md border border-input bg-background px-3 font-mono text-sm"
                        />
                      </label>
                    ))}
                  </div>
                ))}
              </div>
              <p className="mt-3 text-xs text-muted-foreground">
                Placeholder format nomor: <code>{"{{MM/YYYY_WAKTU_TERBIT}}"}</code>, <code>{"{{YYYY_WAKTU_TERBIT}}"}</code>, <code>{"{{TANGGAL_TERBIT}}"}</code>, <code>{"{{BERLAKU_HINGGA}}"}</code>, <code>{"{{USECASE_ID}}"}</code>, <code>{"{{NAMA_USECASE}}"}</code>, dan <code>{"{{NAMA_ORGANISASI}}"}</code>.
              </p>
              <Button className="mt-4" size="sm" disabled={savingNumbers || savingConfiguration || savingSignature || busy !== null || Object.keys(numberDraft).length === 0} onClick={() => void saveNumberFormats()}>
                {savingNumbers ? "Menyimpan…" : "Simpan Format Nomor"}
              </Button>
            </div>
            <div className="mt-5 border-t pt-4">
              <Dialog>
                <DialogTrigger asChild><Button type="button" variant="outline" size="sm">Referensi placeholder template</Button></DialogTrigger>
                <DialogContent className="max-h-[85vh] max-w-3xl overflow-y-auto">
                  <DialogHeader><DialogTitle>Referensi placeholder template</DialogTitle></DialogHeader>
                  <p className="text-xs text-muted-foreground">Pertahankan seluruh placeholder wajib saat menyunting PPTX. Placeholder tambahan dapat dipakai sesuai jenis sertifikat.</p>
                  <Tabs defaultValue="common">
                    <TabsList className="flex h-auto flex-wrap justify-start">
                      <TabsTrigger value="common">Wajib & umum</TabsTrigger>
                      <TabsTrigger value="risk">Risiko</TabsTrigger>
                      <TabsTrigger value="ethics">Etika</TabsTrigger>
                      <TabsTrigger value="security">Keamanan</TabsTrigger>
                      <TabsTrigger value="main">Utama</TabsTrigger>
                    </TabsList>
                    {Object.entries(placeholderGroups).map(([kind, items]) => (
                      <TabsContent key={kind} value={kind} className="mt-4">
                        <ul className="grid gap-x-5 gap-y-3 text-xs sm:grid-cols-2">
                          {items.map(([token, description]) => <li key={token} className="min-w-0"><code className="block break-all font-mono font-medium text-foreground">{`{{${token}}}`}</code><span className="text-muted-foreground">{description}</span></li>)}
                        </ul>
                      </TabsContent>
                    ))}
                  </Tabs>
                </DialogContent>
              </Dialog>
            </div>
          </section>
          {certificateKinds.map((kind) => {
            const template = templates.get(kind);
            return (
              <section key={kind} className="rounded-md border bg-card p-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <h2 className="text-sm font-semibold">{certificateLabels[kind]}</h2>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {template?.filename ?? "Template bawaan"} ·{" "}
                      {template?.version ? `Versi ${template.version}` : "Template bawaan"}
                      {template?.updatedAt &&
                        ` · Diperbarui ${new Date(template.updatedAt).toLocaleString("id-ID")}`}
                      {template?.updatedByName && ` oleh ${template.updatedByName}`}
                    </p>
                  </div>
                  <a
                    className="text-sm text-primary underline"
                    href={`/api/v1/admin/certificate-templates/${kind}/download`}
                    download
                  >
                    Unduh PPTX
                  </a>
                </div>
                <div className="mt-4 flex flex-wrap items-end gap-3">
                  <label className="grid gap-1 text-xs" htmlFor={`template-${kind}`}>
                    Ganti template
                    <input
                      id={`template-${kind}`}
                      type="file"
                      accept=".pptx,application/vnd.openxmlformats-officedocument.presentationml.presentation"
                      onChange={(event) =>
                        setFiles((current) => ({ ...current, [kind]: event.target.files?.[0] }))
                      }
                      className="block max-w-full text-sm file:mr-3 file:rounded-md file:border file:border-input file:bg-background file:px-3 file:py-2 file:text-xs file:font-medium file:text-foreground file:shadow-sm hover:file:bg-muted"
                    />
                  </label>
                  <Button
                    size="sm"
                    disabled={!files[kind] || busy !== null}
                    onClick={() => void upload(kind)}
                  >
                    {busy === kind ? "Menyimpan…" : "Simpan Template"}
                  </Button>
                </div>
              </section>
            );
          })}
        </div>
      )}
    </>
  );
}

const placeholderGroups: Record<string, [string, string][]> = {
  common: [
    ["NOMOR_SERTIFIKAT", "Nomor unik sertifikat (wajib)"],
    ["PREFIX_NO_SERTIFIKAT", "Prefix nomor dari konfigurasi jenis sertifikat (wajib)"],
    ["SUFFIX_NO_SERTIFIKAT", "Suffix nomor dari konfigurasi jenis sertifikat (wajib)"],
    ["NAMA_ORGANISASI", "Organisasi pemilik use case (wajib)"],
    ["NAMA_USECASE", "Nama produk AI atau use case (wajib)"],
    ["USECASE_ID", "ID use case terdaftar (wajib)"],
    ["TANGGAL_TERBIT", "Tanggal penerbitan (wajib)"],
    ["BERLAKU_HINGGA", "Tanggal akhir masa berlaku (wajib)"],
    ["NAMA_TTD", "Nama penandatangan dari konfigurasi (wajib)"],
    ["BOX_TTD", "Kotak untuk gambar tanda tangan PNG (wajib)"],
    ["BOX_QR_CODE", "Kotak untuk kode QR menuju verifikasi publik (wajib)"],
    ["URL_VERIFIKASI", "Alamat verifikasi sertifikat"],
    ["QR_VERIFIKASI", "Alamat verifikasi untuk QR"],
    ["MM/YYYY_WAKTU_TERBIT", "Bulan dan tahun penerbitan"],
  ],
  risk: [
    ["SKOR_RISIKO", "Skor risiko keseluruhan"], ["KESIMPULAN_RISIKO", "Kesimpulan penilaian risiko"],
    ...Array.from({ length: 5 }, (_, i): [string, string] => [`SKOR_${i + 1}`, `Skor kriteria risiko ${i + 1}`]),
    ...Array.from({ length: 5 }, (_, i): [string, string] => [`HASIL_${i + 1}`, `Hasil kriteria risiko ${i + 1}`]),
    ...Array.from({ length: 5 }, (_, i): [string, string] => [`TEMUAN_${i + 1}`, `Temuan kriteria risiko ${i + 1}`]),
  ],
  ethics: [
    ["SKOR_ETIKA", "Skor etika keseluruhan"], ["KESIMPULAN_ETIKA", "Kesimpulan penilaian etika"],
    ["VERSI_RUBRIK", "Versi rubrik asesmen"],
    ...Array.from({ length: 9 }, (_, i): [string, string] => [`SKOR_${i + 1}`, `Skor nilai etika ${i + 1}`]),
    ...Array.from({ length: 9 }, (_, i): [string, string] => [`HASIL_${i + 1}`, `Hasil nilai etika ${i + 1}`]),
    ...Array.from({ length: 9 }, (_, i): [string, string] => [`TEMUAN_${i + 1}`, `Temuan nilai etika ${i + 1}`]),
  ],
  security: [
    ["SKOR_KEAMANAN", "Skor keamanan keseluruhan"], ["KESIMPULAN_KEAMANAN", "Kesimpulan asesmen keamanan"],
    ["TEMUAN_MAJOR", "Jumlah temuan mayor"], ["VERSI_RUBRIK", "Versi rubrik asesmen"],
    ...Array.from({ length: 12 }, (_, i): [string, string] => [`SKOR_${i + 1}`, `Skor skenario ${i + 1}`]),
    ...Array.from({ length: 12 }, (_, i): [string, string] => [`HASIL_${i + 1}`, `Hasil skenario ${i + 1}`]),
    ...Array.from({ length: 12 }, (_, i): [string, string] => [`TEMUAN_${i + 1}`, `Temuan skenario ${i + 1}`]),
  ],
  main: [
    ["SKOR_RISIKO", "Skor penilaian risiko"], ["SKOR_ETIKA", "Skor penilaian etika"],
    ["SKOR_KEAMANAN", "Skor asesmen keamanan"], ["TOTAL_SKOR", "Skor gabungan asesmen"],
    ["KESIMPULAN_RISIKO", "Kesimpulan risiko"], ["KESIMPULAN_ETIKA", "Kesimpulan etika"],
    ["KESIMPULAN_KEAMANAN", "Kesimpulan keamanan"],
  ],
};
