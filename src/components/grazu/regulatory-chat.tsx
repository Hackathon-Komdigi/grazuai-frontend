import { useEffect, useRef, useState, type FormEvent } from "react";
import { useNavigate } from "@tanstack/react-router";
import {
  SendHorizonal,
  Plus,
  X,
  Check,
  ChevronUp,
  ChevronDown,
  ChevronRight,
  Folder,
  Expand,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { grazuRequest, grazuStreamRequest, useGrazuScope, useGrazuSession } from "@/lib/grazu-api";
import {
  initialChatSuggestions,
  useConversations,
  type ChatResponse,
  type Conversation,
} from "@/lib/conversations";
import { ChatSources, RichChatText, visibleChatNotice } from "./chat-answer";
import {
  getChatScroll,
  rememberGuestSelection,
  setChatScroll,
  setChatViewState,
  useChatViewState,
} from "@/lib/chat-view-state";
import { ContentSkeleton } from "./loading";
type ChatProps = {
  compact?: boolean;
  onClose?: (() => void) | undefined;
  onExpand?: ((conversationId: string | null) => void) | undefined;
  requestedConversation?: string | undefined;
};
const provisionalResponse: ChatResponse = {
  answer: null,
  answerMode: "regulatory_rag",
  generationStatus: "pending",
  responderMode: "ai_bot",
  citations: [],
  evidence: [],
  notice: "",
  retrievalStatus: "",
  retrievalMode: "",
  contextLimited: false,
};
export function RegulatoryChat({
  compact = false,
  onClose,
  onExpand,
  requestedConversation,
}: ChatProps = {}) {
  const session = useGrazuSession();
  const version = useGrazuScope();
  const scope =
    session.authState === "authenticated" && session.data
      ? session.data.user.id +
        ":" +
        version +
        ":" +
        session.data.permissions.slice().sort().join(",")
      : "guest:" + version;
  if (session.authState === "initializing")
    return <ContentSkeleton label="Memeriksa sesi percakapan…" className="p-4" />;
  if (session.authState === "error")
    return (
      <div role="alert" className="p-4">
        <p>{session.error?.message}</p>
        <Button onClick={() => void session.refetch()}>Coba lagi</Button>
      </div>
    );
  return (
    <ChatSession
      key={scope}
      scope={scope}
      compact={compact}
      onClose={onClose}
      onExpand={onExpand}
      requestedConversation={requestedConversation}
    />
  );
}
function ChatSession({
  scope,
  compact,
  onClose,
  onExpand,
  requestedConversation,
}: ChatProps & { scope: string }) {
  const guest = scope.startsWith("guest:");
  const navigate = useNavigate();
  const chat = useConversations(scope, guest);
  const view = useChatViewState(scope);
  const composer = useRef<HTMLTextAreaElement>(null);
  const composing = useRef(false);
  const message = view.draft;
  const setMessage = (draft: string) => setChatViewState(scope, { draft });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [pending, setPending] = useState<{ text: string; requestId: string } | null>(null);
  const [stage, setStage] = useState("");
  const [provisional, setProvisional] = useState("");
  const [closedProjects, setClosedProjects] = useState<string[]>([]);
  const controller = useRef<AbortController | null>(null);
  const sequence = useRef(0);
  const sending = useRef(false);
  const retry = useRef<{ conversationId: string; requestId: string; text: string } | null>(null);
  const bottom = useRef<HTMLDivElement | null>(null);
  const transcript = useRef<HTMLDivElement | null>(null);
  const firstScroll = useRef(true);
  const followTail = useRef(true);
  const currentRef = useRef(chat.current);
  currentRef.current = chat.current;
  useEffect(() => {
    if (guest && chat.current) rememberGuestSelection(chat.current);
  }, [guest, chat.current]);
  useEffect(() => {
    if (requestedConversation && requestedConversation !== chat.current)
      chat.select(requestedConversation);
  }, [requestedConversation]);
  const pages = chat.current ? (chat.messages.data?.pages ?? []) : [];
  const messages = [
    ...new Map(
      pages
        .slice()
        .reverse()
        .flatMap((page) => page.items)
        .map((m) => [m.id, m]),
    ).values(),
  ].sort((a, b) => a.ordinal - b.ordinal);
  const currentConversation =
    chat.list.data?.pages.flatMap((page) => page.items).find((c) => c.id === chat.current) ??
    pages[0]?.conversation;
  const savedConversations = chat.list.data?.pages.flatMap((page) => page.items) ?? [];
  const projectGroups = new Map<string, { title: string; items: Conversation[] }>();
  const recentConversations: Conversation[] = [];
  for (const conversation of savedConversations) {
    if (conversation.scopeType !== "specific_use_case") {
      recentConversations.push(conversation);
      continue;
    }
    const key = conversation.useCaseId ?? "unavailable";
    const group = projectGroups.get(key);
    if (group) group.items.push(conversation);
    else
      projectGroups.set(key, {
        title: conversation.useCaseTitle ?? "Use case tidak tersedia",
        items: [conversation],
      });
  }
  const selectedUseCaseId =
    chat.current && currentConversation
      ? currentConversation.scopeType === "specific_use_case" && !currentConversation.useCaseId
        ? "__unavailable__"
        : currentConversation.useCaseId
      : chat.current
        ? "__loading__"
        : view.draftUseCaseId;
  const selectedUseCaseTitle =
    chat.current && currentConversation?.scopeType === "specific_use_case"
      ? (currentConversation.useCaseTitle ?? "Use case tidak tersedia")
      : chat.current && !currentConversation
        ? "Memuat konteks percakapan…"
        : chat.useCases.data?.items.find((item) => item.id === selectedUseCaseId)?.name;
  const pendingTurn = messages.find((m) => m.role === "user" && m.status === "pending");
  const historyLoading =
    !!chat.current && chat.messages.isFetching && !chat.messages.data && !pending;
  const historyReady = !chat.current || (chat.messages.isSuccess && !historyLoading);
  const canType = !busy && !pendingTurn;
  const canSend = canType && historyReady && !!message.trim();
  const canCancel = busy || (!!pendingTurn?.requestId && !!chat.current);
  function stopWatching() {
    sequence.current++;
    controller.current?.abort();
    sending.current = false;
    setBusy(false);
    setPending(null);
    setStage("");
    setProvisional("");
    setError("");
  }
  function select(id: string | null) {
    stopWatching();
    followTail.current = true;
    chat.select(id);
    if (!compact)
      void navigate({
        to: "/app/assistant",
        search: id ? { conversation: id } : {},
        replace: true,
      });
    setMessage("");
    setChatViewState(scope, { draftUseCaseId: null });
    retry.current = null;
    composer.current?.focus();
  }
  useEffect(() => {
    const clear = () => {
      stopWatching();
      setMessage("");
    };
    window.addEventListener("grazu-session-expired", clear);
    return () => {
      sequence.current++;
      controller.current?.abort();
      window.removeEventListener("grazu-session-expired", clear);
    };
  }, []);
  useEffect(() => {
    if (firstScroll.current) {
      firstScroll.current = false;
      const saved = getChatScroll(scope, chat.current);
      if (saved !== undefined && transcript.current) {
        transcript.current.scrollTop = saved;
        return;
      }
    }
    if (followTail.current) bottom.current?.scrollIntoView({ block: "nearest", behavior: "auto" });
  }, [chat.current, messages.at(-1)?.id, busy]);
  useEffect(() => {
    if (provisional && followTail.current)
      bottom.current?.scrollIntoView({ block: "nearest", behavior: "auto" });
  }, [provisional]);
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (sending.current || !canSend) return;
    const text = message.trim();
    if (!text || Array.from(text).length > 4000) {
      setError("Masukkan pesan 1–4.000 karakter.");
      return;
    }
    sending.current = true;
    setBusy(true);
    setError("");
    setStage("Menghubungkan layanan…");
    setProvisional("");
    const request = new AbortController();
    controller.current = request;
    const run = ++sequence.current;
    let id = chat.current;
    const previous = retry.current;
    const requestId =
      previous?.conversationId === id && previous.text === text
        ? previous.requestId
        : crypto.randomUUID();
    setPending({ text, requestId });
    setMessage("");
    try {
      if (!id) id = await chat.create(request.signal, view.draftUseCaseId);
      if (run !== sequence.current || request.signal.aborted) return;
      retry.current = { conversationId: id, requestId, text };
      await grazuStreamRequest<ChatResponse>(
        "/knowledge/chat/stream",
        {
          method: "POST",
          signal: request.signal,
          body: JSON.stringify({
            conversationId: id,
            requestId,
            message: text,
            retrieval: { topK: 5, documentIds: [], categoryIds: [] },
            language: "id",
          }),
        },
        (next) => {
          if (run !== sequence.current || request.signal.aborted) return;
          setStage(
            (
              {
                accepted: "Pesan tersimpan. Menyiapkan jawaban…",
                retrieving: "Mencari sumber yang memenuhi syarat…",
                generating: "Sedang menyiapkan jawaban…",
                validating: "Memeriksa jawaban…",
              } as Record<string, string>
            )[next] ?? "Memproses permintaan…",
          );
          if (next === "accepted") void chat.refresh(id);
        },
        (delta) => {
          if (run !== sequence.current || request.signal.aborted) return;
          setProvisional((previous) => (delta === null ? "" : previous + delta));
        },
      );
      if (run === sequence.current && !request.signal.aborted) {
        setProvisional("");
        retry.current = null;
        await chat.refresh(id);
      }
    } catch (cause) {
      if (run === sequence.current && !request.signal.aborted) {
        setProvisional("");
        if (!id) setMessage(text);
        setError(
          cause instanceof Error
            ? cause.message
            : "Permintaan belum selesai. Muat riwayat untuk memeriksa status.",
        );
        if (id) await chat.refresh(id).catch(() => undefined);
      }
    } finally {
      if (run === sequence.current) {
        sending.current = false;
        setBusy(false);
        setPending(null);
        setProvisional("");
      }
    }
  }
  async function cancel() {
    const requestId = pending?.requestId ?? pendingTurn?.requestId;
    const id = retry.current?.conversationId ?? chat.current;
    if (!requestId || !id) {
      if (busy) stopWatching();
      return;
    }
    try {
      await grazuRequest(`/knowledge/conversations/${id}/cancel`, {
        method: "POST",
        body: JSON.stringify({ requestId }),
      });
      stopWatching();
      retry.current = null;
      await chat.refresh(id);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Pembatalan belum tersimpan.");
    }
  }
  const selector = (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          className="min-w-0 max-w-[65%] justify-start"
          aria-label="Pilih percakapan"
        >
          <span className="truncate">{currentConversation?.title ?? "Percakapan baru"}</span>
          <ChevronUp size={14} className="shrink-0" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        side="top"
        align="start"
        className="max-h-[min(360px,60dvh)] w-[min(320px,calc(100vw-2rem))] overflow-y-auto"
      >
        <DropdownMenuItem onSelect={() => select(null)}>
          <Plus size={16} /> Percakapan baru
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        {chat.list.isPending && (
          <div className="px-2">
            <ContentSkeleton label="Memuat percakapan…" />
          </div>
        )}
        {chat.list.isError && (
          <div role="alert" className="p-2 text-xs">
            Riwayat belum dapat dimuat.{" "}
            <button type="button" className="underline" onClick={() => void chat.list.refetch()}>
              Coba lagi
            </button>
          </div>
        )}
        {!chat.list.isPending &&
          !chat.list.data?.pages.some((page) => page.items.length > 0) &&
          !chat.list.isError && (
            <p className="p-2 text-xs text-muted-foreground">Belum ada percakapan tersimpan.</p>
          )}
        {chat.list.data?.pages
          .flatMap((page) => page.items)
          .map((c) => (
            <DropdownMenuItem
              key={c.id}
              onSelect={() => select(c.id)}
              className="flex items-start gap-2 py-2"
            >
              <Check
                size={14}
                className={c.id === chat.current ? "mt-0.5 shrink-0" : "mt-0.5 shrink-0 opacity-0"}
              />
              <span className="min-w-0">
                <span className="block truncate font-medium">{c.title}</span>
                <time
                  dateTime={c.updatedAt}
                  className="mt-1 block text-[10px] text-muted-foreground"
                >
                  {new Date(c.updatedAt).toLocaleString("id-ID", {
                    dateStyle: "short",
                    timeStyle: "short",
                  })}
                </time>
              </span>
            </DropdownMenuItem>
          ))}
        {chat.list.hasNextPage && (
          <DropdownMenuItem
            disabled={chat.list.isFetchingNextPage}
            onSelect={(event) => {
              event.preventDefault();
              void chat.list.fetchNextPage();
            }}
          >
            {chat.list.isFetchingNextPage ? "Memuat…" : "Percakapan lainnya"}
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
  const conversationRow = (conversation: Conversation) => (
    <button
      key={conversation.id}
      type="button"
      onClick={() => select(conversation.id)}
      aria-current={conversation.id === chat.current ? "page" : undefined}
      title={conversation.title}
      className={`block w-full rounded px-2 py-1.5 text-left text-xs hover:bg-accent hover:text-accent-foreground ${conversation.id === chat.current ? "bg-accent font-medium text-accent-foreground" : "text-foreground"}`}
    >
      <span className="block truncate">{conversation.title}</span>
    </button>
  );
  return (
    <div
      className={
        compact
          ? "flex h-full min-h-0 flex-col overflow-hidden bg-card"
          : "flex min-h-[560px] flex-col overflow-hidden rounded-md border bg-card lg:h-[calc(100dvh-11rem)] lg:flex-row"
      }
    >
      {!compact && (
        <aside className="hidden min-h-0 w-56 shrink-0 flex-col gap-3 border-r p-4 lg:flex">
          <Button variant="outline" className="w-full" onClick={() => select(null)}>
            <Plus size={16} />
            Percakapan baru
          </Button>
          <div
            className="min-h-0 flex-1 space-y-4 overflow-y-auto pr-1"
            aria-label="Riwayat percakapan"
          >
            {chat.list.isPending && <ContentSkeleton label="Memuat percakapan…" />}
            {chat.list.isError && (
              <p role="alert" className="text-xs text-muted-foreground">
                Riwayat belum dapat dimuat.{" "}
                <button
                  type="button"
                  className="underline"
                  onClick={() => void chat.list.refetch()}
                >
                  Coba lagi
                </button>
              </p>
            )}
            {!chat.list.isPending && !chat.list.isError && savedConversations.length === 0 && (
              <p className="text-xs text-muted-foreground">Belum ada percakapan tersimpan.</p>
            )}
            {projectGroups.size > 0 && (
              <div className="space-y-1">
                <h2 className="px-2 text-xs font-semibold text-muted-foreground">
                  Proyek use case
                </h2>
                {[...projectGroups].map(([id, group]) => {
                  const expanded = !closedProjects.includes(id);
                  return (
                    <div key={id}>
                      <button
                        type="button"
                        aria-expanded={expanded}
                        onClick={() =>
                          setClosedProjects((previous) =>
                            expanded ? [...previous, id] : previous.filter((item) => item !== id),
                          )
                        }
                        className="flex w-full items-center gap-1.5 rounded px-2 py-1.5 text-left text-xs font-medium hover:bg-accent hover:text-accent-foreground"
                        title={group.title}
                      >
                        {expanded ? (
                          <ChevronDown size={14} className="shrink-0" />
                        ) : (
                          <ChevronRight size={14} className="shrink-0" />
                        )}
                        <Folder size={14} className="shrink-0" />
                        <span className="truncate">{group.title}</span>
                      </button>
                      {expanded && (
                        <div className="ml-5 space-y-0.5">{group.items.map(conversationRow)}</div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
            {recentConversations.length > 0 && (
              <div className="space-y-0.5">
                <h2 className="px-2 pb-1 text-xs font-semibold text-muted-foreground">Terbaru</h2>
                {recentConversations.map(conversationRow)}
              </div>
            )}
            {chat.list.hasNextPage && (
              <button
                type="button"
                disabled={chat.list.isFetchingNextPage}
                onClick={() => void chat.list.fetchNextPage()}
                className="px-2 text-xs text-primary hover:underline disabled:opacity-50"
              >
                {chat.list.isFetchingNextPage ? "Memuat…" : "Tampilkan percakapan lainnya"}
              </button>
            )}
          </div>
        </aside>
      )}
      <section className="flex min-h-0 min-w-0 flex-1 flex-col">
        <header className="flex shrink-0 items-center justify-between gap-2 border-b px-4 py-2.5">
          <div className="min-w-0 flex-1">
            <h1
              className={
                compact
                  ? "truncate text-sm font-semibold leading-none"
                  : "truncate text-base font-semibold leading-none"
              }
            >
              GRAZU AI Assistant
            </h1>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <span className="shrink-0 rounded-full bg-accent px-2 py-0.5 text-[10px] font-medium leading-none text-accent-foreground">
              Ditangani AI Bot
            </span>
            {compact && onExpand && (
              <Button
                variant="ghost"
                size="icon"
                className="size-8 shrink-0"
                aria-label="Perluas chat"
                disabled={busy && stage === "Menghubungkan layanan…"}
                onClick={() => onExpand(chat.current)}
              >
                <Expand size={16} />
              </Button>
            )}
            {compact && (
              <Button
                variant="ghost"
                size="icon"
                className="size-8 shrink-0"
                aria-label="Tutup chat"
                onClick={onClose}
              >
                <X size={16} />
              </Button>
            )}
          </div>
        </header>
        {!guest && chat.useCases.isError && (
          <p role="alert" className="px-4 pt-2 text-xs text-muted-foreground">
            Use case belum dapat dimuat.{" "}
            <button
              type="button"
              className="underline"
              onClick={() => void chat.useCases.refetch()}
            >
              Coba lagi
            </button>
          </p>
        )}
        <div
          ref={transcript}
          onScroll={(event) => {
            const element = event.currentTarget;
            followTail.current =
              element.scrollHeight - element.clientHeight - element.scrollTop < 80;
            setChatScroll(scope, chat.current, element.scrollTop);
          }}
          className={
            compact
              ? "min-h-0 flex-1 space-y-5 overflow-y-auto p-4"
              : "max-h-[65dvh] min-h-64 flex-1 space-y-5 overflow-y-auto p-4 md:p-6 lg:max-h-none"
          }
          aria-label="Riwayat percakapan"
          aria-busy={historyLoading}
        >
          {historyLoading && <ContentSkeleton label="Memuat riwayat percakapan…" />}
          {chat.current && chat.messages.isError && !chat.messages.data && (
            <p role="alert" className="text-xs text-destructive">
              Riwayat belum dapat dimuat.{" "}
              <button
                type="button"
                className="underline"
                onClick={() => void chat.messages.refetch()}
              >
                Coba lagi
              </button>
            </p>
          )}
          {chat.list.isError && !chat.current && (
            <p role="alert" className="text-xs text-destructive">
              Daftar percakapan belum tersedia.{" "}
              <button type="button" className="underline" onClick={() => void chat.list.refetch()}>
                Coba lagi
              </button>
            </p>
          )}
          {chat.messages.hasNextPage && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={chat.messages.isFetchingNextPage}
              onClick={() => void chat.messages.fetchNextPage()}
            >
              Pesan sebelumnya
            </Button>
          )}
          {chat.messages.isFetchingNextPage && <ContentSkeleton label="Memuat pesan sebelumnya…" />}
          {historyReady && !messages.length && !pending && (
            <div className="space-y-3 py-4 text-sm">
              <h2 className="font-medium">Ada yang bisa dibantu?</h2>
              <div className="flex flex-wrap gap-2">
                {initialChatSuggestions.map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    disabled={!!message.trim()}
                    className="rounded-md border px-3 py-2 text-left text-xs hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    onClick={() => {
                      setMessage(suggestion);
                      requestAnimationFrame(() => {
                        composer.current?.focus();
                        composer.current?.setSelectionRange(suggestion.length, suggestion.length);
                      });
                    }}
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            </div>
          )}
          {messages.map((m) => (
            <article key={m.id} className="space-y-3">
              {m.role === "user" ? (
                <>
                  <div className="ml-auto max-w-[95%] rounded-md bg-muted p-3">
                    <p className="mb-1 text-xs font-medium">Anda</p>
                    <p className="whitespace-pre-wrap break-words text-sm">{m.content}</p>
                  </div>
                  {m.status !== "completed" && (
                    <p
                      role={m.status === "pending" ? "status" : undefined}
                      className="text-xs text-muted-foreground"
                    >
                      {m.status === "pending" ? (
                        pending?.requestId === m.requestId ? (
                          <>
                            <span
                              aria-hidden="true"
                              className="mr-1 inline-block motion-safe:animate-pulse"
                            >
                              ●
                            </span>
                            {stage}
                          </>
                        ) : (
                          "Permintaan masih diproses."
                        )
                      ) : m.status === "cancelled" ? (
                        "Permintaan dibatalkan. Tidak ada jawaban parsial yang ditampilkan."
                      ) : (
                        "Permintaan gagal atau terputus sebelum selesai. Tidak ada jawaban yang disimpan."
                      )}
                    </p>
                  )}
                </>
              ) : (
                m.result && <Answer response={m.result} id={m.id} scope={scope} />
              )}
            </article>
          ))}
          {pending && !messages.some((m) => m.requestId === pending.requestId) && (
            <div className="space-y-3">
              <p className="whitespace-pre-wrap break-words rounded-md bg-muted p-3 text-sm">
                {pending.text}
              </p>
              <p role="status" className="text-sm text-muted-foreground">
                <span aria-hidden="true" className="mr-1 inline-block motion-safe:animate-pulse">
                  ●
                </span>
                {stage}
              </p>
            </div>
          )}
          {provisional &&
            busy &&
            !messages.some(
              (item) => item.role === "assistant" && item.requestId === pending?.requestId,
            ) && (
              <div role="status" className="min-w-0 space-y-2 rounded-md border p-3">
                <p className="text-xs text-muted-foreground">
                  Draf sementara · menunggu validasi sumber
                </p>
                <RichChatText
                  text={provisional}
                  response={provisionalResponse}
                  messageId="provisional"
                />
              </div>
            )}
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
              {retry.current && (
                <button
                  className="ml-2 underline"
                  type="button"
                  onClick={() => {
                    setMessage(retry.current?.text ?? "");
                    composer.current?.focus();
                  }}
                >
                  Tinjau pesan untuk mencoba lagi
                </button>
              )}
            </p>
          )}
          <div ref={bottom} />
        </div>
        <form onSubmit={(event) => void submit(event)} className="shrink-0 space-y-2 border-t p-3">
          <div className="flex min-w-0 items-center gap-3">
            <label
              htmlFor={compact ? "popup-chat-message" : "regulatory-chat-message"}
              className="shrink-0 text-xs font-medium"
            >
              Pesan
            </label>
            <div className="ml-auto min-w-0 max-w-[320px] flex-1">
              <label
                className="sr-only"
                htmlFor={compact ? "popup-use-case" : "assistant-use-case"}
              >
                Konteks use case opsional
              </label>
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <div
                      tabIndex={chat.current ? 0 : undefined}
                      className={chat.current ? "min-w-0 cursor-not-allowed" : "min-w-0"}
                    >
                      <select
                        id={compact ? "popup-use-case" : "assistant-use-case"}
                        value={selectedUseCaseId ?? ""}
                        disabled={!!chat.current}
                        className="h-8 w-full min-w-0 truncate rounded-md border bg-background px-2 text-xs disabled:pointer-events-none"
                        aria-describedby={
                          compact ? "popup-use-case-status" : "assistant-use-case-status"
                        }
                        onChange={(event) =>
                          setChatViewState(scope, { draftUseCaseId: event.target.value || null })
                        }
                      >
                        <option value="">Semua topik usecase</option>
                        {chat.useCases.data?.items.map((item) => (
                          <option key={item.id} value={item.id}>
                            {item.name}
                          </option>
                        ))}
                        {selectedUseCaseId &&
                          !chat.useCases.data?.items.some(
                            (item) => item.id === selectedUseCaseId,
                          ) && (
                            <option value={selectedUseCaseId}>
                              {selectedUseCaseTitle ?? "Use case tidak tersedia"}
                            </option>
                          )}
                      </select>
                    </div>
                  </TooltipTrigger>
                  <TooltipContent className="max-w-72">
                    {chat.current
                      ? 'Usecase terpilih pada sesi ini, jika ingin mengganti, buat percakapan baru. Jika ingin lintas usecase, gunakan "Semua topik".'
                      : (selectedUseCaseTitle ??
                        chat.useCases.data?.notice ??
                        "Pilih konteks use case sebelum mengirim pesan.")}
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
              <span
                id={compact ? "popup-use-case-status" : "assistant-use-case-status"}
                className="sr-only"
              >
                {guest
                  ? "Tamu tidak dapat melihat use case pribadi."
                  : chat.useCases.isError
                    ? "Data use case gagal dimuat."
                    : (chat.useCases.data?.notice ?? "Memuat ketersediaan use case.")}
              </span>
            </div>
          </div>
          {selectedUseCaseId && chat.useCases.data?.retrievalAvailable === false && (
            <p className="text-[10px] leading-snug text-muted-foreground">
              Konteks use case tersimpan; pencarian pengetahuan khusus use case belum tersedia.
            </p>
          )}
          <Textarea
            ref={composer}
            onCompositionStart={() => {
              composing.current = true;
            }}
            onCompositionEnd={() => {
              composing.current = false;
            }}
            onKeyDown={(event) => {
              if (
                event.key === "Enter" &&
                !event.shiftKey &&
                !event.nativeEvent.isComposing &&
                !composing.current &&
                event.keyCode !== 229
              ) {
                event.preventDefault();
                if (canSend) event.currentTarget.form?.requestSubmit();
              }
            }}
            id={compact ? "popup-chat-message" : "regulatory-chat-message"}
            rows={compact ? 1 : 3}
            maxLength={8000}
            value={message}
            disabled={!canType}
            onChange={(event) => setMessage(event.target.value)}
            placeholder="Tulis pesan tentang AI, tata kelola, atau regulasi…"
          />
          <div className="flex items-center justify-between gap-2">
            {selector}
            {canCancel ? (
              <Button type="button" variant="outline" onClick={() => void cancel()}>
                Batalkan
              </Button>
            ) : (
              <Button type="submit" disabled={!canSend}>
                <SendHorizonal size={16} />
                Kirim
              </Button>
            )}
          </div>
          <p className="min-w-0 text-justify text-[10px] leading-snug text-muted-foreground">
            Catatan: Ini adalah jawaban AI dan mungkin bisa menghasilkan kesalahan, pastikan
            melakukan cek dan validasi dari jawaban ini
          </p>
        </form>
      </section>
    </div>
  );
}
function Answer({ response, id, scope }: { response: ChatResponse; id: string; scope: string }) {
  const labels: Record<string, string> = {
    platform: "GRAZU AI Assistant",
    general_ai: "Penjelasan umum",
    regulatory_rag: "Jawaban berbasis dokumen",
    out_of_scope: "Di luar cakupan",
  };
  return (
    <div className="min-w-0 space-y-3">
      <p className="text-xs font-medium">{labels[response.answerMode] ?? "GRAZU AI Assistant"}</p>
      {response.generalAnswer && (
        <RichChatText text={response.generalAnswer} response={response} messageId={id} />
      )}
      {(response.generationStatus === "completed" ||
        response.generationStatus === "partial_answer" ||
        response.generationStatus === "needs_clarification") &&
        response.answer && (
          <RichChatText text={response.answer} response={response} messageId={id} />
        )}
      {visibleChatNotice(response.notice) && (
        <p className="text-xs text-muted-foreground">{response.notice}</p>
      )}
      {response.contextLimited && (
        <p className="text-xs text-muted-foreground">
          Konteks dibatasi pada potongan kanonik utuh yang memenuhi batas model.
        </p>
      )}
      <ChatSources response={response} messageId={id} scope={scope} />
    </div>
  );
}
