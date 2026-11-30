export type UseCaseOptionKind = "target_user" | "data_type";

export function normalizeUseCaseSelections(values: unknown, legacy?: unknown): string[] {
  const source = Array.isArray(values) ? values : typeof legacy === "string" ? [legacy] : [];
  const seen = new Set<string>();
  return source.flatMap((value) => {
    if (typeof value !== "string") return [];
    const clean = value.trim();
    const key = clean.toLocaleLowerCase("id-ID");
    if (!clean || seen.has(key)) return [];
    seen.add(key);
    return [clean];
  });
}

export function displayUseCaseSelections(values: unknown, legacy?: unknown) {
  return normalizeUseCaseSelections(values, legacy).join(" · ") || "—";
}
