import { describe, expect, it } from "vitest";
import { formatUseCaseRegion } from "@/lib/use-case-registry";

describe("wilayah pada registri use case", () => {
  it("meringkas cakupan nasional dan global tanpa label berulang", () => {
    expect(
      formatUseCaseRegion({
        regionScope: "NATIONAL",
        provinceCode: "NATIONAL",
        cityCode: "NATIONAL",
        city: "Indonesia - Nasional",
        province: "Indonesia - Nasional",
      }),
    ).toBe("Nasional - Indonesia");
    expect(
      formatUseCaseRegion({
        regionScope: "GLOBAL",
        provinceCode: "GLOBAL",
        cityCode: "GLOBAL",
        city: "Global - Internasional",
        province: "Global - Internasional",
      }),
    ).toBe("Global - Internasional");
    expect(
      formatUseCaseRegion({ city: "Indonesia - Nasional", province: "Indonesia - Nasional" }),
    ).toBe("Nasional - Indonesia");
  });

  it("mempertahankan kota dan provinsi untuk wilayah regional", () => {
    expect(
      formatUseCaseRegion({
        regionScope: "REGIONAL",
        city: "Kota Bandung",
        province: "Jawa Barat",
      }),
    ).toBe("Kota Bandung, Jawa Barat");
  });
});
