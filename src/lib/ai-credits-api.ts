import { grazuRequest } from "./grazu-api";

export type CreditPeriod = "daily" | "weekly" | "monthly" | "yearly";
export interface AICreditSettings {
  initialCredit: number;
  refillAmount: number;
  refillPeriod: CreditPeriod;
  anchorDate: string;
  refillHour: number;
  refillWeekday: number;
  refillMonthDay: number;
  refillYearMonth: number;
  refillYearDay: number;
  minimumBalance: number;
  maximumBalance: number;
  revision: number;
  nextRefillAt: string | null;
}

export function getAICreditSettings(signal?: AbortSignal) {
  return grazuRequest<AICreditSettings>("/admin/ai-credits/settings", signal ? { signal } : {});
}

export function updateAICreditSettings(input: AICreditSettings) {
  return grazuRequest<AICreditSettings>("/admin/ai-credits/settings", {
    method: "PUT",
    body: JSON.stringify(input),
  });
}

export function adjustOrganizationAICredit(id: string, balance: number, expectedBalance: number) {
  return grazuRequest<{ balance: number }>(`/admin/organizations/${encodeURIComponent(id)}/ai-credit`, {
    method: "PUT",
    body: JSON.stringify({ balance, expectedBalance }),
  });
}
