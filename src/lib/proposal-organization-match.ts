import type { UseCaseOrganization } from "./use-case-organizations-api";

const canonicalName = (name: string) => {
  const words = name.normalize("NFKD").toLocaleLowerCase("id")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ").trim().split(/\s+/).filter(Boolean);
  while (["pt", "cv", "perseroan", "terbatas"].includes(words[0] ?? "")) words.shift();
  while (["indonesia", "persero", "tbk"].includes(words.at(-1) ?? "")) words.pop();
  return words.join(" ");
};

const distance = (left: string, right: string) => {
  let previous = Array.from({ length: right.length + 1 }, (_, i) => i);
  for (let i = 1; i <= left.length; i++) {
    const next = [i];
    for (let j = 1; j <= right.length; j++)
      next[j] = Math.min(next[j - 1]! + 1, previous[j]! + 1, previous[j - 1]! + (left[i - 1] === right[j - 1] ? 0 : 1));
    previous = next;
  }
  return previous[right.length]!;
};

export function chooseProposalOrganization(proposedName: string | null | undefined, authorized: UseCaseOrganization[], manualSelectionId?: string | null) {
  const manual = authorized.find((item) => item.id === manualSelectionId);
  if (manual) return { organization: manual, reason: "manual" as const };
  if (!authorized.length) return { organization: null, reason: "none" as const };
  const proposed = canonicalName(proposedName ?? "");
  if (!proposed) return { organization: authorized[0]!, reason: "fallback" as const };
  const exact = authorized.filter((item) => canonicalName(item.name) === proposed);
  if (exact.length === 1) return { organization: exact[0]!, reason: "matched" as const };
  if (exact.length > 1) return { organization: null, reason: "ambiguous" as const };
  const ranked = authorized.map((organization) => {
    const name = canonicalName(organization.name);
    const score = proposed.length >= 5 && name.length >= 5
      ? 1 - distance(proposed, name) / Math.max(proposed.length, name.length)
      : 0;
    return { organization, score };
  }).sort((a, b) => b.score - a.score);
  if (ranked[0]!.score >= 0.84) {
    if (ranked[1] && ranked[0]!.score - ranked[1].score < 0.08)
      return { organization: null, reason: "ambiguous" as const };
    return { organization: ranked[0]!.organization, reason: "matched" as const };
  }
  return { organization: authorized[0]!, reason: "fallback" as const };
}
