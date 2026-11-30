import type { ReactNode } from "react";
import { useRouterState } from "@tanstack/react-router";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

export function LoadingRegion({
  children,
  label = "Memuat konten…",
  className,
}: {
  children: ReactNode;
  label?: string;
  className?: string;
}) {
  return (
    <div className="min-w-0">
      <span role="status" className="sr-only">
        {label}
      </span>
      <div className={className} aria-busy="true" aria-label={label}>
        {children}
      </div>
    </div>
  );
}

function Heading() {
  return (
    <div className="space-y-3">
      <Skeleton className="h-8 w-64 max-w-full" />
      <Skeleton className="h-4 w-96 max-w-full" />
    </div>
  );
}

export function ContentSkeleton({
  label = "Memuat konten…",
  className,
}: {
  label?: string;
  className?: string;
}) {
  return (
    <LoadingRegion label={label} className={cn("space-y-4", className)}>
      <div className="space-y-3 py-4">
        <Skeleton className="h-5 w-3/5" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-5/6" />
        <Skeleton className="h-4 w-4/5" />
      </div>
    </LoadingRegion>
  );
}

export function TableSkeleton({
  toolbar = false,
  heading = false,
  rows = 6,
  columns = 5,
  cardsOnMobile = false,
  label = "Memuat daftar…",
}: {
  toolbar?: boolean;
  heading?: boolean;
  rows?: number;
  columns?: number;
  cardsOnMobile?: boolean;
  label?: string;
}) {
  return (
    <LoadingRegion label={label} className="space-y-6">
      {heading && <Heading />}
      {toolbar && (
        <div className="flex flex-wrap gap-3">
          <Skeleton className="h-11 w-64 max-w-full" />
          <Skeleton className="h-11 w-36" />
          <Skeleton className="h-11 w-36" />
        </div>
      )}
      {cardsOnMobile && (
        <div className="grid gap-3 md:hidden">
          {Array.from({ length: rows }, (_, i) => (
            <div key={i} className="space-y-3 rounded-md border bg-card p-4">
              <Skeleton className="h-5 w-4/5" />
              <Skeleton className="h-3 w-3/5" />
              <div className="flex gap-2">
                <Skeleton className="h-6 w-16" />
                <Skeleton className="h-6 w-24" />
                <Skeleton className="h-6 w-20" />
              </div>
              <Skeleton className="h-8 w-full" />
              <Skeleton className="h-11 w-24" />
            </div>
          ))}
        </div>
      )}
      <div
        className={cn(
          "overflow-hidden rounded-md border bg-card",
          cardsOnMobile && "hidden md:block",
        )}
      >
        <div
          className="hidden gap-6 border-b p-3 md:grid"
          style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
        >
          {Array.from({ length: columns }, (_, i) => (
            <Skeleton key={i} className="h-4 w-3/4" />
          ))}
        </div>
        {Array.from({ length: rows }, (_, i) => (
          <div key={i} className="grid gap-4 border-b p-3 last:border-0 md:gap-6">
            <div className="flex min-w-0 items-center gap-6">
              <div className="min-w-0 flex-1 space-y-2">
                <Skeleton className="h-4 w-4/5" />
                <Skeleton className="h-3 w-3/5" />
              </div>
              {Array.from({ length: columns - 1 }, (_, j) => (
                <Skeleton key={j} className="hidden h-4 min-w-0 flex-1 md:block" />
              ))}
            </div>
          </div>
        ))}
      </div>
    </LoadingRegion>
  );
}

export function DashboardSkeleton() {
  return (
    <LoadingRegion label="Memuat dashboard…" className="space-y-7">
      <Heading />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="space-y-4 rounded-md border bg-card p-5">
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-9 w-20" />
            <Skeleton className="h-3 w-1/2" />
          </div>
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        {[0, 1].map((i) => (
          <div key={i} className="space-y-6 rounded-md border bg-card p-5">
            <Skeleton className="h-5 w-48 max-w-full" />
            <Skeleton className="h-64 w-full" />
          </div>
        ))}
      </div>
    </LoadingRegion>
  );
}

export function MetricsSkeleton({ count = 4 }: { count?: number }) {
  return (
    <LoadingRegion label="Memuat ringkasan…">
      <div
        className={cn(
          "grid gap-3 sm:grid-cols-2",
          count === 3 ? "lg:grid-cols-3" : "lg:grid-cols-4",
        )}
      >
        {Array.from({ length: count }, (_, i) => (
          <div key={i} className="space-y-2 rounded-md border bg-card p-4">
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-8 w-16" />
          </div>
        ))}
      </div>
    </LoadingRegion>
  );
}

export function DetailSkeleton() {
  return (
    <LoadingRegion label="Memuat detail…" className="space-y-6">
      <Skeleton className="h-11 w-44" />
      <Heading />
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="space-y-6 rounded-md border bg-card p-5">
          <Skeleton className="h-5 w-40" />
          {Array.from({ length: 10 }, (_, i) => (
            <div key={i} className="grid grid-cols-2 gap-4">
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-4 w-full" />
            </div>
          ))}
        </div>
        <div className="space-y-5 rounded-md border bg-card p-5">
          <Skeleton className="h-5 w-48 max-w-full" />
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-11 w-40" />
        </div>
      </div>
    </LoadingRegion>
  );
}

export function FormSkeleton({ profile = false }: { profile?: boolean }) {
  return (
    <LoadingRegion label="Memuat formulir…" className="max-w-3xl space-y-6">
      <Heading />
      {profile && (
        <div className="flex items-center gap-4">
          <Skeleton className="size-20 shrink-0 rounded-full" />
          <Skeleton className="h-5 w-48 max-w-full" />
        </div>
      )}
      <div className="grid gap-5 sm:grid-cols-2">
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className="space-y-2">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-11 w-full" />
          </div>
        ))}
      </div>
      <Skeleton className="h-28 w-full" />
      <Skeleton className="h-11 w-40" />
    </LoadingRegion>
  );
}

export function SessionSkeleton() {
  return (
    <LoadingRegion label="Memeriksa sesi…" className="min-h-screen bg-background">
      <div
        aria-hidden="true"
        className="app-sidebar fixed inset-y-0 hidden border-r bg-card p-6 md:block"
      >
        <Skeleton className="mb-12 h-7 w-32" />
        {Array.from({ length: 7 }, (_, i) => (
          <Skeleton key={i} className="mb-5 h-8 w-full" />
        ))}
      </div>
      <div className="app-content">
        <div className="flex h-[76px] items-center justify-between border-b bg-card px-6">
          <Skeleton className="h-6 w-28" />
          <Skeleton className="size-9 rounded-full" />
        </div>
        <div className="mx-auto max-w-[1500px] space-y-6 px-4 py-7 md:px-8 md:py-8">
          <Heading />
          <Skeleton className="h-72 w-full" />
        </div>
      </div>
    </LoadingRegion>
  );
}

export function RouteSkeleton() {
  const path = useRouterState({ select: (state) => state.location.pathname });
  if (/\/assistant$/.test(path)) return <ContentSkeleton label="Memuat percakapan…" />;
  if (/\/(signin|signup|forgot-password|reset-password)(\/|$)/.test(path)) return <FormSkeleton />;
  if (/(\/new|\/edit|\/settings|\/onboarding)$/.test(path))
    return <FormSkeleton profile={path.endsWith("/settings")} />;
  if (/^\/(app|admin)\/?$/.test(path) || /\/(analytics|adoption|monitoring)$/.test(path))
    return <DashboardSkeleton />;
  if (/^\/(app|admin)\//.test(path)) {
    const parts = path.split("/").filter(Boolean);
    return parts.length > 2 ? <DetailSkeleton /> : <TableSkeleton heading toolbar />;
  }
  if (/^\/berita\/?$/.test(path))
    return (
      <LoadingRegion className="mx-auto max-w-7xl space-y-8 px-6 py-14">
        <Heading />
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="space-y-4">
              <Skeleton className="aspect-[16/11] w-full rounded-[22px]" />
              <Skeleton className="h-6 w-5/6" />
              <Skeleton className="h-16 w-full" />
            </div>
          ))}
        </div>
      </LoadingRegion>
    );
  return (
    <div className="mx-auto max-w-7xl px-6 py-14">
      <DetailSkeleton />
    </div>
  );
}

export function RefreshNotice({
  fetching,
  error,
  retry,
}: {
  fetching: boolean;
  error?: Error | null;
  retry: () => void;
}) {
  if (error)
    return (
      <p role="alert" className="my-3 text-xs text-destructive">
        Pembaruan gagal. Data terakhir tetap ditampilkan.{" "}
        <button type="button" onClick={retry} className="underline">
          Coba lagi
        </button>
      </p>
    );
  if (!fetching) return null;
  return (
    <span role="status" className="text-xs text-muted-foreground">
      Memperbarui…
    </span>
  );
}
