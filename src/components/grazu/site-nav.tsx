import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Menu, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Brand } from "@/components/grazu/brand";

function useScrolled(threshold = 8) {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const update = () => setScrolled(window.scrollY > threshold);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, [threshold]);
  return scrolled;
}

const linkClass = "text-muted-foreground hover:text-primary";
const active = { className: "font-medium text-primary" };

export function SiteNav({ home = false }: { home?: boolean }) {
  const scrolled = useScrolled();
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className={`home-nav ${!home || scrolled ? "is-scrolled" : ""}`}>
      <nav
        aria-label="Navigasi utama"
        className="mx-auto grid h-20 max-w-7xl grid-cols-[minmax(0,1fr)_auto] items-center gap-4 px-6 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] lg:px-12"
      >
        <div className="justify-self-start">
          <Brand />
        </div>
        <div className="hidden items-center gap-8 whitespace-nowrap text-sm lg:flex">
          <Link to="/" className={linkClass} activeOptions={{ exact: true }} activeProps={active}>
            Beranda
          </Link>
          <Link to="/" hash="tentang" className={linkClass}>
            Tentang Platform
          </Link>
          <Link to="/explore" className={linkClass} activeProps={active}>
            Eksplorasi
          </Link>
          <Link to="/" hash="berita-informasi" className={linkClass}>
            Berita & Informasi
          </Link>
        </div>
        <div className="flex items-center justify-self-end gap-3">
          <Button
            asChild
            className="hidden whitespace-nowrap bg-primary text-primary-foreground shadow-none hover:bg-primary/90 sm:inline-flex"
          >
            <Link to="/signin">Mulai Menggunakan GrazuAI</Link>
          </Button>
          <button
            type="button"
            aria-label={menuOpen ? "Tutup menu" : "Buka menu"}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((open) => !open)}
            className="grid h-10 w-10 place-items-center rounded-md border border-primary/30 bg-card text-primary lg:hidden"
          >
            {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </nav>
      {menuOpen && (
        <div className="border-t bg-card shadow-md lg:hidden">
          <div
            className="mx-auto flex max-w-7xl flex-col px-6 py-2 text-sm"
            onClick={() => setMenuOpen(false)}
          >
            <Link
              to="/"
              className="py-3 text-muted-foreground"
              activeOptions={{ exact: true }}
              activeProps={active}
            >
              Beranda
            </Link>
            <Link to="/" hash="tentang" className="py-3 text-muted-foreground">
              Tentang Platform
            </Link>
            <Link to="/explore" className="py-3 text-muted-foreground" activeProps={active}>
              Eksplorasi
            </Link>
            <Link to="/" hash="berita-informasi" className="py-3 text-muted-foreground">
              Berita & Informasi
            </Link>
            <Link to="/signin" className="py-3 font-medium text-primary sm:hidden">
              Mulai Menggunakan GrazuAI
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
