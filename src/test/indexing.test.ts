import { beforeEach, describe, expect, it } from "vitest";
import {
  advanceJob,
  buildVectorPayload,
  getFixture,
  resetIndexingJobs,
  startIndexing,
} from "@/lib/indexing";
import { getRegulatoryDocuments, resetRegulatoryDocuments } from "@/lib/regulations";

const run = (id: string, action: "start" | "retry" | "reindex") => {
  const job = startIndexing(id, action, { autoRun: false });
  let j = advanceJob(job.id);
  for (let i = 0; i < 20 && j && (j.status === "queued" || j.status === "processing"); i++)
    j = advanceJob(job.id);
  return j!;
};
const doc = (id: string) => getRegulatoryDocuments().find((d) => d.id === id)!;

beforeEach(() => {
  resetRegulatoryDocuments();
  resetIndexingJobs();
});

describe("indexing simulation", () => {
  it("fails at extraction on first attempt, then retry completes", () => {
    const first = run("REG-006", "start");
    expect(first.status).toBe("failed");
    expect(first.stages.find((s) => s.key === "extraction")?.status).toBe("failed");
    const second = run("REG-006", "retry");
    expect(second.status).toBe("completed");
    expect(second.chunkCount).toBe(6);
  });

  it("reindex keeps publication status unchanged", () => {
    const before = doc("REG-001").publicationStatus;
    expect(run("REG-001", "reindex").status).toBe("completed");
    expect(doc("REG-001").publicationStatus).toBe(before);
    expect(doc("REG-001").indexingStatus).toBe("indexed");
  });

  it("vector payload never includes internal notes", () => {
    const d = { ...doc("REG-001"), internalNotes: "RAHASIA" };
    const p = buildVectorPayload(d, "v1", getFixture("REG-001")!.chunks[0]!);
    expect(JSON.stringify(p)).not.toContain("RAHASIA");
    expect(p).not.toHaveProperty("internalNotes");
  });
});
