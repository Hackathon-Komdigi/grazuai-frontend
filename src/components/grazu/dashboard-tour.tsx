import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { navigationItems } from "@/lib/grazu-navigation";
import { canAccessRealRoute } from "@/lib/real-access";
import type { GrazuSession } from "@/lib/grazu-api";
import { endDashboardTour, getDashboardTourStatus } from "@/lib/dashboard-tour";

type TourStep = { title: string; description: string; path?: string; welcome?: boolean };
type Spotlight = { top: number; left: number; width: number; height: number };

const features = [
  [
    "/app",
    "Dashboard",
    "Pantau ringkasan informasi, aktivitas, dan layanan utama yang tersedia untuk akun Anda.",
  ],
  [
    "/app/organization",
    "Organisasi Saya",
    "Buat organisasi baru, ajukan keanggotaan, dan kelola informasi organisasi sesuai hak akses Anda.",
  ],
  [
    "/app/use-cases",
    "Registrasi Use Case",
    "Daftarkan produk atau use case AI organisasi melalui formulir pendaftaran yang tersedia.",
  ],
  [
    "/app/risk",
    "Penilaian Risiko",
    "Kenali dan evaluasi potensi risiko penerapan AI melalui fitur penilaian risiko.",
  ],
  [
    "/app/ethics",
    "Etika AI",
    "Pelajari dan lakukan asesmen prinsip etika dalam pengembangan serta penggunaan AI.",
  ],
  [
    "/app/policy",
    "Regulasi & Pedoman",
    "Temukan dokumen regulasi, kebijakan, dan pedoman yang relevan dengan tata kelola AI.",
  ],
  [
    "/app/assistant",
    "GRAZU AI Assistant",
    "Gunakan asisten AI untuk bertanya tentang AI, regulasi, dan layanan GRAZU-AI.",
  ],
] as const;

export function availableDashboardTourSteps(session: GrazuSession): TourStep[] {
  const steps: TourStep[] = [
    {
      title: "Selamat Datang di GRAZU-AI!",
      description:
        "Mari kenali fitur utama GRAZU-AI untuk membantu pengelolaan dan penerapan kecerdasan artifisial yang bertanggung jawab.",
      welcome: true,
    },
  ];
  for (const [path, title, description] of features) {
    if (navigationItems.some((item) => item.path === path) && canAccessRealRoute(session, path))
      steps.push({ path, title, description });
  }
  steps.push({
    title: "Anda Siap Menggunakan GRAZU-AI!",
    description:
      "Panduan selesai. Anda dapat mulai menjelajahi fitur GRAZU-AI sesuai kebutuhan dan hak akses akun Anda.",
  });
  return steps;
}

function visibleTarget(step: TourStep): HTMLElement | null {
  if (step.welcome) return document.querySelector<HTMLElement>('[data-tour="dashboard-welcome"]');
  if (!step.path) return null;
  return (
    [...document.querySelectorAll<HTMLElement>("[data-tour-path]")].find(
      (element) => element.dataset["tourPath"] === step.path && element.getClientRects().length > 0,
    ) ?? null
  );
}

function cardPosition(rect: Spotlight | null) {
  const width = Math.min(360, window.innerWidth - 32);
  if (window.innerWidth < 640) return { left: 16, bottom: 16, width };
  if (!rect)
    return { left: (window.innerWidth - width) / 2, top: (window.innerHeight - 240) / 2, width };
  const gap = 18;
  const beside = Math.max(16, Math.min(rect.top, window.innerHeight - 280));
  if (rect.left + rect.width + width + gap <= window.innerWidth - 16)
    return { left: rect.left + rect.width + gap, top: beside, width };
  if (rect.left - width - gap >= 16) return { left: rect.left - width - gap, top: beside, width };
  const left = Math.max(16, Math.min(rect.left, window.innerWidth - width - 16));
  if (rect.top + rect.height + gap + 240 <= window.innerHeight - 16)
    return { left, top: rect.top + rect.height + gap, width };
  return { left, top: Math.max(16, rect.top - 240 - gap), width };
}

export function DashboardTour({
  session,
  drawerOpen,
  setDrawerOpen,
}: {
  session: GrazuSession;
  drawerOpen: boolean;
  setDrawerOpen: (open: boolean) => void;
}) {
  const queryClient = useQueryClient();
  const status = useQuery({
    queryKey: ["dashboard-tour", session.user.id],
    queryFn: getDashboardTourStatus,
    retry: 1,
  });
  const steps = useMemo(() => availableDashboardTourSteps(session), [session]);
  const [index, setIndex] = useState(0);
  const [closed, setClosed] = useState(false);
  const [spotlight, setSpotlight] = useState<Spotlight | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [confirmSkip, setConfirmSkip] = useState(false);
  const card = useRef<HTMLDivElement>(null);
  const originalFocus = useRef<HTMLElement | null>(null);
  const originalScroll = useRef<number | null>(null);
  const originalNavScroll = useRef<number | null>(null);
  const active = status.data?.eligible === true && !closed;
  const step = steps[index];

  useEffect(() => {
    if (!active || originalScroll.current !== null) return;
    originalFocus.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    originalScroll.current = window.scrollY;
    originalNavScroll.current =
      document.querySelector<HTMLElement>(".app-sidebar nav")?.scrollTop ?? 0;
  }, [active]);

  useLayoutEffect(() => {
    if (!active || !step) return;
    const mobile = window.matchMedia("(max-width: 767px)").matches;
    if (step.path && mobile && !drawerOpen) {
      setDrawerOpen(true);
      return;
    }
    if ((!step.path || step.welcome) && drawerOpen) setDrawerOpen(false);
    let frame = 0;
    let attempts = 0;
    const measure = () => {
      const target = visibleTarget(step);
      if (step.path && !target) {
        if (attempts++ < 6) frame = requestAnimationFrame(measure);
        else setIndex((current) => Math.min(current + 1, steps.length - 1));
        return;
      }
      if (target) {
        const boundsBeforeScroll = target.getBoundingClientRect();
        const mobileBottomPanel =
          window.innerWidth < 640 && boundsBeforeScroll.bottom > window.innerHeight - 260;
        target.scrollIntoView({
          block: mobileBottomPanel ? "start" : "nearest",
          inline: "nearest",
          behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
            ? "auto"
            : "smooth",
        });
        const bounds = target.getBoundingClientRect();
        const pad = 6;
        setSpotlight({
          top: Math.max(0, bounds.top - pad),
          left: Math.max(0, bounds.left - pad),
          width: bounds.width + pad * 2,
          height: bounds.height + pad * 2,
        });
      } else setSpotlight(null);
    };
    frame = requestAnimationFrame(measure);
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    };
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
    };
  }, [active, step, drawerOpen, setDrawerOpen, steps]);

  useEffect(() => {
    if (!active) return;
    card.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setConfirmSkip(true);
        return;
      }
      if (event.key !== "Tab") return;
      const buttons = [
        ...(card.current?.querySelectorAll<HTMLButtonElement>("button:not(:disabled)") ?? []),
      ];
      if (!buttons.length) return;
      const first = buttons[0]!,
        last = buttons[buttons.length - 1]!;
      if (
        event.shiftKey &&
        (document.activeElement === first || document.activeElement === card.current)
      ) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      } else if (!card.current?.contains(document.activeElement)) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown, true);
    return () => document.removeEventListener("keydown", onKeyDown, true);
  }, [active, index, confirmSkip]);

  function close() {
    setClosed(true);
    setDrawerOpen(false);
    if (originalScroll.current !== null)
      window.scrollTo({ top: originalScroll.current, behavior: "auto" });
    const nav = document.querySelector<HTMLElement>(".app-sidebar nav");
    if (nav && originalNavScroll.current !== null) nav.scrollTop = originalNavScroll.current;
    originalFocus.current?.focus();
  }

  async function finish(next: "completed" | "skipped") {
    setSaving(true);
    setError("");
    try {
      const updated = await endDashboardTour(next);
      if (updated.status !== next || updated.eligible)
        throw new Error("Status tutorial belum tersimpan. Coba lagi.");
      queryClient.setQueryData(["dashboard-tour", session.user.id], updated);
      close();
    } catch {
      setError("Status tutorial belum dapat disimpan. Periksa koneksi dan coba lagi.");
    } finally {
      setSaving(false);
    }
  }

  if (status.isError)
    return (
      <div
        role="alert"
        className="fixed bottom-4 right-4 z-[80] max-w-xs rounded-lg border bg-card p-4 text-sm shadow-lg"
      >
        Panduan belum dapat dimuat.
        <Button size="sm" variant="outline" className="mt-2" onClick={() => void status.refetch()}>
          Coba lagi
        </Button>
      </div>
    );
  if (!active || !step) return null;
  const rect = spotlight;
  const backdrop =
    "fixed z-[70] bg-black/70 transition-all duration-200 motion-reduce:transition-none";
  const height = window.innerHeight,
    width = window.innerWidth;
  return createPortal(
    <>
      {!rect ? (
        <div className={`${backdrop} inset-0`} />
      ) : (
        <>
          <div className={backdrop} style={{ left: 0, top: 0, width, height: rect.top }} />
          <div
            className={backdrop}
            style={{ left: 0, top: rect.top, width: rect.left, height: rect.height }}
          />
          <div
            className={backdrop}
            style={{
              left: rect.left + rect.width,
              top: rect.top,
              width: Math.max(0, width - rect.left - rect.width),
              height: rect.height,
            }}
          />
          <div
            className={backdrop}
            style={{
              left: 0,
              top: rect.top + rect.height,
              width,
              height: Math.max(0, height - rect.top - rect.height),
            }}
          />
          <div
            className="pointer-events-auto fixed z-[71] rounded-lg border-2 border-primary shadow-[0_0_0_3px_rgba(255,255,255,0.5)] transition-all duration-200 motion-reduce:transition-none"
            style={rect}
          />
        </>
      )}
      <div
        ref={card}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="dashboard-tour-title"
        aria-describedby="dashboard-tour-description"
        className="fixed z-[80] max-h-[min(420px,calc(100vh-2rem))] overflow-y-auto rounded-xl border bg-card p-5 text-card-foreground shadow-2xl outline-none ring-1 ring-border motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-95"
        style={cardPosition(rect)}
      >
        <p aria-live="polite" className="text-xs font-semibold text-primary">
          {index + 1} dari {steps.length}
        </p>
        <h2 id="dashboard-tour-title" className="mt-2 text-lg font-semibold leading-snug">
          {step.title}
        </h2>
        <p id="dashboard-tour-description" className="mt-2 text-sm leading-6 text-muted-foreground">
          {step.description}
        </p>
        {error && (
          <p role="alert" className="mt-3 text-sm text-destructive">
            {error}
          </p>
        )}
        {saving && (
          <p role="status" className="mt-3 text-sm text-muted-foreground">
            Menyimpan status tutorial…
          </p>
        )}
        {confirmSkip ? (
          <div className="mt-5 space-y-3">
            <p className="text-sm">Lewati tutorial ini? Panduan tidak akan tampil otomatis lagi.</p>
            <div className="flex justify-end gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={saving}
                onClick={() => setConfirmSkip(false)}
              >
                Batal
              </Button>
              <Button size="sm" disabled={saving} onClick={() => void finish("skipped")}>
                Ya, lewati
              </Button>
            </div>
          </div>
        ) : (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
            <Button
              variant="ghost"
              size="sm"
              disabled={saving}
              onClick={() => void finish("skipped")}
            >
              Lewati Tutorial
            </Button>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={index === 0 || saving}
                onClick={() => {
                  setError("");
                  setIndex(index - 1);
                }}
              >
                Sebelumnya
              </Button>
              <Button
                size="sm"
                disabled={saving}
                onClick={() => {
                  if (index === steps.length - 1) void finish("completed");
                  else {
                    setError("");
                    setIndex(index + 1);
                  }
                }}
              >
                {index === steps.length - 1 ? "Selesai" : "Selanjutnya"}
              </Button>
            </div>
          </div>
        )}
      </div>
    </>,
    document.body,
  );
}
