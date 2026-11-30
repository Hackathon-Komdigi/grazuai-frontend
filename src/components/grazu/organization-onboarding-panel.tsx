import { useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Building2, Search } from "lucide-react";
import { OrganizationFormFields } from "./organization-form-fields";
import { emptyOrganizationForm, validateOrganizationForm } from "@/lib/organization-form-api";
import {
  createOrganization,
  requestOrganizationMembership,
  searchOrganizations,
  useOrganizationSummary,
  type OrganizationCreateInput,
  type OrganizationCreated,
} from "@/lib/organization-api";

export function OrganizationOnboardingPanel({ mode }: { mode: "create" | "search" }) {
  const summary = useOrganizationSummary();
  const client = useQueryClient();
  const [form, setForm] = useState<OrganizationCreateInput>(emptyOrganizationForm);
  const [created, setCreated] = useState<OrganizationCreated | null>(null);
  const [query, setQuery] = useState("");
  const [submittedQuery, setSubmittedQuery] = useState("");
  const [page, setPage] = useState(0);
  const [joinMessage, setJoinMessage] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const results = useQuery({
    queryKey: ["organization-search", submittedQuery, page],
    enabled: mode === "search" && summary.isSuccess,
    queryFn: ({ signal }) => searchOrganizations(submittedQuery, signal, page * 20),
    retry: false,
    staleTime: 15_000,
  });

  if (summary.isPending)
    return (
      <p role="status" className="rounded-md border bg-card p-5 text-sm text-muted-foreground">
        Memuat status organisasi Anda…
      </p>
    );
  if (summary.isError)
    return (
      <div role="alert" className="rounded-md border bg-card p-5 text-sm">
        Status organisasi belum dapat diperiksa. Coba lagi sebelum melanjutkan.
        <Button
          variant="outline"
          size="sm"
          className="mt-3 block"
          onClick={() => void summary.refetch()}
        >
          Coba lagi
        </Button>
      </div>
    );

  async function submitCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const validation = validateOrganizationForm(form, true);
    if (validation) {
      setError(validation);
      return;
    }
    setError("");
    setBusy("create");
    try {
      const result = await createOrganization({
        name: form.name.trim(),
        type: form.type.trim(),
        sector: form.sector.trim(),
        province: form.province.trim(),
        city: form.city.trim(),
        district: form.district.trim(),
        village: form.village.trim(),
        provinceCode: form.provinceCode,
        cityCode: form.cityCode,
        districtCode: form.districtCode,
        villageCode: form.villageCode,
        address: form.address.trim(),
        contactEmail: form.contactEmail.trim(),
        contactPhone: form.contactPhone.trim(),
        website: form.website.trim(),
      });
      setCreated(result);
      await Promise.all([
        client.invalidateQueries({ queryKey: ["organization-summary"] }),
        client.invalidateQueries({ queryKey: ["grazu-session"] }),
      ]);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Organisasi belum dapat dibuat.");
    } finally {
      setBusy(null);
    }
  }
  async function submitJoin(id: string, organizationName: string) {
    if (busy) return;
    setError("");
    setMessage("");
    setBusy(id);
    try {
      await requestOrganizationMembership(id, joinMessage.trim());
      await Promise.all([
        client.invalidateQueries({ queryKey: ["organization-summary"] }),
        client.invalidateQueries({ queryKey: ["organization-my-requests"] }),
      ]);
      setMessage(`Pengajuan ke ${organizationName} dikirim dan menunggu persetujuan.`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Pengajuan belum dapat dikirim.");
    } finally {
      setBusy(null);
    }
  }
  return (
    <section
      className="max-w-5xl rounded-xl border bg-card p-5 sm:p-7"
      aria-labelledby="organization-action-title"
    >
      {mode === "create" ? (
        <>
          <h1 id="organization-action-title" className="text-xl font-semibold">
            Buat Organisasi Baru
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Daftarkan organisasi Anda. Keanggotaan administrator dibuat bersama profil organisasi.
          </p>
          {created ? (
            <div
              role="status"
              className="mt-5 rounded-md border border-primary/30 bg-accent p-4 text-sm"
            >
              <p className="font-semibold">{created.organization.name} berhasil dibuat.</p>
              <p className="mt-1">Keanggotaan Anda: administrator organisasi aktif.</p>
              <p className="mt-1">Verifikasi organisasi: menunggu peninjauan.</p>
              <Button asChild size="sm" className="mt-4">
                <Link to="/app/organization" search={{ mode: "overview" }}>
                  Lihat Organisasi Saya
                </Link>
              </Button>
            </div>
          ) : (
            <form onSubmit={(event) => void submitCreate(event)} className="mt-5 space-y-5">
              <OrganizationFormFields value={form} onChange={setForm} />
              <Button type="submit" disabled={busy !== null} className="w-full sm:w-fit">
                {busy === "create" ? "Menyimpan…" : "Buat Organisasi"}
              </Button>
            </form>
          )}
        </>
      ) : (
        <>
          <h1 id="organization-action-title" className="text-xl font-semibold">
            Cari Organisasi
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
            Cari organisasi yang sudah terdaftar, lalu kirim permintaan keanggotaan untuk ditinjau
            administratornya.
          </p>
          <div className="mt-6 rounded-xl border bg-muted/30 p-4 sm:p-5">
            <form
              className="flex flex-col gap-2 sm:flex-row"
              onSubmit={(event) => {
                event.preventDefault();
                setPage(0);
                setSubmittedQuery(query.trim());
              }}
              role="search"
            >
              <Label htmlFor="organization-search" className="sr-only">
                Nama organisasi
              </Label>
              <div className="relative min-w-0 flex-1 sm:max-w-lg">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <Input
                  id="organization-search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Cari nama organisasi"
                  className="bg-card pl-9"
                />
              </div>
              <Button type="submit" variant="outline" className="sm:min-w-24">
                Cari
              </Button>
            </form>
            <p className="mt-3 text-xs leading-5 text-muted-foreground">
              Permintaan Anda baru menjadi keanggotaan aktif setelah disetujui administrator
              organisasi.
            </p>
          </div>
          <div className="mt-4 grid gap-2">
            <Label htmlFor="join-message">Pesan untuk administrator (opsional)</Label>
            <Textarea
              id="join-message"
              value={joinMessage}
              onChange={(event) => setJoinMessage(event.target.value)}
              maxLength={2000}
              rows={2}
              placeholder="Perkenalkan diri atau jelaskan alasan bergabung"
            />
          </div>
          <div className="mt-5" aria-live="polite">
            {results.isPending ? (
              <p
                role="status"
                className="rounded-xl border bg-muted/20 px-5 py-6 text-sm text-muted-foreground"
              >
                Memuat organisasi yang dapat dicari…
              </p>
            ) : results.isError ? (
              <div role="alert" className="rounded-xl border px-5 py-6 text-sm">
                Pencarian belum dapat dimuat.{" "}
                <Button variant="link" size="sm" onClick={() => void results.refetch()}>
                  Coba lagi
                </Button>
              </div>
            ) : results.data.items.length === 0 ? (
              <div className="rounded-xl border border-dashed bg-muted/20 px-5 py-9 text-center">
                <Building2 className="mx-auto size-7 text-muted-foreground" aria-hidden="true" />
                <h2 className="mt-3 text-sm font-semibold">
                  {submittedQuery
                    ? "Tidak ada organisasi yang cocok"
                    : "Belum ada organisasi untuk ditampilkan"}
                </h2>
                <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted-foreground">
                  {submittedQuery
                    ? "Coba kata kunci lain atau daftarkan organisasi baru jika belum tercatat."
                    : "Anda dapat mendaftarkan organisasi baru dan menjadi administrator awalnya."}
                </p>
                <Button asChild size="sm" variant="outline" className="mt-4">
                  <Link to="/app/organization" search={{ mode: "create" }}>
                    Buat Organisasi Baru
                  </Link>
                </Button>
              </div>
            ) : (
              <>
                <p className="mb-3 text-xs text-muted-foreground">
                  {results.data.total} organisasi ditemukan
                </p>
                <ul className="grid gap-3">
                  {results.data.items.map((organization) => {
                    const pending = summary.data.pendingJoinRequests.some(
                      (request) => request.organizationId === organization.id,
                    );
                    const member = summary.data.memberships.some(
                      (membership) =>
                        membership.organizationId === organization.id &&
                        membership.status === "active",
                    );
                    return (
                      <li
                        key={organization.id}
                        className="flex flex-col gap-4 rounded-xl border bg-card p-4 transition-colors hover:border-primary/40 sm:flex-row sm:items-center sm:justify-between sm:p-5"
                      >
                        <div className="min-w-0">
                          <p className="break-words font-semibold">{organization.name}</p>
                          <p className="mt-1 text-xs text-muted-foreground">{organization.type}</p>
                          {pending && (
                            <p className="mt-1 text-xs text-muted-foreground">
                              Permintaan Anda menunggu persetujuan
                            </p>
                          )}
                        </div>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={pending || member || busy !== null}
                          onClick={() => void submitJoin(organization.id, organization.name)}
                          className="self-start sm:self-auto"
                        >
                          {busy === organization.id
                            ? "Mengirim…"
                            : member
                              ? "Sudah menjadi anggota"
                              : pending
                                ? "Pengajuan terkirim"
                                : "Ajukan Keanggotaan"}
                        </Button>
                      </li>
                    );
                  })}
                </ul>
                <div className="mt-4 flex items-center justify-between gap-3 text-sm">
                  <span>
                    Halaman {page + 1} dari {Math.max(1, Math.ceil(results.data.total / 20))}
                  </span>
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={page === 0}
                      onClick={() => setPage(page - 1)}
                    >
                      Sebelumnya
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={(page + 1) * 20 >= results.data.total}
                      onClick={() => setPage(page + 1)}
                    >
                      Berikutnya
                    </Button>
                  </div>
                </div>
              </>
            )}
          </div>
          <p className="mt-5 text-xs text-muted-foreground">
            Sudah mengajukan keanggotaan?{" "}
            <Link
              to="/app/organization"
              search={{ mode: "requests" }}
              className="font-medium text-primary underline-offset-4 hover:underline"
            >
              Lihat status permintaan Anda
            </Link>
          </p>
        </>
      )}
      {error && (
        <p role="alert" className="mt-4 text-sm text-destructive">
          {error}
        </p>
      )}
      {message && (
        <p role="status" className="mt-4 text-sm">
          {message}
        </p>
      )}
    </section>
  );
}
