const maxUploadBytes = 21 * 1024 * 1024;
const requestHeaders = [
  "origin",
  "x-csrf-token",
  "content-type",
  "idempotency-key",
  "range",
  "if-range",
  "if-none-match",
  "if-modified-since",
  "x-request-id",
];
const responseHeaders = [
  "content-type",
  "content-disposition",
  "content-length",
  "content-range",
  "accept-ranges",
  "etag",
  "last-modified",
  "cache-control",
  "x-request-id",
  "retry-after",
  "x-content-type-options",
  "x-accel-buffering",
];

const unavailable = (status: number, message: string) =>
  Response.json(
    { error: { code: status === 413 ? "VALIDATION_ERROR" : "SERVICE_UNAVAILABLE", message } },
    { status, headers: { "cache-control": "no-store" } },
  );

export async function proxyGrazuAPI(request: Request, env?: unknown): Promise<Response> {
  const bindings = env as { GRAZU_API_PROXY_TARGET?: string } | undefined;
  const configured =
    bindings?.GRAZU_API_PROXY_TARGET ??
    (typeof process !== "undefined" ? process.env["GRAZU_API_PROXY_TARGET"] : undefined) ??
    "http://127.0.0.1:8081";
  let target: URL;
  try {
    target = new URL(configured);
    if (
      !/^https?:$/.test(target.protocol) ||
      target.username ||
      target.password ||
      target.search ||
      target.hash ||
      target.pathname !== "/"
    )
      throw new Error();
  } catch {
    return unavailable(503, "Alamat API server belum valid. Hubungi pengelola.");
  }
  const incoming = new URL(request.url);
  target.pathname = incoming.pathname;
  target.search = incoming.search;
  if (Number(request.headers.get("content-length")) > maxUploadBytes)
    return unavailable(413, "Ukuran unggahan melampaui batas. Berkas maksimal 20 MiB.");
  const headers = new Headers();
  for (const key of requestHeaders) {
    const value = request.headers.get(key);
    if (value !== null) headers.set(key, value);
  }
  const cookies = authCookies(request.headers.get("cookie") ?? "");
  if (cookies) headers.set("cookie", cookies);
  let bytes = 0;
  let exceeded = false;
  const body = request.body?.pipeThrough(
    new TransformStream<Uint8Array, Uint8Array>({
      transform(chunk, controller) {
        bytes += chunk.byteLength;
        if (bytes > maxUploadBytes) {
          exceeded = true;
          controller.error(new Error("upload body limit"));
        } else controller.enqueue(chunk);
      },
    }),
  );
  try {
    const init: RequestInit & { duplex?: "half" } = {
      method: request.method,
      headers,
      redirect: "manual",
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(120_000)]),
      ...(body && request.method !== "GET" && request.method !== "HEAD"
        ? { body, duplex: "half" }
        : {}),
    };
    const upstream = await fetch(target, init);
    const safeHeaders = new Headers({
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
    });
    for (const key of responseHeaders) {
      const value = upstream.headers.get(key);
      if (value !== null) safeHeaders.set(key, value);
    }
    for (const cookie of upstream.headers.getSetCookie()) safeHeaders.append("set-cookie", cookie);
    if (upstream.headers.get("content-type")?.startsWith("text/event-stream")) {
      safeHeaders.delete("content-length");
      safeHeaders.set("cache-control", "private, no-store, no-transform");
      safeHeaders.set("x-accel-buffering", "no");
    }
    return new Response(upstream.body, { status: upstream.status, headers: safeHeaders });
  } catch {
    return exceeded
      ? unavailable(413, "Ukuran unggahan melampaui batas. Berkas maksimal 20 MiB.")
      : unavailable(
          503,
          "API GRAZU-AI belum dapat dijangkau. Coba kembali atau hubungi pengelola.",
        );
  }
}

const cookieNames = new Set(["grazu_access", "grazu_refresh", "grazu_csrf", "grazu_guest"]);
export function authCookies(raw: string): string {
  return raw
    .split(";")
    .map((item) => item.trim())
    .filter((item) => cookieNames.has(item.split("=", 1)[0]!))
    .join("; ");
}
export function mergeAuthCookies(raw: string, updates: string[]): string {
  const values = new Map(
    authCookies(raw)
      .split("; ")
      .filter(Boolean)
      .map((item) => {
        const at = item.indexOf("=");
        return [item.slice(0, at), item.slice(at + 1)];
      }),
  );
  for (const cookie of updates) {
    const pair = cookie.split(";", 1)[0]!;
    const at = pair.indexOf("=");
    const name = pair.slice(0, at);
    if (cookieNames.has(name)) values.set(name, pair.slice(at + 1));
  }
  return Array.from(values, ([name, value]) => `${name}=${value}`).join("; ");
}
