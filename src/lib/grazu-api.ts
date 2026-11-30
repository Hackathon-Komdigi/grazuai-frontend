import { useSyncExternalStore } from "react";
import { useQuery } from "@tanstack/react-query";
import { clearChatViewState } from "./chat-view-state";

export const grazuApiConfigured = true;
const sessionKey = "grazu-api-session";
export class GrazuApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public details: { field?: string; message: string }[] = [],
    public code?: string,
  ) {
    super(message);
  }
}
let scopeController = new AbortController();
let epoch = 0;
let refreshFlight: Promise<boolean> | undefined;
let csrfFlight: Promise<string> | undefined;
const listeners = new Set<() => void>();
let channel: BroadcastChannel | undefined;
let clearCaches: (() => void) | undefined;
export function changeGrazuScope(
  kind: "login" | "logout" | "expired" | "changing",
  broadcast = true,
) {
  clearGuestChat();
  if (kind === "logout" || kind === "expired") clearChatViewState();
  epoch++;
  scopeController.abort();
  scopeController = new AbortController();
  clearCaches?.();
  window.dispatchEvent(
    new Event(
      kind === "expired" || kind === "logout" ? "grazu-session-expired" : "grazu-session-changed",
    ),
  );
  for (const notify of listeners) notify();
  if (broadcast && kind !== "changing") channel?.postMessage(kind);
}
export function installGrazuAuth(clear: () => void) {
  clearCaches = clear;
  // Old browser bearers are deliberately discarded; cookies require a fresh login.
  try {
    window.sessionStorage.removeItem(sessionKey);
    window.localStorage.removeItem(sessionKey);
  } catch {
    /* Browser storage may be disabled; cookie authentication is independent. */
  }
  channel =
    typeof BroadcastChannel !== "undefined" ? new BroadcastChannel("grazu-auth") : undefined;
  if (channel)
    channel.onmessage = (event) => {
      if (["login", "logout", "expired"].includes(event.data)) changeGrazuScope(event.data, false);
    };
  return () => {
    channel?.close();
    channel = undefined;
    clearCaches = undefined;
  };
}
const apiURL = (path: string) => {
  const configured = (import.meta.env["VITE_GRAZU_API_URL"] as string | undefined) ?? "";
  const base = new URL(configured || "/", window.location.origin);
  if (base.origin !== window.location.origin)
    throw new GrazuApiError("Gunakan proxy API pada origin aplikasi yang sama.", 503);
  return `${base.href.replace(/\/$/, "")}/api/v1${path}`;
};
const readCSRF = () =>
  document.cookie
    .split("; ")
    .find((item) => item.startsWith("grazu_csrf="))
    ?.slice(11);
async function csrfToken() {
  const existing = readCSRF();
  if (existing) return existing;
  csrfFlight ??= fetch(apiURL("/auth/csrf"), {
    credentials: "same-origin",
    signal: AbortSignal.timeout(12_000),
  })
    .then(async (response) => {
      if (!response.ok) throw new GrazuApiError("Token CSRF belum tersedia.", 503);
      const body = await response.json();
      return body.data.csrfToken as string;
    })
    .finally(() => {
      csrfFlight = undefined;
    });
  return csrfFlight;
}
async function raw(path: string, options: RequestInit = {}) {
  const headers = new Headers(options.headers);
  headers.delete("Authorization");
  const mutation = !["GET", "HEAD"].includes(options.method ?? "GET");
  if (!(options.body instanceof FormData) && !headers.has("Content-Type"))
    headers.set("Content-Type", "application/json");
  if (mutation) headers.set("X-CSRF-Token", await csrfToken());
  return fetch(apiURL(path), { ...options, headers, credentials: "same-origin" });
}
async function cookieLock<T>(run: () => Promise<T>): Promise<T> {
  return navigator.locks
    ? await navigator.locks.request(
        "grazu-refresh",
        { signal: AbortSignal.timeout(15_000) },
        async () => await run(),
      )
    : await run();
}
export async function refreshGrazuSession(): Promise<boolean> {
  if (!refreshFlight) {
    const deadline = AbortSignal.timeout(12_000);
    const run = async () => {
      // Web Locks serialize tabs. A prior tab may already have restored access.
      const current = await raw("/auth/session", { signal: deadline });
      if (current.ok) return true;
      if (current.status !== 401)
        throw new GrazuApiError("Sesi belum dapat diperiksa. Coba lagi.", 503);
      const csrf = await raw("/auth/csrf", { signal: deadline });
      if (!csrf.ok) throw new GrazuApiError("Pemeriksaan CSRF belum tersedia.", 503);
      const response = await raw("/auth/refresh", {
        method: "POST",
        body: "{}",
        signal: deadline,
      });
      if (response.status === 401) return false;
      if (!response.ok)
        throw new GrazuApiError(
          "Sesi belum dapat diperbarui. Coba lagi.",
          response.status === 403 ? 503 : response.status,
        );
      return true;
    };
    refreshFlight = cookieLock(run).finally(() => {
      refreshFlight = undefined;
    });
  }
  return refreshFlight!;
}
export async function ensureGrazuAuth() {
  if (!(await refreshGrazuSession())) {
    changeGrazuScope("expired");
    throw new GrazuApiError("Sesi berakhir. Silakan masuk kembali.", 401);
  }
}
export async function grazuResponse(path: string, options: RequestInit = {}): Promise<Response> {
  const ownScope = epoch;
  const authOperation = path.startsWith("/auth/");
  const unsafe =
    !["GET", "HEAD"].includes(options.method ?? "GET") ||
    (options.headers && new Headers(options.headers).get("Accept") === "text/event-stream");
  const guestChat =
    (path.startsWith("/knowledge/chat") || path.startsWith("/knowledge/conversations")) &&
    document.cookie.includes("grazu_csrf=") &&
    guestReady;
  let response: Response;
  try {
    if (!authOperation && unsafe && !guestChat) await ensureGrazuAuth();
    if (ownScope !== epoch) throw new DOMException("Identity changed", "AbortError");
    const signal = options.signal
      ? AbortSignal.any([options.signal, scopeController.signal])
      : scopeController.signal;
    response = await raw(path, { ...options, signal });
    // Only safe reads can be replayed. Uploads, mutations and SSE establish
    // authentication first and are never automatically restarted.
    if (response.status === 401 && !authOperation && !unsafe) {
      if (await refreshGrazuSession()) response = await raw(path, { ...options, signal });
    }
    if (ownScope !== epoch) throw new DOMException("Identity changed", "AbortError");
  } catch (error) {
    if (options.signal?.aborted || ownScope !== epoch || error instanceof GrazuApiError)
      throw error;
    throw new GrazuApiError(
      "Layanan tidak dapat dijangkau. Periksa koneksi dan coba kembali.",
      503,
    );
  }
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    if (response.status === 401 && !authOperation && path !== "/me") changeGrazuScope("expired");
    throw new GrazuApiError(
      body?.error?.message ?? "Permintaan gagal. Coba kembali.",
      response.status,
      body?.error?.details ?? [],
      body?.error?.code,
    );
  }
  return response;
}
let guestReady = false;
let guestFlight: Promise<void> | undefined;
export async function initializeGuestChat(reset = false) {
  if (guestReady && !reset) return;
  if (reset) guestReady = false;
  if (!guestFlight || reset) {
    const ownScope = epoch;
    guestFlight = cookieLock(async () => {
      if (ownScope !== epoch) throw new DOMException("Identity changed", "AbortError");
      await grazuRequest("/auth/guest", {
        method: "POST",
        body: JSON.stringify({ reset }),
        signal: AbortSignal.timeout(15_000),
      });
      if (ownScope === epoch) guestReady = true;
    }).finally(() => {
      guestFlight = undefined;
    });
  }
  return guestFlight;
}
export function clearGuestChat() {
  guestReady = false;
  guestFlight = undefined;
}
export function installGrazuActivity() {
  let last = 0;
  const activity = (event: Event) => {
    if (!event.isTrusted || document.visibilityState !== "visible" || Date.now() - last < 60_000)
      return;
    last = Date.now();
    const ownScope = epoch;
    void ensureGrazuAuth()
      .then(() =>
        cookieLock(async () => {
          if (ownScope !== epoch) return;
          await raw("/auth/activity", {
            method: "POST",
            body: "{}",
            signal: AbortSignal.timeout(12_000),
          });
        }),
      )
      .catch(() => undefined);
  };
  window.addEventListener("pointerdown", activity, { passive: true });
  window.addEventListener("keydown", activity);
  return () => {
    window.removeEventListener("pointerdown", activity);
    window.removeEventListener("keydown", activity);
  };
}
export async function grazuRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const ownScope = epoch;
  const response = await grazuResponse(path, options);
  const body = await response.json().catch(() => null);
  if (ownScope !== epoch) throw new DOMException("Identity changed", "AbortError");
  if (!body || !("data" in body))
    throw new GrazuApiError("Respons layanan GRAZU-AI tidak valid.", 502);
  return body.data as T;
}

export async function grazuStreamRequest<T>(
  path: string,
  options: RequestInit,
  onStatus: (stage: string) => void,
  onProvisional?: (text: string | null) => void,
): Promise<T> {
  const ownScope = epoch;
  const response = await grazuResponse(path, {
    ...options,
    headers: { ...Object.fromEntries(new Headers(options.headers)), Accept: "text/event-stream" },
  });
  if (!response.headers.get("content-type")?.startsWith("text/event-stream") || !response.body)
    throw new GrazuApiError("Respons streaming tidak valid.", 502);
  const reader = response.body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let pending = "";
  let received = 0;
  let event = "";
  let data = "";
  let sequence = 0;
  try {
    while (true) {
      const chunk = await reader.read();
      if (ownScope !== epoch) throw new DOMException("Identity changed", "AbortError");
      if (chunk.done) break;
      received += chunk.value.byteLength;
      if (received > 1_048_576) throw new Error("stream limit");
      pending += decoder.decode(chunk.value, { stream: true });
      let end: number;
      while ((end = pending.indexOf("\n")) !== -1) {
        const line = pending.slice(0, end).replace(/\r$/, "");
        pending = pending.slice(end + 1);
        if (line.startsWith("event:")) event = line.slice(6).trim();
        else if (line.startsWith("data:")) data += line.slice(5).replace(/^ /, "") + "\n";
        else if (line === "") {
          if (data) {
            const payload = JSON.parse(data);
            if (
              event === "status" &&
              ["accepted", "retrieving", "generating", "validating"].includes(payload.stage)
            )
              onStatus(payload.stage);
            else if (
              event === "content_delta" &&
              typeof payload.text === "string" &&
              payload.provisional === true &&
              payload.sequence === sequence + 1
            ) {
              sequence = payload.sequence;
              onProvisional?.(payload.text);
            } else if (event === "content_reset") {
              sequence = 0;
              onProvisional?.(null);
            } else if (event === "result" && payload && "data" in payload) {
              onProvisional?.(null);
              return payload.data as T;
            } else if (event === "error") {
              const status = payload.status === 401 ? 401 : 503;
              if (status === 401) changeGrazuScope("expired");
              throw new GrazuApiError(
                typeof payload.message === "string"
                  ? payload.message
                  : "Permintaan streaming gagal.",
                status,
              );
            }
          }
          event = "";
          data = "";
        }
      }
    }
    throw new GrazuApiError(
      "Koneksi terputus sebelum hasil tervalidasi diterima. Silakan coba kembali.",
      502,
    );
  } catch (error) {
    onProvisional?.(null);
    if (options.signal?.aborted || error instanceof GrazuApiError) throw error;
    throw new GrazuApiError(
      "Streaming terputus atau respons tidak valid. Tidak ada jawaban parsial yang ditampilkan.",
      502,
    );
  } finally {
    await reader.cancel().catch(() => undefined);
    reader.releaseLock();
  }
}
export async function signInGrazu(email: string, password: string) {
  clearGuestChat();
  changeGrazuScope("changing");
  await cookieLock(() =>
    grazuRequest("/auth/signin", {
      signal: AbortSignal.timeout(12_000),
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),
  );
  (await import("./chat-view-state")).markGuestSelectionTransferred();
  changeGrazuScope("login");
}
export async function signOutGrazu() {
  await cookieLock(() =>
    grazuRequest("/auth/signout", {
      signal: AbortSignal.timeout(12_000),
      method: "POST",
      body: "{}",
    }),
  );
  clearGuestChat();
  changeGrazuScope("logout");
}
export interface GrazuSession {
  user: {
    id: string;
    email?: string;
    displayName?: string;
    status?: string;
    createdAt?: string;
    avatarVersion?: string | null;
  };
  roles?: string[];
  organizations?: {
    id: string;
    name: string;
    type: string;
    membershipRole: string;
    status: string;
  }[];
  permissions: string[];
}
export const canManagePolicy = (session?: GrazuSession) =>
  session?.permissions.includes("policy.manage") === true;
export const subscribeSession = (notify: () => void) => {
  listeners.add(notify);
  return () => {
    listeners.delete(notify);
  };
};
export function useGrazuScope() {
  return useSyncExternalStore(
    subscribeSession,
    () => epoch,
    () => -1,
  );
}
export function useGrazuSession() {
  const version = useSyncExternalStore(
    subscribeSession,
    () => epoch,
    () => -1,
  );
  const query = useQuery({
    queryKey: ["grazu-session", version],
    enabled: version >= 0,
    queryFn: ({ signal }) =>
      grazuRequest<GrazuSession>("/me", {
        signal: AbortSignal.any([signal, AbortSignal.timeout(15_000)]),
      }),
    retry: false,
    staleTime: 15_000,
    refetchInterval: (query) => (query.state.data ? 60_000 : false),
  });
  const authState =
    version < 0 || query.isPending
      ? "initializing"
      : query.isError
        ? query.error instanceof GrazuApiError && query.error.status === 401
          ? "anonymous"
          : "error"
        : "authenticated";
  return { ...query, authState };
}
