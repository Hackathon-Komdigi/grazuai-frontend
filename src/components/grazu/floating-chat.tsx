import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useNavigate, useRouterState } from "@tanstack/react-router";
import { MessageCircle, Minimize2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useGrazuSession } from "@/lib/grazu-api";
import { RegulatoryChat } from "./regulatory-chat";

export function AssistantLauncher({ publicStyle = false }: { publicStyle?: boolean }) {
  const [open, setOpen] = useState(false);
  const [morphed, setMorphed] = useState(false);
  const [closedWidth, setClosedWidth] = useState<number | null>(null);
  const [expanded, setExpanded] = useState(false);
  const launcher = useRef<HTMLButtonElement>(null);
  const closeTimer = useRef<number | null>(null);
  const session = useGrazuSession();
  const navigate = useNavigate();
  const onAssistantPage = useRouterState({
    select: (s) => s.location.pathname.startsWith("/app/assistant"),
  });
  const authenticated = session.authState === "authenticated";
  const guest = session.authState === "anonymous";
  const popupWidth = "min(420px, calc(100vw - 2rem))";
  useLayoutEffect(() => {
    const width = launcher.current?.getBoundingClientRect().width;
    if (width) setClosedWidth(width);
  }, [publicStyle, onAssistantPage]);
  useEffect(
    () => () => {
      if (closeTimer.current !== null) window.clearTimeout(closeTimer.current);
    },
    [],
  );
  function changeOpen(next: boolean) {
    if (closeTimer.current !== null) window.clearTimeout(closeTimer.current);
    closeTimer.current = null;
    if (next) {
      if (!morphed) {
        const width = launcher.current?.getBoundingClientRect().width;
        if (width) setClosedWidth(width);
      }
      setMorphed(true);
      setOpen(true);
    } else {
      setOpen(false);
      const delay = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 120;
      closeTimer.current = window.setTimeout(() => {
        setMorphed(false);
        closeTimer.current = null;
      }, delay);
    }
  }
  function restoreGuestPopup() {
    setExpanded(false);
    window.setTimeout(() => changeOpen(true), 300);
  }
  useEffect(() => {
    if (expanded && authenticated) {
      setExpanded(false);
      void navigate({ to: "/app/assistant", search: {} });
    }
  }, [expanded, authenticated, navigate]);
  function expand(conversationId: string | null) {
    if (authenticated) {
      changeOpen(false);
      void navigate({
        to: "/app/assistant",
        search: conversationId ? { conversation: conversationId } : {},
      });
    } else if (guest) {
      changeOpen(false);
      window.setTimeout(() => setExpanded(true), 100);
    }
  }
  if (onAssistantPage) return null;
  return (
    <div className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] right-4 z-40 md:right-6">
      <Popover open={open} onOpenChange={changeOpen}>
        <PopoverTrigger asChild>
          <Button
            ref={launcher}
            size={publicStyle ? "default" : "icon"}
            aria-label="Buka GRAZU AI Assistant"
            className={
              `justify-center overflow-hidden transition-[width,border-radius] ease-in-out motion-reduce:transition-none ${morphed ? "rounded-t-none rounded-b-lg" : "rounded-full"} ` +
              (publicStyle ? "h-11 px-5 shadow-lg" : "size-12 shadow-md")
            }
            style={{
              width: morphed ? popupWidth : closedWidth ? `${closedWidth}px` : undefined,
              transitionDuration: morphed ? "260ms" : "280ms",
            }}
          >
            <MessageCircle size={20} />
            {publicStyle && " Bantuan GRAZU AI"}
          </Button>
        </PopoverTrigger>
        <PopoverContent
          forceMount
          align="end"
          side="top"
          sideOffset={0}
          aria-label="GRAZU AI Assistant"
          className="assistant-morph-popup z-40 h-[min(620px,calc(100dvh-6rem-env(safe-area-inset-bottom)))] w-[min(420px,calc(100vw-2rem))] overflow-hidden rounded-lg rounded-b-none border-b-0 p-0 shadow-xl"
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            requestAnimationFrame(() => document.getElementById("popup-chat-message")?.focus());
          }}
        >
          {(open || morphed) && (
            <RegulatoryChat compact onClose={() => changeOpen(false)} onExpand={expand} />
          )}
        </PopoverContent>
      </Popover>
      {!authenticated && (
        <Dialog
          open={expanded}
          onOpenChange={(next) => (next ? setExpanded(true) : restoreGuestPopup())}
        >
          <DialogContent
            className="flex h-[min(90dvh,900px)] w-[calc(100vw-1rem)] max-w-[90vw] flex-col overflow-hidden p-0 sm:w-[88vw] [&>button:last-child]:hidden"
            aria-describedby="guest-chat-description"
          >
            <DialogTitle className="sr-only">GRAZU AI Assistant</DialogTitle>
            <DialogDescription id="guest-chat-description" className="sr-only">
              Percakapan tamu yang diperluas.
            </DialogDescription>
            <div className="flex shrink-0 justify-end gap-1 border-b px-3 py-1">
              <Button
                variant="ghost"
                size="icon"
                aria-label="Pulihkan chat kecil"
                onClick={restoreGuestPopup}
              >
                <Minimize2 size={16} />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Tutup chat"
                onClick={restoreGuestPopup}
              >
                <X size={16} />
              </Button>
            </div>
            <div className="min-h-0 flex-1">
              <RegulatoryChat compact onClose={restoreGuestPopup} />
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
