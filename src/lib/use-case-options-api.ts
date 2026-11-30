import { grazuRequest } from "./grazu-api";
import type { UseCaseOptionKind } from "./use-case-selections";

export interface UseCaseOption {
  id: string;
  kind: UseCaseOptionKind;
  name: string;
}

export function listUseCaseOptions(kind: UseCaseOptionKind, signal?: AbortSignal) {
  return grazuRequest<{ items: UseCaseOption[] }>(
    `/use-cases/options?kind=${kind}`,
    signal ? { signal } : {},
  );
}

export function createUseCaseOption(kind: UseCaseOptionKind, name: string) {
  return grazuRequest<UseCaseOption>("/use-cases/options", {
    method: "POST",
    body: JSON.stringify({ kind, name }),
  });
}
