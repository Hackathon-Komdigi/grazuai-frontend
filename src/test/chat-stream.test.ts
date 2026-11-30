import { afterEach, expect, it, vi } from "vitest";
import { clearGuestChat, grazuStreamRequest, initializeGuestChat } from "@/lib/grazu-api";

afterEach(() => {
  clearGuestChat();
  vi.unstubAllGlobals();
});

it("keeps provisional deltas separate from the validated terminal result", async () => {
  document.cookie = "grazu_csrf=test-token";
  const events = [
    'event: status\ndata: {"stage":"accepted"}\n\n',
    'event: content_delta\ndata: {"sequence":1,"text":"Draf [S1] ","provisional":true}\n\n',
    'event: content_reset\ndata: {"provisional":true}\n\n',
    'event: content_delta\ndata: {"sequence":1,"text":"Perbaikan [S1] ","provisional":true}\n\n',
    'event: result\ndata: {"data":{"answer":"Jawaban final [S1]","generationStatus":"completed"}}\n\n',
  ];
  const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
    const path = String(input);
    if (path.endsWith("/auth/guest"))
      return new Response(JSON.stringify({ data: {} }), { headers: { "content-type": "application/json" } });
    if (!path.endsWith("/knowledge/chat/stream")) throw new Error("unexpected request");
    return new Response(events.join(""), { headers: { "content-type": "text/event-stream" } });
  });
  vi.stubGlobal("fetch", fetchMock);
  await initializeGuestChat();
  const stages: string[] = [];
  const deltas: Array<string | null> = [];
  const result = await grazuStreamRequest<{ answer: string }>(
    "/knowledge/chat/stream",
    { method: "POST", body: "{}" },
    (stage) => stages.push(stage),
    (delta) => deltas.push(delta),
  );
  expect(stages).toEqual(["accepted"]);
  expect(deltas).toEqual(["Draf [S1] ", null, "Perbaikan [S1] ", null]);
  expect(result.answer).toBe("Jawaban final [S1]");
  expect(fetchMock).toHaveBeenCalledTimes(2);
});
