import { useState } from "react";
import { Check, ChevronsUpDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Command,
  CommandInput,
  CommandList,
  CommandEmpty,
  CommandGroup,
  CommandItem,
} from "@/components/ui/command";
import { useOrganizations } from "@/lib/admin-orgs";

/** Options always come from the master; retained inactive links are readable, never new choices. */
export function OrganizationSelect({
  id,
  value,
  onChange,
  retainedId,
  error,
  required = true,
  disabled = false,
  options,
}: {
  id: string;
  value: string | null;
  onChange: (id: string) => void;
  retainedId?: string | null;
  error?: string | undefined;
  required?: boolean;
  disabled?: boolean;
  options?: { id: string; name: string; isActive: boolean }[] | undefined;
}) {
  const localOrganizations = useOrganizations();
  const organizations = options ?? localOrganizations;
  const [open, setOpen] = useState(false);
  const selected = organizations.find((o) => o.id === value);
  const eligible = organizations.filter((o) => o.isActive || o.id === retainedId);
  return (
    <Popover open={open && !disabled} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          id={id}
          variant="outline"
          role="combobox"
          aria-label="Nama organisasi"
          aria-expanded={open && !disabled}
          aria-required={required}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          disabled={disabled}
          className="w-full min-w-0 justify-between font-normal aria-[invalid=true]:border-destructive"
        >
          <span className="min-w-0 truncate">
            {selected
              ? `${selected.name}${selected.isActive ? "" : " (Nonaktif)"}`
              : value
                ? "Organisasi tidak ditemukan"
                : "Pilih organisasi"}
          </span>
          <ChevronsUpDown className="size-4 shrink-0 text-muted-foreground" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="w-[var(--radix-popover-trigger-width)] max-w-[calc(100vw-2rem)] p-0"
      >
        <Command>
          <CommandInput placeholder="Cari organisasi..." aria-label="Cari organisasi" />
          <CommandList className="max-h-60">
            <CommandEmpty>Organisasi tidak ditemukan</CommandEmpty>
            <CommandGroup>
              {eligible.map((o) => (
                <CommandItem
                  key={o.id}
                  value={o.id}
                  keywords={[o.name]}
                  onSelect={() => {
                    onChange(o.id);
                    setOpen(false);
                  }}
                >
                  <Check
                    aria-hidden
                    className={`size-4 shrink-0 ${o.id === value ? "opacity-100" : "opacity-0"}`}
                  />
                  <span className="min-w-0 break-words">
                    {o.name}
                    {!o.isActive && " (Nonaktif)"}
                  </span>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
