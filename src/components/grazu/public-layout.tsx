import type { ReactNode } from "react";
import { Brand } from "@/components/grazu/brand";
import { SiteNav } from "@/components/grazu/site-nav";

export function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-card">
      <SiteNav />
      <main className="mx-auto max-w-7xl px-6 pb-12 pt-32 lg:px-12">{children}</main>
      <footer className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-5 border-t px-6 py-7 lg:px-12">
        <Brand />
        <p className="text-xs text-muted-foreground">
          © 2026 GRAZU-AI. Seluruh hak cipta dilindungi.
        </p>
      </footer>
    </div>
  );
}
