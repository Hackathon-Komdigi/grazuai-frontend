import { useRef, useState, type KeyboardEvent } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Search, X } from "lucide-react";
import { Popover, PopoverAnchor, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { searchMenus } from "@/lib/menu-search";
import type { GrazuSession } from "@/lib/grazu-api";
import { sharedText } from "@/lib/shared-i18n";
import type { LanguageSetting } from "@/lib/user-settings";

export function MenuSearch({
  session,
  language = "id",
}: {
  session: GrazuSession | undefined;
  language?: LanguageSetting;
}) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const desktopInput = useRef<HTMLInputElement>(null);
  const mobileInput = useRef<HTMLInputElement>(null);
  const results = searchMenus(session, query, language);
  const activeResult = results[active];

  function clear() {
    setQuery("");
    setActive(0);
    desktopInput.current?.focus();
    mobileInput.current?.focus();
  }
  function select(path: (typeof results)[number]["path"]) {
    setOpen(false);
    setQuery("");
    setActive(0);
    void navigate({ to: path });
  }
  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape") {
      setOpen(false);
      event.currentTarget.blur();
      return;
    }
    if (!open || results.length === 0) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActive((index) => (index + 1) % results.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((index) => (index - 1 + results.length) % results.length);
    } else if (event.key === "Enter" && activeResult) {
      event.preventDefault();
      select(activeResult.path);
    }
  }
  function updateQuery(value: string) {
    setQuery(value);
    setActive(0);
    if (value.trim()) setOpen(true);
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverAnchor asChild>
        <div>
          <div className="hidden h-10 w-48 min-w-0 items-center gap-2 rounded-md border bg-background px-3 text-muted-foreground transition-colors focus-within:border-primary/60 focus-within:ring-2 focus-within:ring-primary/20 sm:flex lg:w-[min(35vw,420px)] xl:w-[440px]">
            <Search className="size-4 shrink-0" aria-hidden="true" />
            <input
              ref={desktopInput}
              type="search"
              role="combobox"
              aria-label={sharedText(language, "Cari menu atau fitur")}
              aria-autocomplete="list"
              aria-expanded={open}
              aria-controls="menu-search-results"
              aria-activedescendant={
                open && activeResult ? `menu-search-result-${active}` : undefined
              }
              autoComplete="off"
              value={query}
              onChange={(event) => updateQuery(event.target.value)}
              onFocus={() => {
                if (query.trim()) setOpen(true);
              }}
              onKeyDown={onKeyDown}
              placeholder={sharedText(language, "Cari menu atau fitur...")}
              className="min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground [&::-webkit-search-cancel-button]:hidden"
            />
            {query && (
              <button
                type="button"
                aria-label={sharedText(language, "Bersihkan pencarian")}
                onClick={clear}
                className="flex size-6 shrink-0 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <X className="size-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
          <PopoverTrigger asChild>
            <button
              type="button"
              aria-label={sharedText(language, "Cari menu atau fitur")}
              aria-expanded={open}
              className="flex size-10 items-center justify-center rounded-md border bg-background text-muted-foreground transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:hidden"
            >
              <Search className="size-4" aria-hidden="true" />
            </button>
          </PopoverTrigger>
        </div>
      </PopoverAnchor>
      <PopoverContent
        align="center"
        sideOffset={8}
        className="w-[min(440px,calc(100vw-2rem))] p-1"
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          if (window.matchMedia("(max-width: 639px)").matches) mobileInput.current?.focus();
        }}
        onCloseAutoFocus={(event) => event.preventDefault()}
      >
        <div className="flex h-11 items-center gap-2 border-b px-3 text-muted-foreground sm:hidden">
          <Search className="size-4 shrink-0" aria-hidden="true" />
          <input
            ref={mobileInput}
            type="search"
            role="combobox"
            aria-label={sharedText(language, "Cari menu atau fitur")}
            aria-autocomplete="list"
            aria-expanded={open}
            aria-controls="menu-search-results"
            aria-activedescendant={activeResult ? `menu-search-result-${active}` : undefined}
            autoComplete="off"
            value={query}
            onChange={(event) => updateQuery(event.target.value)}
            onKeyDown={onKeyDown}
            placeholder={sharedText(language, "Cari menu atau fitur...")}
            className="min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground [&::-webkit-search-cancel-button]:hidden"
          />
          {query && (
            <button
              type="button"
              aria-label={sharedText(language, "Bersihkan pencarian")}
              onClick={clear}
              className="flex size-6 shrink-0 items-center justify-center rounded hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <X className="size-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
        <div
          id="menu-search-results"
          role="listbox"
          aria-label={sharedText(language, "Hasil pencarian menu")}
          className="max-h-[min(360px,60vh)] overflow-y-auto"
        >
          {!query.trim() ? (
            <p className="px-4 py-5 text-center text-sm text-muted-foreground">
              {sharedText(language, "Ketik nama menu atau fitur untuk mulai mencari.")}
            </p>
          ) : results.length === 0 ? (
            <p className="px-4 py-5 text-center text-sm text-muted-foreground">
              {sharedText(language, "Tidak ada menu yang sesuai.")}
            </p>
          ) : (
            results.map((item, index) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.path}
                  id={`menu-search-result-${index}`}
                  type="button"
                  role="option"
                  aria-selected={index === active}
                  onMouseEnter={() => setActive(index)}
                  onClick={() => select(item.path)}
                  className={`flex w-full items-start gap-3 rounded-md px-3 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${index === active ? "bg-accent text-accent-foreground" : "hover:bg-muted"}`}
                >
                  <Icon className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                  <span className="min-w-0">
                    <span className="block text-sm font-medium">{item.title}</span>
                    <span className="mt-0.5 block text-xs leading-5 text-muted-foreground">
                      {item.description}
                    </span>
                  </span>
                </button>
              );
            })
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
