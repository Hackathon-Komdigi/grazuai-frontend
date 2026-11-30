import { afterEach, expect, it, vi } from "vitest";
import { proxyGrazuAPI } from "@/lib/grazu-proxy.server";

afterEach(() => vi.unstubAllGlobals());
it("forwards only GRAZU cookies and preserves separate cookie headers and file/SSE headers", async () => {
  let seen: RequestInit | undefined;
  vi.stubGlobal(
    "fetch",
    vi.fn(async (_url, options: RequestInit) => {
      seen = options;
      const headers = new Headers({
        "content-type": "text/event-stream",
        "content-range": "bytes 0-9/10",
      });
      headers.append("set-cookie", "grazu_access=fixture; HttpOnly; Secure; Path=/");
      headers.append("set-cookie", "grazu_refresh=fixture; HttpOnly; Secure; Path=/");
      return new Response("event: result\ndata: {}\n\n", { headers });
    }),
  );
  const response = await proxyGrazuAPI(
    new Request("https://grazuai.aideaspark.com/api/v1/knowledge/chat/stream", {
      method: "POST",
      headers: {
        cookie: "unrelated=hidden; grazu_access=a; grazu_refresh=b; grazu_csrf=c; grazu_guest=d",
        origin: "https://grazuai.aideaspark.com",
        "x-csrf-token": "c",
        "idempotency-key": "upload-fixture",
        range: "bytes=0-9",
        authorization: "Bearer stale-browser-token",
        "content-type": "application/json",
      },
      body: "{}",
    }),
  );
  const forwarded = new Headers(seen?.headers);
  expect(forwarded.get("cookie")).toBe(
    "grazu_access=a; grazu_refresh=b; grazu_csrf=c; grazu_guest=d",
  );
  expect(forwarded.has("authorization")).toBe(false);
  expect(forwarded.get("x-csrf-token")).toBe("c");
  expect(forwarded.get("origin")).toBe("https://grazuai.aideaspark.com");
  expect(forwarded.get("idempotency-key")).toBe("upload-fixture");
  expect(forwarded.get("range")).toBe("bytes=0-9");
  expect(response.headers.getSetCookie()).toHaveLength(2);
  expect(response.headers.get("x-accel-buffering")).toBe("no");
  expect(response.headers.get("content-range")).toBe("bytes 0-9/10");
  expect(await response.text()).toContain("event: result");
});
