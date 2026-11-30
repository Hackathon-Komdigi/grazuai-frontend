import { Suspense, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, Navigate, Outlet, useRouterState } from "@tanstack/react-router";
import { ChevronRight, Menu, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { Brand } from "./brand";
import { AssistantLauncher } from "./floating-chat";
import { navigationGroups, navigationItems } from "@/lib/grazu-navigation";
import { useGrazuSession } from "@/lib/grazu-api";
import { accountRole, canAccessRealRoute, connectedWorkspaceRoute } from "@/lib/real-access";
import { safeAuthReturn } from "@/lib/auth-return";
import { useQueryClient } from "@tanstack/react-query";
import { ProfileMenu } from "./profile-menu";
import { PolicySessionControls } from "./policy-session-controls";
import { RouteSkeleton, SessionSkeleton } from "./loading";
import { SOCIAL_LINKS } from "./site-footer";
import { MenuSearch } from "./menu-search";
import { NotificationCenter } from "./notification-center";
import { ThemeToggle } from "./theme-toggle";
import { LanguageSelector } from "./language-selector";
import { DashboardTour } from "./dashboard-tour";
import { sharedText } from "@/lib/shared-i18n";
import { getSettingsFor, useUserSettings } from "@/lib/user-settings";

const sidebarSocialNames = ["YouTube", "Facebook", "Instagram", "LinkedIn"];

export function AppShell() {
  const [collapsed, setCollapsed] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const session = useGrazuSession();
  const client = useQueryClient();
  const [expired, setExpired] = useState(false);
  useEffect(() => {
    const clear = () => {
      setExpired(true);
      client.clear();
    };
    window.addEventListener("grazu-session-expired", clear);
    return () => window.removeEventListener("grazu-session-expired", clear);
  }, [client]);
  const identity = !expired && session.authState === "authenticated" ? session.data : undefined;
  const settings = useUserSettings(identity?.user.id ?? "");
  const language = settings.preferences.language;
  useLayoutEffect(() => {
    document.documentElement.lang = identity
      ? getSettingsFor(identity.user.id).preferences.language
      : "id";
  }, [identity?.user.id, language]);
  const role = accountRole(identity);
  const anonymous = expired || session.authState === "anonymous";
  const can = (path: string) => canAccessRealRoute(identity, path);
  const visibleGroups = navigationGroups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => can(item.path)),
    }))
    .filter((group) => group.items.length > 0);
  const location = useRouterState({ select: (s) => s.location });
  const path = location.pathname.replace(/\/$/, "") || "/";
  const connectedPolicy = connectedWorkspaceRoute(path);
  const scopeKey = identity
    ? identity.user.id +
      JSON.stringify(identity.roles) +
      identity.permissions.slice().sort().join(",") +
      JSON.stringify(identity.organizations)
    : "public";
  const previousScope = useRef(scopeKey);
  useEffect(() => {
    if (previousScope.current !== scopeKey) {
      client.removeQueries({
        type: "inactive",
        predicate: (query) => query.queryKey[0] !== "grazu-session",
      });
      previousScope.current = scopeKey;
    }
  }, [scopeKey, client]);
  const current =
    navigationItems.find((item) => item.path === path) ??
    navigationItems.find(
      (item) => item.path !== "/app" && item.path !== "/admin" && path.startsWith(item.path + "/"),
    );
  function renderSidebarContent({ compact = false }: { compact?: boolean }) {
    return (
      <div className="flex h-full flex-col bg-card">
        <div className="flex h-[76px] shrink-0 items-center border-b px-6">
          <Brand compact={compact} language={language} />
        </div>
        <nav
          aria-label={sharedText(language, "Navigasi utama")}
          className="min-h-0 flex-1 overflow-y-auto px-3 py-5"
        >
          {visibleGroups.map((group) => (
            <div className="mb-5" key={group.label}>
              {!compact && (
                <h2 className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {sharedText(language, group.label)}
                </h2>
              )}
              {compact && <div className="mb-2 border-t" />}
              {group.items.map((item) => (
                <Link
                  key={item.path}
                  to={item.path}
                  activeOptions={{ exact: true }}
                  className="nav-item"
                  data-active={current?.path === item.path}
                  data-tour-path={item.path}
                  aria-current={current?.path === item.path ? "page" : undefined}
                  title={compact ? sharedText(language, item.title) : undefined}
                  onClick={() => setDrawer(false)}
                >
                  <item.icon size={17} strokeWidth={1.7} className="shrink-0" />
                  {!compact && <span>{sharedText(language, item.title)}</span>}
                </Link>
              ))}
            </div>
          ))}
        </nav>
        <div className="min-w-0 shrink-0 border-t bg-card px-4 py-3">
          {compact ? (
            <span
              className="mx-auto flex size-9 items-center justify-center rounded-full bg-primary/10 text-sm font-bold text-primary"
              title="GRAZU-AI"
              aria-label="GRAZU-AI"
            >
              G
            </span>
          ) : (
            <div className="min-w-0">
              <p className="text-sm font-bold tracking-wide text-foreground">
                GRAZU<span className="text-primary">-AI</span>
              </p>
              <p className="mt-1.5 break-words text-[11px] leading-4 text-muted-foreground">
                <a
                  href="mailto:mail@grazuai.com"
                  className="rounded-sm transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  mail@grazuai.com
                </a>{" "}
                <span aria-hidden="true">·</span>{" "}
                <a
                  href="tel:081901777719"
                  className="rounded-sm transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  081901777719
                </a>
              </p>
              <ul
                className="mt-3 flex items-center gap-2"
                aria-label={sharedText(language, "Media sosial")}
              >
                {sidebarSocialNames.map((name) => {
                  const social = SOCIAL_LINKS.find((entry) => entry.name === name);
                  if (!social) return null;
                  const Icon = social.icon;
                  return (
                    <li key={name}>
                      {social.url ? (
                        <a
                          href={social.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`${name} GRAZU-AI`}
                          className="flex size-9 items-center justify-center rounded-full border text-muted-foreground transition-colors hover:border-primary hover:bg-primary/5 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                        >
                          <Icon className="size-4" />
                        </a>
                      ) : (
                        <span
                          role="img"
                          aria-label={`${name} GRAZU-AI (${sharedText(language, "segera tersedia")})`}
                          title={`${name} — ${sharedText(language, "segera tersedia")}`}
                          className="flex size-9 items-center justify-center rounded-full border text-muted-foreground"
                        >
                          <Icon className="size-4" />
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>
      </div>
    );
  }
  if (!/^\/(app|admin)(\/|$)/.test(path)) return null;
  if (session.authState === "initializing") return <SessionSkeleton />;
  if (anonymous)
    return <Navigate to="/signin" search={{ returnTo: safeAuthReturn(location.href) }} replace />;
  if (session.authState === "error")
    return (
      <div role="alert" className="space-y-3 p-6">
        <p>{session.error?.message}</p>
        <Button onClick={() => void session.refetch()}>{sharedText(language, "Coba lagi")}</Button>
      </div>
    );
  return (
    <div className={collapsed ? "app-collapsed" : ""}>
      <aside className="app-sidebar fixed inset-y-0 left-0 z-30 hidden border-r md:block">
        {renderSidebarContent({ compact: collapsed })}
      </aside>
      <Sheet open={drawer} onOpenChange={setDrawer}>
        <SheetContent side="left" className="w-[280px] bg-card p-0">
          <SheetTitle className="sr-only">{sharedText(language, "Navigasi GRAZU-AI")}</SheetTitle>
          <SheetDescription className="sr-only">
            {sharedText(language, "Pilih halaman platform")}
          </SheetDescription>
          {renderSidebarContent({})}
        </SheetContent>
      </Sheet>
      <div className="app-content min-h-screen">
        <header className="sticky top-0 z-20 grid h-[76px] grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-2 border-b bg-card px-3 md:grid-cols-[minmax(0,1fr)_auto_minmax(184px,1fr)] md:px-6">
          <div className="flex min-w-0 items-center gap-2">
            <Button
              variant="ghost"
              size="icon"
              className="hidden shrink-0 md:inline-flex"
              onClick={() => setCollapsed(!collapsed)}
              title={sharedText(language, collapsed ? "Perluas navigasi" : "Ciutkan navigasi")}
              aria-label={sharedText(language, collapsed ? "Perluas navigasi" : "Ciutkan navigasi")}
            >
              {collapsed ? <PanelLeftOpen /> : <PanelLeftClose />}
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="md:hidden"
              aria-label={sharedText(language, "Buka navigasi")}
              onClick={() => setDrawer(true)}
            >
              <Menu />
            </Button>
            <div className="hidden min-w-0 items-center gap-2 text-xs lg:flex">
              <span className="hidden text-muted-foreground sm:inline">Platform</span>
              <ChevronRight size={13} className="hidden text-muted-foreground sm:block" />
              <span className="truncate font-medium">
                {sharedText(language, current?.title || "Dashboard")}
              </span>
            </div>
          </div>
          <MenuSearch key={path} session={identity} language={language} />
          <div className="flex items-center justify-self-end gap-1">
            {identity && <LanguageSelector userId={identity.user.id} />}
            {identity && <ThemeToggle userId={identity.user.id} language={language} />}
            {identity && <NotificationCenter language={language} />}
            {identity ? <ProfileMenu language={language} /> : <PolicySessionControls />}
          </div>
        </header>
        <main className="mx-auto max-w-[1500px] px-4 py-7 md:px-8 md:py-8">
          <Suspense fallback={<RouteSkeleton />}>
            {!can(path) ? (
              anonymous ? (
                <Navigate
                  to="/signin"
                  search={{ returnTo: safeAuthReturn(location.href) }}
                  replace
                />
              ) : (
                <p role="alert">
                  {sharedText(
                    language,
                    "Akses ditolak (403). Akun Anda tidak memiliki izin untuk modul ini.",
                  )}
                </p>
              )
            ) : path === "/app" || connectedPolicy ? (
              <Outlet key={scopeKey} />
            ) : role === "superadmin" ? (
              <div key={scopeKey}>
                <p role="note" className="mb-5 rounded-md border p-3 text-sm">
                  {sharedText(
                    language,
                    "Modul ini masih menggunakan data contoh dan operasi lokal. Backend domain belum terhubung; perubahan di sini tidak mengubah data layanan nyata.",
                  )}
                </p>
                <Outlet />
              </div>
            ) : (
              <section key={scopeKey} className="space-y-4">
                <h1 data-tour="dashboard-welcome" className="text-xl font-semibold">
                  {identity?.user.displayName ?? sharedText(language, "Akun GRAZU-AI")}
                </h1>
                <p>{identity?.user.email}</p>
                <p>
                  {sharedText(language, "Organisasi Anda:")}{" "}
                  {identity?.organizations?.map((org) => org.name).join(", ") ||
                    sharedText(language, "Belum ada keanggotaan aktif.")}
                </p>
                <p className="text-sm text-muted-foreground">
                  {language === "en" ? "Module" : "Modul"}{" "}
                  {sharedText(language, current?.title ?? "ini")}{" "}
                  {sharedText(
                    language,
                    "belum terhubung ke data organisasi atau penugasan Anda. Data contoh organisasi lain tidak ditampilkan.",
                  )}
                </p>
                <Link to="/app/policy" className="underline">
                  {sharedText(language, "Buka Regulasi & Pedoman")}
                </Link>
              </section>
            )}
          </Suspense>
        </main>
        <footer className="mx-4 flex flex-wrap justify-between gap-2 border-t pt-5 pb-20 md:pb-5 text-[10px] text-muted-foreground md:mx-8">
          <span>{sharedText(language, "© 2026 GRAZU-AI. Seluruh hak cipta dilindungi.")}</span>
          <span>{sharedText(language, "Tata kelola AI yang bertanggung jawab.")}</span>
        </footer>
        {identity && <AssistantLauncher key={scopeKey} />}
        {identity && path === "/app" && (
          <DashboardTour session={identity} drawerOpen={drawer} setDrawerOpen={setDrawer} />
        )}
      </div>
    </div>
  );
}
