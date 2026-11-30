import "./lib/error-capture";

import { consumeLastCapturedError } from "./lib/error-capture";
import { renderErrorPage } from "./lib/error-page";
import { proxyGrazuAPI, authCookies, mergeAuthCookies } from "./lib/grazu-proxy.server";

type ServerEntry = {
  fetch: (request: Request, env: unknown, ctx: unknown) => Promise<Response> | Response;
};

let serverEntryPromise: Promise<ServerEntry> | undefined;

async function getServerEntry(): Promise<ServerEntry> {
  if (!serverEntryPromise) {
    serverEntryPromise = import("@tanstack/react-start/server-entry").then(
      (m) => (m.default ?? m) as ServerEntry,
    );
  }
  return serverEntryPromise;
}

// h3 swallows in-handler throws into a normal 500 Response with body
// {"unhandled":true,"message":"HTTPError"} — try/catch alone never fires for those.
async function normalizeCatastrophicSsrResponse(response: Response): Promise<Response> {
  if (response.status < 500) return response;
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) return response;

  const body = await response.clone().text();
  if (!isH3SwallowedErrorBody(body)) return response;

  console.error(consumeLastCapturedError() ?? new Error(`h3 swallowed SSR error: ${body}`));
  return new Response(renderErrorPage(), {
    status: 500,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

function isH3SwallowedErrorBody(body: string): boolean {
  try {
    const payload = JSON.parse(body) as { unhandled?: unknown; message?: unknown };
    return payload.unhandled === true && payload.message === "HTTPError";
  } catch {
    return false;
  }
}

export default {
  async fetch(request: Request, env: unknown, ctx: unknown) {
    if (new URL(request.url).pathname.startsWith("/api/v1/")) return proxyGrazuAPI(request, env);
    const url = new URL(request.url);
    const cookies: string[] = [];
    const protectedPage = /^\/(app|admin)(\/|$)/.test(url.pathname);
    if (protectedPage) {
      let cookie = authCookies(request.headers.get("cookie") ?? "");
      const check = () =>
        proxyGrazuAPI(
          new Request(new URL("/api/v1/me", url), {
            headers: { cookie },
            signal: AbortSignal.any([request.signal, AbortSignal.timeout(12_000)]),
          }),
          env,
        );
      let current = await check();
      if (current.status === 401 && cookie.includes("grazu_refresh=")) {
        const csrfResponse = await proxyGrazuAPI(
          new Request(new URL("/api/v1/auth/csrf", url), {
            headers: { cookie },
            signal: AbortSignal.any([request.signal, AbortSignal.timeout(12_000)]),
          }),
          env,
        );
        cookies.push(...csrfResponse.headers.getSetCookie());
        cookie = mergeAuthCookies(cookie, cookies);
        const csrf =
          cookie
            .split("; ")
            .find((item) => item.startsWith("grazu_csrf="))
            ?.slice(11) ?? "";
        const renewed = await proxyGrazuAPI(
          new Request(new URL("/api/v1/auth/refresh", url), {
            method: "POST",
            headers: {
              cookie,
              origin: url.origin,
              "x-csrf-token": csrf,
              "content-type": "application/json",
            },
            body: "{}",
            signal: AbortSignal.any([request.signal, AbortSignal.timeout(12_000)]),
          }),
          env,
        );
        cookies.push(...renewed.headers.getSetCookie());
        cookie = mergeAuthCookies(cookie, cookies);
        current = renewed.ok ? await check() : renewed;
      }
      if (!current.ok) {
        const headers = new Headers({ "cache-control": "private, no-store" });
        for (const cookie of cookies) headers.append("set-cookie", cookie);
        if (current.status === 401 || current.status === 403) {
          headers.set(
            "location",
            "/signin?returnTo=" + encodeURIComponent(url.pathname + url.search + url.hash),
          );
          return new Response(null, { status: 302, headers });
        }
        headers.set("content-type", "text/html; charset=utf-8");
        return new Response(
          '<!doctype html><html lang="id"><meta name="viewport" content="width=device-width"><title>Sesi belum dapat diperiksa</title><main><h1>Sesi belum dapat diperiksa</h1><p>Layanan sedang tidak tersedia.</p><a href="">Coba lagi</a></main></html>',
          { status: 503, headers },
        );
      }
    }
    try {
      const handler = await getServerEntry();
      const response = await handler.fetch(request, env, ctx);
      const result = await normalizeCatastrophicSsrResponse(response);
      if (!cookies.length && !protectedPage) return result;
      const headers = new Headers(result.headers);
      for (const cookie of cookies) headers.append("set-cookie", cookie);
      headers.set("cache-control", "private, no-store");
      return new Response(result.body, { status: result.status, headers });
    } catch (error) {
      console.error(error);
      return new Response(renderErrorPage(), {
        status: 500,
        headers: { "content-type": "text/html; charset=utf-8" },
      });
    }
  },
};
