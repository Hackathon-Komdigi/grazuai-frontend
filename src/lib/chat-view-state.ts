import { useSyncExternalStore } from "react";

type ViewState = { draft: string; expanded: boolean; draftUseCaseId: string | null };
const values = new Map<string, ViewState>();
const listeners = new Map<string, Set<() => void>>();
const empty: ViewState = { draft: "", expanded: false, draftUseCaseId: null };
const openSources = new Map<string, boolean>();
const scrollPositions = new Map<string, number>();
export function getChatScroll(scope: string, conversationId: string | null) {
  return scrollPositions.get(`${scope}:${conversationId ?? "draft"}`);
}
export function setChatScroll(scope: string, conversationId: string | null, position: number) {
  scrollPositions.set(`${scope}:${conversationId ?? "draft"}`, position);
}
export function sourceOpen(scope: string, key: string) {
  return openSources.get(`${scope}:${key}`) ?? false;
}
export function setSourceOpen(scope: string, key: string, open: boolean) {
  openSources.set(`${scope}:${key}`, open);
}
let guestSelection: string | null = null;
let transferredSelection: string | null = null;
export function rememberGuestSelection(id: string | null) {
  guestSelection = id;
}
export function markGuestSelectionTransferred() {
  transferredSelection = guestSelection;
  guestSelection = null;
}
export function takeTransferredSelection() {
  const id = transferredSelection;
  transferredSelection = null;
  return id;
}
export function setChatViewState(scope: string, patch: Partial<ViewState>) {
  values.set(scope, { ...(values.get(scope) ?? empty), ...patch });
  listeners.get(scope)?.forEach((notify) => notify());
}
export function useChatViewState(scope: string) {
  return useSyncExternalStore(
    (notify) => {
      const group = listeners.get(scope) ?? new Set();
      group.add(notify);
      listeners.set(scope, group);
      return () => {
        group.delete(notify);
        if (!group.size) listeners.delete(scope);
      };
    },
    () => values.get(scope) ?? empty,
    () => empty,
  );
}
export function clearChatViewState() {
  values.clear();
  openSources.clear();
  scrollPositions.clear();
  guestSelection = null;
  transferredSelection = null;
  listeners.forEach((group) => group.forEach((notify) => notify()));
}
