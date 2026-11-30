import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { PublicLayout } from "@/components/grazu/public-layout";
import { LibraryViewerSelect } from "@/components/grazu/library-viewer";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { pageHead } from "@/lib/grazu-navigation";
import {
  categoryName,
  libraryDocumentsFor,
  usePublicViewer,
  useRegulatoryDocuments,
} from "@/lib/regulations";

export const Route = createFileRoute("/regulasi/")({
  head: () =>
    pageHead(
      "Regulasi & Pedoman",
      "Temukan dokumen peraturan, kebijakan, dan pedoman yang menjadi referensi tata kelola kecerdasan artifisial.",
    ),
  component: LibraryPage,
});

const PAGE = 6;
const ALL = "all";
const fmtDate = (iso: string) => new Date(iso).toLocaleDateString("id-ID", { dateStyle: "medium" });

function LibraryPage() {
  const viewer = usePublicViewer();
  const docs = libraryDocumentsFor(useRegulatoryDocuments(), viewer);
  const [q, setQ] = useState("");
  const [cat, setCat] = useState(ALL);
  const [inst, setInst] = useState(ALL);
  const [year, setYear] = useState(ALL);
  const [page, setPage] = useState(1);

  const cats = [...new Set(docs.map((d) => d.categoryId))];
  const insts = [...new Set(docs.map((d) => d.issuingInstitution).filter(Boolean))] as string[];
  const years = [...new Set(docs.map((d) => d.documentYear).filter(Boolean))].sort(
    (a, b) => b! - a!,
  ) as number[];

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    return docs
      .filter(
        (d) =>
          (!s ||
            `${d.title} ${d.description} ${d.documentNumber ?? ""}`.toLowerCase().includes(s)) &&
          (cat === ALL || d.categoryId === cat) &&
          (inst === ALL || d.issuingInstitution === inst) &&
          (year === ALL || String(d.documentYear) === year),
      )
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }, [docs, q, cat, inst, year]);
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE));
  const cur = Math.min(page, pages);
  const shown = filtered.slice((cur - 1) * PAGE, cur * PAGE);
  const reset = (fn: (v: string) => void) => (v: string) => (fn(v), setPage(1));

  return (
    <PublicLayout>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold">Regulasi & Pedoman</h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">
            Temukan dokumen peraturan, kebijakan, dan pedoman yang menjadi referensi tata kelola
            kecerdasan artifisial.
          </p>
        </div>
        <LibraryViewerSelect />
      </div>

      <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Input
          placeholder="Cari judul, nomor, atau deskripsi"
          value={q}
          onChange={(e) => reset(setQ)(e.target.value)}
          aria-label="Cari dokumen"
        />
        <Filter
          label="Kategori"
          value={cat}
          onChange={reset(setCat)}
          items={cats.map((c) => [c, categoryName(c)])}
        />
        <Filter
          label="Instansi penerbit"
          value={inst}
          onChange={reset(setInst)}
          items={insts.map((i) => [i, i])}
        />
        <Filter
          label="Tahun"
          value={year}
          onChange={reset(setYear)}
          items={years.map((y) => [String(y), String(y)])}
        />
      </div>

      <p className="mt-6 text-xs text-muted-foreground">{filtered.length} dokumen ditemukan</p>
      {shown.length === 0 ? (
        <p className="mt-10 text-sm text-muted-foreground">
          Tidak ada dokumen yang sesuai dengan pencarian Anda.
        </p>
      ) : (
        <ul className="mt-4 grid gap-4 md:grid-cols-2">
          {shown.map((d) => (
            <li key={d.id} className="flex flex-col rounded-lg border bg-card p-5">
              <p className="text-xs font-medium text-primary">{categoryName(d.categoryId)}</p>
              <h2 className="mt-2 font-semibold leading-snug">{d.title}</h2>
              <p className="mt-2 line-clamp-2 text-sm text-muted-foreground">{d.description}</p>
              <dl className="mt-4 grid grid-cols-2 gap-2 text-xs text-muted-foreground">
                <div>
                  <dt className="font-medium text-foreground">Nomor / Tahun</dt>
                  <dd>
                    {d.documentNumber ?? "—"} / {d.documentYear ?? "—"}
                  </dd>
                </div>
                <div>
                  <dt className="font-medium text-foreground">Instansi</dt>
                  <dd>{d.issuingInstitution ?? "—"}</dd>
                </div>
                <div>
                  <dt className="font-medium text-foreground">Dipublikasikan</dt>
                  <dd>{fmtDate(d.updatedAt)}</dd>
                </div>
              </dl>
              <Button asChild variant="outline" size="sm" className="mt-5 self-start">
                <Link to="/regulasi/$id" params={{ id: d.id }}>
                  Lihat detail
                </Link>
              </Button>
            </li>
          ))}
        </ul>
      )}
      {pages > 1 && (
        <div className="mt-8 flex items-center justify-center gap-3 text-sm">
          <Button variant="outline" size="sm" disabled={cur === 1} onClick={() => setPage(cur - 1)}>
            Sebelumnya
          </Button>
          <span>
            Halaman {cur} dari {pages}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={cur === pages}
            onClick={() => setPage(cur + 1)}
          >
            Berikutnya
          </Button>
        </div>
      )}
    </PublicLayout>
  );
}

function Filter({
  label,
  value,
  onChange,
  items,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  items: string[][];
}) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger aria-label={label}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ALL}>Semua {label.toLowerCase()}</SelectItem>
        {items.map(([v, l]) => (
          <SelectItem key={v} value={v!}>
            {l}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
