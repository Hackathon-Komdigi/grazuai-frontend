import type { UseCase } from "./use-cases";

export function formatUseCaseRegion(
  useCase: Pick<UseCase, "regionScope" | "provinceCode" | "cityCode" | "province" | "city">,
) {
  const labels = `${useCase.province} ${useCase.city}`.toLowerCase();
  if (
    useCase.regionScope === "GLOBAL" ||
    useCase.provinceCode === "GLOBAL" ||
    useCase.cityCode === "GLOBAL" ||
    labels.includes("global") ||
    labels.includes("internasional")
  ) {
    return "Global - Internasional";
  }
  if (
    useCase.regionScope === "NATIONAL" ||
    useCase.provinceCode === "NATIONAL" ||
    useCase.cityCode === "NATIONAL" ||
    labels.includes("nasional")
  ) {
    return "Nasional - Indonesia";
  }
  return (
    [useCase.city, useCase.province]
      .map((value) => value.trim())
      .filter(Boolean)
      .join(", ") || "—"
  );
}
