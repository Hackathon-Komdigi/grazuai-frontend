import { useRef, useState } from "react";
import { ChevronsUpDown, X } from "lucide-react";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

interface UseCaseMultiSelectProps {
  id: string;
  label: string;
  value: string[];
  options: string[];
  onChange: (values: string[]) => void;
  onCreateCustom: (name: string) => Promise<string>;
  required?: boolean;
  error?: string | undefined;
  loading?: boolean;
  loadError?: boolean;
  onRetry?: () => void;
}

const keyOf = (value: string) => value.trim().toLocaleLowerCase("id-ID");

export function UseCaseMultiSelect({
  id,
  label,
  value,
  options,
  onChange,
  onCreateCustom,
  required = true,
  error,
  loading,
  loadError,
  onRetry,
}: UseCaseMultiSelectProps) {
  const [open, setOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [customName, setCustomName] = useState("");
  const [customError, setCustomError] = useState("");
  const [saving, setSaving] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const customRef = useRef<HTMLInputElement>(null);
  const selected = new Set(value.map(keyOf));
  const available = [...new Set([...options, ...value])].filter(
    (option) => !selected.has(keyOf(option)),
  );

  const saveCustom = async () => {
    const name = customName.trim().replace(/\s+/g, " ");
    if (name.length < 2 || name.length > 120 || keyOf(name) === "lainnya") {
      setCustomError("Masukkan kategori sepanjang 2–120 karakter.");
      return;
    }
    if ([...options, ...value].some((option) => keyOf(option) === keyOf(name))) {
      setCustomError("Kategori ini sudah tersedia.");
      return;
    }
    setSaving(true);
    setCustomError("");
    try {
      const created = await onCreateCustom(name);
      onChange([...value, created]);
      setCustomName("");
      setCreating(false);
      setOpen(false);
    } catch (problem) {
      setCustomError(problem instanceof Error ? problem.message : "Kategori belum dapat disimpan.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <div
        className="flex min-h-9 flex-wrap items-center gap-1 rounded-md border bg-card px-2 py-1 text-sm focus-within:ring-2 focus-within:ring-ring aria-[invalid=true]:border-destructive"
        aria-invalid={Boolean(error)}
      >
        {value.map((item) => (
          <span
            key={keyOf(item)}
            className="inline-flex max-w-full items-center gap-1 rounded-sm bg-primary/10 px-2 py-0.5 text-xs text-foreground"
          >
            <span className="truncate">{item}</span>
            <button
              type="button"
              aria-label={`Hapus ${item}`}
              className="rounded-sm text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary"
              onClick={() => onChange(value.filter((choice) => keyOf(choice) !== keyOf(item)))}
            >
              <X className="size-3" aria-hidden />
            </button>
          </span>
        ))}
        <PopoverTrigger asChild>
          <button
            id={id}
            type="button"
            role="combobox"
            aria-label={label}
            aria-expanded={open}
            aria-required={required}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? `${id}-error` : undefined}
            className="flex min-h-7 min-w-28 flex-1 items-center justify-between gap-2 rounded-sm px-1 text-left text-sm text-muted-foreground focus-visible:outline-none"
            onKeyDown={(event) => {
              if (event.key === "ArrowDown") {
                event.preventDefault();
                setOpen(true);
              }
            }}
          >
            <span>{value.length ? "Tambah pilihan" : "Pilih satu atau lebih"}</span>
            <ChevronsUpDown className="size-4 shrink-0" aria-hidden />
          </button>
        </PopoverTrigger>
      </div>
      {error && (
        <p id={`${id}-error`} className="mt-1 text-[11px] text-destructive">
          {error}
        </p>
      )}
      <PopoverContent
        align="start"
        className="w-[min(28rem,calc(100vw-2rem))] p-0"
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          (creating ? customRef : searchRef).current?.focus();
        }}
      >
        <Command>
          <CommandInput
            ref={searchRef}
            placeholder="Cari kategori..."
            aria-label={`Cari ${label.toLowerCase()}`}
          />
          <CommandList className="max-h-60">
            <CommandEmpty>{loading ? "Memuat pilihan…" : "Kategori tidak ditemukan"}</CommandEmpty>
            <CommandGroup>
              {available.map((option) => (
                <CommandItem
                  key={keyOf(option)}
                  value={option}
                  className="justify-start text-left"
                  onSelect={() => onChange([...value, option])}
                >
                  {option}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
        <div className="border-t p-2">
          {creating ? (
            <div className="space-y-2">
              <Input
                ref={customRef}
                value={customName}
                onChange={(event) => {
                  setCustomName(event.target.value);
                  setCustomError("");
                }}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    void saveCustom();
                  }
                }}
                placeholder="Nama kategori lainnya"
                aria-label="Nama kategori lainnya"
                className="h-9 text-sm"
              />
              {customError && (
                <p role="alert" className="text-xs text-destructive">
                  {customError}
                </p>
              )}
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={saving}
                  className="rounded-md bg-primary px-3 py-1.5 text-xs text-primary-foreground disabled:opacity-50"
                  onClick={() => void saveCustom()}
                >
                  Simpan
                </button>
                <button
                  type="button"
                  className="rounded-md px-3 py-1.5 text-xs hover:bg-muted"
                  onClick={() => {
                    setCreating(false);
                    setCustomError("");
                  }}
                >
                  Batal
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              className="w-full rounded-sm px-2 py-1.5 text-left text-sm text-primary hover:bg-muted focus-visible:outline-2 focus-visible:outline-primary"
              onClick={() => {
                setCreating(true);
                setTimeout(() => customRef.current?.focus(), 0);
              }}
            >
              + Lainnya
            </button>
          )}
          {loadError && (
            <p role="alert" className="mt-2 text-xs text-destructive">
              Pilihan belum dapat dimuat.{" "}
              <button type="button" className="underline" onClick={onRetry}>
                Coba lagi
              </button>
            </p>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
