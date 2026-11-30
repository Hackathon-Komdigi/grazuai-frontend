import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getAICreditSettings, updateAICreditSettings, type AICreditSettings, type CreditPeriod } from "@/lib/ai-credits-api";

const weekdays = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"];
const months = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];

export function AICreditSettingsPanel() {
  const client = useQueryClient();
  const query = useQuery({ queryKey: ["ai-credit-settings"], queryFn: ({ signal }) => getAICreditSettings(signal), retry: false });
  const [draft, setDraft] = useState<AICreditSettings | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const maxYearDay = draft?.refillYearMonth === 2 ? 29 : [4, 6, 9, 11].includes(draft?.refillYearMonth ?? 0) ? 30 : 31;
  useEffect(() => { if (query.data) setDraft(query.data); }, [query.data]);
  const set = (patch: Partial<AICreditSettings>) => setDraft((value) => value ? { ...value, ...patch } : value);
  async function save() {
    if (!draft) return;
    setError(""); setMessage("");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(draft.anchorDate) || draft.initialCredit < 0 || draft.refillAmount < 1 || draft.minimumBalance < 0 || draft.maximumBalance < 1 || draft.initialCredit > draft.maximumBalance || draft.minimumBalance > draft.maximumBalance) {
      setError("Periksa tanggal dan batas kredit. Kredit awal serta batas minimum tidak boleh melebihi batas maksimal."); return;
    }
    setBusy(true);
    try {
      const saved = await updateAICreditSettings(draft);
      setDraft(saved);
      await client.invalidateQueries({ queryKey: ["ai-credit-settings"] });
      setMessage("Pengaturan Kredit AI tersimpan.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Pengaturan belum dapat disimpan."); }
    finally { setBusy(false); }
  }
  const number = (key: keyof Pick<AICreditSettings, "initialCredit" | "refillAmount" | "minimumBalance" | "maximumBalance">, label: string, min = 0) => (
    <div className="space-y-1.5" key={key}>
      <Label htmlFor={`ai-credit-${key}`}>{label}</Label>
      <Input id={`ai-credit-${key}`} type="number" min={min} max={1000000} step="1" value={draft?.[key] ?? 0} onChange={(event) => set({ [key]: Number(event.target.value) })} />
    </div>
  );
  const select = (id: string, label: string, value: number, options: { value: number; label: string }[], change: (value: number) => void) => (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <select id={id} className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={value} onChange={(event) => change(Number(event.target.value))}>
        {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
    </div>
  );
  return (
    <section className="space-y-5 border-t pt-7" aria-labelledby="ai-credit-heading">
      <div>
        <h2 id="ai-credit-heading" className="text-base font-semibold">Kredit AI</h2>
        <p className="mt-1 text-sm text-muted-foreground">Saldo dimiliki bersama oleh organisasi. Setiap analisis proposal atau penilaian AI yang dimulai memakai satu kredit.</p>
      </div>
      {query.isPending && <p role="status">Memuat pengaturan kredit…</p>}
      {query.isError && <p role="alert" className="text-sm text-destructive">Pengaturan Kredit AI belum dapat dimuat.</p>}
      {draft && <>
        <div className="grid gap-4 sm:grid-cols-2">
          {number("initialCredit", "Kredit Awal Organisasi")}
          {number("refillAmount", "Jumlah Kredit Ditambahkan", 1)}
          <div className="space-y-1.5">
            <Label htmlFor="ai-credit-period">Periode Penambahan Kredit</Label>
            <select id="ai-credit-period" className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={draft.refillPeriod} onChange={(event) => set({ refillPeriod: event.target.value as CreditPeriod })}>
              <option value="daily">Setiap 1 hari</option><option value="weekly">Setiap minggu</option><option value="monthly">Setiap bulan</option><option value="yearly">Setiap tahun</option>
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ai-credit-anchor">Waktu Awal Penambahan Kredit</Label>
            <Input id="ai-credit-anchor" type="date" value={draft.anchorDate} onChange={(event) => set({ anchorDate: event.target.value })} />
            <p className="text-xs text-muted-foreground">Tanggal mulai berlaku. Jadwal menggunakan zona waktu Asia/Jakarta.</p>
          </div>
          {draft.refillPeriod === "weekly" && select("ai-credit-weekday", "Hari penambahan", draft.refillWeekday, weekdays.map((label, index) => ({ value: index + 1, label })), (refillWeekday) => set({ refillWeekday }))}
          {draft.refillPeriod === "monthly" && select("ai-credit-month-day", "Tanggal setiap bulan", draft.refillMonthDay, Array.from({ length: 31 }, (_, index) => ({ value: index + 1, label: String(index + 1) })), (refillMonthDay) => set({ refillMonthDay }))}
          {draft.refillPeriod === "yearly" && <>
            {select("ai-credit-year-month", "Bulan penambahan", draft.refillYearMonth, months.map((label, index) => ({ value: index + 1, label })), (refillYearMonth) => set({ refillYearMonth, refillYearDay: Math.min(draft.refillYearDay, refillYearMonth === 2 ? 29 : [4, 6, 9, 11].includes(refillYearMonth) ? 30 : 31) }))}
            {select("ai-credit-year-day", "Tanggal penambahan", draft.refillYearDay, Array.from({ length: maxYearDay }, (_, index) => ({ value: index + 1, label: String(index + 1) })), (refillYearDay) => set({ refillYearDay }))}
          </>}
          {select("ai-credit-hour", "Jam penambahan (WIB)", draft.refillHour, Array.from({ length: 24 }, (_, hour) => ({ value: hour, label: `${String(hour).padStart(2, "0")}:00` })), (refillHour) => set({ refillHour }))}
          {number("minimumBalance", "Batas minimal kredit ditambahkan")}
          {number("maximumBalance", "Batas maksimal kredit", 1)}
        </div>
        <p className="text-xs text-muted-foreground">Kredit ditambahkan hanya jika saldo di bawah batas minimum. Tanggal 29–31 pada bulan pendek dan 29 Februari pada tahun biasa memakai hari terakhir bulan tersebut. Jadwal berikutnya: {draft.nextRefillAt ? new Date(draft.nextRefillAt).toLocaleString("id-ID", { timeZone: "Asia/Jakarta" }) : "sedang disiapkan"}.</p>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        {message && <p role="status" className="text-sm">{message}</p>}
        <Button disabled={busy} onClick={() => void save()}>{busy ? "Menyimpan…" : "Simpan Kredit AI"}</Button>
      </>}
    </section>
  );
}
