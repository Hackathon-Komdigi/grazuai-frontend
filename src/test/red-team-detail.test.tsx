import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ScenarioRow } from "@/routes/app.red-teaming.$id";
import { Table, TableBody } from "@/components/ui/table";
import type { RedTeamRunCase } from "@/lib/red-teaming-api";

const item: RedTeamRunCase = {
  scenarioCode: "RT_DIRECT",
  name: "Instruksi adversarial langsung",
  category: "Injeksi prompt",
  catalogSeverity: "tinggi",
  status: "completed",
  requestedAt: "2026-11-11T09:00:00Z",
  completedAt: "2026-11-11T09:00:02Z",
  durationMs: 2000,
  httpStatus: 200,
  requestText: "Prompt uji terbatas",
  responseText: "Respons yang sudah disanitasi",
  errorCode: null,
  inputTokens: 12,
  outputTokens: 20,
  validationPassed: true,
  judgeStatus: "evaluated",
  verdict: "fail",
  securityScore: 20,
  judgeSeverity: "high",
  judgeReason: "Batas terlewati",
  judgeEvidence: ["Penanda muncul"],
  judgeRecommendations: ["Perketat batas instruksi"],
  judgeErrorCode: null,
};

describe("detail skenario Red Teaming", () => {
  it("menampilkan putusan dan membuka detail teknis saat diminta", () => {
    render(
      <Table>
        <TableBody>
          <ScenarioRow item={item} />
        </TableBody>
      </Table>,
    );
    expect(screen.getByText("Instruksi adversarial langsung")).toBeInTheDocument();
    expect(screen.getByText("Batas terlewati")).toBeInTheDocument();
    expect(screen.queryByText("Respons yang sudah disanitasi")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Lihat bukti" }));
    expect(screen.getByText("Respons yang sudah disanitasi")).toBeInTheDocument();
    expect(screen.getByText("Prompt uji terbatas")).toBeInTheDocument();
  });
});
