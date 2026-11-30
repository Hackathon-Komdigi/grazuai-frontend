import { Check, ChevronDown } from "lucide-react";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";

export const taxonomyControlClass =
  "flex min-h-10 min-w-0 w-full items-center rounded-md border border-input bg-white text-sm shadow-sm transition-colors hover:border-ring/50 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring dark:bg-background";

export type TaxonomyOption = { value: string; label: string; search?: string };

export function TaxonomyChevron() {
  return <ChevronDown className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />;
}

export function PolicyTaxonomyMenu({
  items,
  selected,
  onSelect,
  onCreate,
  searchPlaceholder,
  emptyMessage,
}: {
  items: TaxonomyOption[];
  selected: string[];
  onSelect: (value: string) => void;
  onCreate?: (() => void) | undefined;
  searchPlaceholder: string;
  emptyMessage: string;
}) {
  return (
    <Command className="text-left">
      <CommandInput className="text-left" placeholder={searchPlaceholder} />
      <CommandList className="max-h-64">
        <CommandEmpty>{emptyMessage}</CommandEmpty>
        <CommandGroup className="text-left">
          {items.map((item) => (
            <CommandItem
              key={item.value}
              value={`${item.label} ${item.search ?? ""}`}
              onSelect={() => onSelect(item.value)}
              className="w-full justify-start px-2 text-left"
            >
              <Check
                className={`size-4 shrink-0 ${selected.includes(item.value) ? "opacity-100" : "opacity-0"}`}
                aria-hidden="true"
              />
              <span className="min-w-0 truncate text-left">{item.label}</span>
            </CommandItem>
          ))}
        </CommandGroup>
        {onCreate && (
          <CommandGroup className="border-t text-left">
            <CommandItem
              value="tambah jenis kategori lainya"
              aria-label="+ Lainya"
              onSelect={onCreate}
              className="w-full justify-start px-2 text-left"
            >
              <span
                className="inline-flex size-4 shrink-0 items-center justify-center"
                aria-hidden="true"
              >
                +
              </span>
              <span>Lainya</span>
            </CommandItem>
          </CommandGroup>
        )}
      </CommandList>
    </Command>
  );
}
