import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, ChevronsUpDown, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Command,
  CommandEmpty,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { getRegencies, provinceList } from "@/lib/regions";
import {
  addOrganizationOption,
  organizationOptions,
  organizationRegionChildren,
  type OrganizationFormValues,
  type RegionOption,
} from "@/lib/organization-form-api";

function SearchableSelect({
  id,
  label,
  value,
  items,
  onSelect,
  disabled = false,
  loading = false,
  add,
  error,
  required = false,
}: {
  id: string;
  label: string;
  value: string;
  items: { key: string; name: string }[];
  onSelect: (item: { key: string; name: string }) => void;
  disabled?: boolean;
  loading?: boolean;
  add?: () => void;
  error?: string | undefined;
  required?: boolean;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>
        {label}
        {required ? " *" : ""}
      </Label>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            id={id}
            type="button"
            variant="outline"
            role="combobox"
            aria-expanded={open}
            disabled={disabled || loading}
            className="w-full justify-between text-left font-normal"
          >
            <span className="truncate">
              {value || (loading ? "Memuat…" : `Pilih ${label.toLowerCase()}`)}
            </span>
            <ChevronsUpDown className="ml-2 size-4 shrink-0 opacity-60" />
          </Button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-[--radix-popover-trigger-width] min-w-64 p-0">
          <Command>
            <CommandInput placeholder={`Cari ${label.toLowerCase()}…`} />
            <CommandList>
              <CommandEmpty>Tidak ditemukan.</CommandEmpty>
              {items.map((item) => (
                <CommandItem
                  key={item.key}
                  value={`${item.name} ${item.key}`}
                  onSelect={() => {
                    onSelect(item);
                    setOpen(false);
                  }}
                >
                  <Check
                    className={`mr-2 size-4 ${value === item.name ? "opacity-100" : "opacity-0"}`}
                  />
                  {item.name}
                </CommandItem>
              ))}
            </CommandList>
            {add && (
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  add();
                }}
                className="flex w-full items-center gap-2 border-t px-3 py-2.5 text-left text-sm font-medium text-primary hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Plus className="size-4" /> Lainya
              </button>
            )}
          </Command>
        </PopoverContent>
      </Popover>
      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

function CatalogSelect({
  kind,
  label,
  value,
  onChange,
  required = false,
}: {
  kind: "type" | "sector";
  label: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
}) {
  const client = useQueryClient();
  const options = useQuery({
    queryKey: ["organization-options", kind],
    queryFn: ({ signal }) => organizationOptions(kind, signal),
    retry: false,
  });
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function create() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const created = await addOrganizationOption(kind, name.trim());
      await client.invalidateQueries({ queryKey: ["organization-options", kind] });
      onChange(created.name);
      setAdding(false);
      setName("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Opsi belum dapat dibuat.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <SearchableSelect
        id={`org-form-${kind}`}
        label={label}
        required={required}
        value={value}
        items={options.data?.items.map((item) => ({ key: item.id, name: item.name })) ?? []}
        onSelect={(item) => onChange(item.name)}
        loading={options.isPending}
        add={() => setAdding(true)}
        error={
          options.isError
            ? "Pilihan belum dapat dimuat. Coba lagi setelah koneksi pulih."
            : undefined
        }
      />
      {options.isError && (
        <Button type="button" variant="link" size="sm" onClick={() => void options.refetch()}>
          Muat ulang {label.toLowerCase()}
        </Button>
      )}
      <Dialog open={adding} onOpenChange={setAdding}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Tambah {label}</DialogTitle>
            <DialogDescription>Nama baru tersedia untuk seluruh organisasi.</DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor={`org-form-new-${kind}`}>Nama {label.toLowerCase()}</Label>
            <Input
              id={`org-form-new-${kind}`}
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={120}
              autoFocus
            />
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setAdding(false)}>
              Batal
            </Button>
            <Button
              type="button"
              disabled={busy || name.trim().length < 2}
              onClick={() => void create()}
            >
              {busy ? "Menyimpan…" : "Simpan"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function OrganizationFormFields({
  value,
  onChange,
  legacyRegion = false,
}: {
  value: OrganizationFormValues;
  onChange: (value: OrganizationFormValues) => void;
  legacyRegion?: boolean;
}) {
  const set = (patch: Partial<OrganizationFormValues>) => onChange({ ...value, ...patch });
  const districtQuery = useQuery({
    queryKey: ["organization-districts", value.cityCode],
    enabled: Boolean(value.cityCode),
    queryFn: ({ signal }) => organizationRegionChildren("districts", value.cityCode!, signal),
    retry: false,
    staleTime: 3600_000,
  });
  const villageQuery = useQuery({
    queryKey: ["organization-villages", value.districtCode],
    enabled: Boolean(value.districtCode),
    queryFn: ({ signal }) => organizationRegionChildren("villages", value.districtCode!, signal),
    retry: false,
    staleTime: 3600_000,
  });
  const regionItems = (items: RegionOption[]) =>
    items.map((item) => ({ key: item.code, name: item.name }));
  const text = (
    key: "name" | "contactEmail" | "contactPhone" | "website",
    label: string,
    required = false,
    type = "text",
  ) => (
    <div className={`space-y-1.5 ${key === "website" || key === "name" ? "sm:col-span-2" : ""}`}>
      <Label htmlFor={`org-form-${key}`}>
        {label}
        {required ? " *" : ""}
      </Label>
      <Input
        id={`org-form-${key}`}
        type={type}
        value={value[key]}
        onChange={(event) => set({ [key]: event.target.value })}
        required={required}
        maxLength={
          key === "name" ? 200 : key === "contactPhone" ? 50 : key === "website" ? 300 : 320
        }
      />
    </div>
  );
  return (
    <div className="space-y-7">
      <fieldset className="space-y-4">
        <legend className="text-sm font-semibold">Informasi Utama</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          {text("name", "Nama Organisasi", true)}
          <CatalogSelect
            kind="type"
            label="Jenis Organisasi"
            required
            value={value.type}
            onChange={(type) => set({ type })}
          />
          <CatalogSelect
            kind="sector"
            label="Sektor"
            value={value.sector}
            onChange={(sector) => set({ sector })}
          />
        </div>
      </fieldset>
      <fieldset className="space-y-4">
        <legend className="text-sm font-semibold">Wilayah</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <SearchableSelect
            id="org-form-province"
            label="Provinsi"
            required
            value={value.province}
            items={regionItems(provinceList)}
            onSelect={(item) =>
              set({
                province: item.name,
                provinceCode: item.key,
                city: "",
                cityCode: null,
                district: "",
                districtCode: null,
                village: "",
                villageCode: null,
              })
            }
          />
          <SearchableSelect
            id="org-form-city"
            label="Kabupaten/Kota"
            required
            value={value.city}
            items={regionItems(value.provinceCode ? getRegencies(value.provinceCode) : [])}
            disabled={!value.provinceCode}
            onSelect={(item) =>
              set({
                city: item.name,
                cityCode: item.key,
                district: "",
                districtCode: null,
                village: "",
                villageCode: null,
              })
            }
          />
          <div>
            <SearchableSelect
              id="org-form-district"
              label="Kecamatan"
              required
              value={value.district}
              items={regionItems(districtQuery.data?.items ?? [])}
              disabled={!value.cityCode}
              loading={Boolean(value.cityCode) && districtQuery.isPending}
              onSelect={(item) =>
                set({ district: item.name, districtCode: item.key, village: "", villageCode: null })
              }
            />
            {districtQuery.isError && (
              <Button
                type="button"
                variant="link"
                size="sm"
                onClick={() => void districtQuery.refetch()}
              >
                Muat ulang kecamatan
              </Button>
            )}
          </div>
          <div>
            <SearchableSelect
              id="org-form-village"
              label="Kelurahan/Desa"
              required
              value={value.village}
              items={regionItems(villageQuery.data?.items ?? [])}
              disabled={!value.districtCode}
              loading={Boolean(value.districtCode) && villageQuery.isPending}
              onSelect={(item) => set({ village: item.name, villageCode: item.key })}
            />
            {villageQuery.isError && (
              <Button
                type="button"
                variant="link"
                size="sm"
                onClick={() => void villageQuery.refetch()}
              >
                Muat ulang kelurahan/desa
              </Button>
            )}
          </div>
        </div>
        {legacyRegion && (
          <p className="text-xs text-muted-foreground">
            Data wilayah lama yang belum lengkap tetap disimpan. Lengkapi seluruh tingkat wilayah
            saat memperbarui alamat.
          </p>
        )}
      </fieldset>
      <fieldset className="space-y-4">
        <legend className="text-sm font-semibold">Alamat & Kontak</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="org-form-address">Alamat Organisasi</Label>
            <Textarea
              id="org-form-address"
              rows={5}
              maxLength={2000}
              value={value.address}
              onChange={(event) => set({ address: event.target.value })}
              className="min-h-32 resize-y"
            />
            <p className="text-xs text-muted-foreground">
              Gunakan baris baru untuk rincian alamat. Teks disimpan tanpa HTML.
            </p>
          </div>
          {text("contactEmail", "Email Organisasi", false, "email")}
          {text("contactPhone", "Nomor Telepon", false, "tel")}
          {text("website", "Website", false, "url")}
        </div>
      </fieldset>
    </div>
  );
}
