import { beforeEach, describe, expect, it, vi } from "vitest";

const request = vi.hoisted(() => vi.fn());

vi.mock("@/lib/grazu-api", () => ({
  grazuRequest: request,
}));

import { requestDefaultRedTeamRun } from "@/lib/red-teaming-api";

beforeEach(() => request.mockReset());

describe("permintaan pengujian Red Teaming", () => {
  it("meminta konfigurasi aktif backend tanpa mengirim batas biaya atau skenario dari browser", async () => {
    request.mockResolvedValue({ status: "QUEUED" });

    await requestDefaultRedTeamRun("case-1");

    expect(request).toHaveBeenCalledWith("/red-teaming/use-cases/case-1/assessment/start", {
      method: "POST",
    });
  });
});
