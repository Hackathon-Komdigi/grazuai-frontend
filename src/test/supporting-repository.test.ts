import { describe, expect, it } from "vitest";
import { normalizeSupportingRepository } from "@/lib/supporting-repository";
import { registrationSteps } from "@/lib/registration-form";

describe("Repositori Pendukung", () => {
  it("hanya menerima URL HTTPS repositori yang didukung", () => {
    expect(normalizeSupportingRepository(" https://github.com/org/repo.git/ ")).toBe(
      "https://github.com/org/repo.git",
    );
    expect(normalizeSupportingRepository("https://gitlab.com/group/subgroup/repo")).toBe(
      "https://gitlab.com/group/subgroup/repo",
    );
    expect(normalizeSupportingRepository("http://github.com/org/repo")).toBeNull();
    expect(normalizeSupportingRepository("https://github.com/org/repo?token=secret")).toBeNull();
    expect(normalizeSupportingRepository("https://github.com.evil.test/org/repo")).toBeNull();
  });

  it("menempatkan field opsional pada langkah Teknologi & Data", () => {
    expect(
      registrationSteps[2]?.fields.find((field) => field.key === "supportingRepositoryUrl"),
    ).toMatchObject({
      label: "Repositori Pendukung",
      optional: true,
    });
  });
});
