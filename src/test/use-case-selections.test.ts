import { describe, expect, it } from "vitest";
import { displayUseCaseSelections, normalizeUseCaseSelections } from "@/lib/use-case-selections";
import {
  coordinatorContact,
  emptyLLMConfiguration,
  validateLLMConfiguration,
} from "@/lib/llm-config";

describe("pilihan registrasi use case", () => {
  it("membaca data lama dan menjaga kategori unik", () => {
    expect(normalizeUseCaseSelections(undefined, "Masyarakat Umum")).toEqual(["Masyarakat Umum"]);
    expect(normalizeUseCaseSelections(["Data Teks", "data teks", "Data Gambar"], "lama")).toEqual([
      "Data Teks",
      "Data Gambar",
    ]);
    expect(displayUseCaseSelections(["Data Teks", "Data Gambar"])).toBe("Data Teks · Data Gambar");
  });

  it("membaca kontak lama dan memvalidasi email baru", () => {
    const config = emptyLLMConfiguration();
    expect(
      coordinatorContact({ ...config.authorization, contactPerson: "Budi <budi@organisasi.id>" }),
    ).toEqual({ name: "Budi", email: "budi@organisasi.id" });
    config.authorization.coordinatorEmail = "bukan-email";
    expect(
      validateLLMConfiguration("Large language model", config).authorizationEmail,
    ).toBeTruthy();
  });
});
