import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AssessmentStartButton } from "@/components/grazu/assessment-start-button";

afterEach(cleanup);

describe("konfirmasi menjalankan asesmen", () => {
  it("hanya menjalankan asesmen setelah pengguna menyetujui", () => {
    const onConfirm = vi.fn();
    render(<AssessmentStartButton name="Penilaian Risiko" buttonLabel="Jalankan Penilaian Risiko" onConfirm={onConfirm} />);
    fireEvent.click(screen.getByRole("button", { name: "Jalankan Penilaian Risiko" }));
    expect(screen.getByText("Asesmen ini akan menggunakan 1 Kredit AI.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Batalkan" }));
    expect(onConfirm).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Jalankan Penilaian Risiko" }));
    fireEvent.click(screen.getByRole("button", { name: "Setuju dan Jalankan Penilaian Risiko" }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it("menjelaskan pengecualian kredit admin platform", () => {
    render(<AssessmentStartButton name="AI DevSecOps" buttonLabel="Jalankan Penilaian AI DevSecOps" adminExempt onConfirm={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Jalankan Penilaian AI DevSecOps" }));
    expect(screen.getByText("Sebagai admin platform, asesmen ini tidak mengurangi Kredit AI organisasi.")).toBeInTheDocument();
  });
});
