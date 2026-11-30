import { useState } from "react";
import { Check, ChevronsUpDown, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  CATEGORY_NAME_MAX,
  newsCategoryActions,
  slugifyCategory,
  useNewsCategories,
} from "@/lib/news-categories";

export type CategorySource = {
  items: { id: string; name: string }[];
  add: (
    name: string,
    slug: string,
  ) =>
    | { ok: true; category: { name: string } }
    | { ok: false; errors: { name?: string; slug?: string } };
};

export function CategoryCombobox({
  id,
  value,
  onChange,
  invalid,
  source,
}: {
  id?: string;
  value: string;
  onChange: (name: string) => void;
  invalid?: boolean;
  /** Optional alternate category collection; defaults to the shared news categories. */
  source?: CategorySource;
}) {
  const newsCategories = useNewsCategories();
  const categories = source?.items ?? newsCategories;
  const addCategory = source?.add ?? newsCategoryActions.add;
  const [open, setOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [errors, setErrors] = useState<{ name?: string; slug?: string }>({});

  const startAdd = () => {
    setOpen(false);
    setName("");
    setSlug("");
    setSlugTouched(false);
    setErrors({});
    setAdding(true);
  };
  const save = () => {
    const r = addCategory(name, slug);
    if (!r.ok) {
      setErrors(r.errors);
      return;
    }
    onChange(r.category.name);
    setAdding(false);
    toast.success(`Kategori "${r.category.name}" ditambahkan.`);
  };

  return (
    <>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            id={id}
            type="button"
            variant="outline"
            role="combobox"
            aria-expanded={open}
            className={`mt-1.5 w-full justify-between font-normal ${invalid ? "border-destructive" : ""}`}
          >
            <span className={`truncate ${value ? "" : "text-muted-foreground"}`}>
              {value || "Pilih kategori"}
            </span>
            <ChevronsUpDown size={16} className="shrink-0 opacity-50" />
          </Button>
        </PopoverTrigger>
        <PopoverContent
          className="w-[var(--radix-popover-trigger-width)] p-0"
          align="start"
          collisionPadding={8}
        >
          <Command>
            <CommandInput placeholder="Cari kategori..." />
            <CommandList className="max-h-60">
              <CommandEmpty>Kategori tidak ditemukan.</CommandEmpty>
              <CommandGroup>
                {categories.map((c) => (
                  <CommandItem
                    key={c.id}
                    value={c.name}
                    onSelect={() => {
                      onChange(c.name);
                      setOpen(false);
                    }}
                  >
                    <Check size={16} className={c.name === value ? "opacity-100" : "opacity-0"} />
                    {c.name}
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
            <CommandSeparator />
            <div className="p-1">
              <Button
                type="button"
                variant="ghost"
                className="w-full justify-start text-primary hover:text-primary"
                onClick={startAdd}
              >
                <Plus size={16} /> Tambah Kategori
              </Button>
            </div>
          </Command>
        </PopoverContent>
      </Popover>

      <Dialog open={adding} onOpenChange={setAdding}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Tambah Kategori</DialogTitle>
          </DialogHeader>
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              save();
            }}
          >
            <div>
              <Label htmlFor="cat-name">Nama Kategori *</Label>
              <Input
                id="cat-name"
                className="mt-1.5"
                maxLength={CATEGORY_NAME_MAX + 20}
                value={name}
                autoFocus
                onChange={(e) => {
                  setName(e.target.value);
                  if (!slugTouched) setSlug(slugifyCategory(e.target.value));
                  setErrors({});
                }}
              />
              <p className="mt-1 text-xs text-muted-foreground">
                {name.trim().length}/{CATEGORY_NAME_MAX} karakter
              </p>
              {errors.name && (
                <p role="alert" className="mt-1 text-xs text-destructive">
                  {errors.name}
                </p>
              )}
            </div>
            <div>
              <Label htmlFor="cat-slug">Slug Kategori</Label>
              <Input
                id="cat-slug"
                className="mt-1.5"
                value={slug}
                onChange={(e) => {
                  setSlug(e.target.value);
                  setSlugTouched(true);
                  setErrors({});
                }}
              />
              {errors.slug && (
                <p role="alert" className="mt-1 text-xs text-destructive">
                  {errors.slug}
                </p>
              )}
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setAdding(false)}>
                Batal
              </Button>
              <Button type="submit">Simpan Kategori</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
