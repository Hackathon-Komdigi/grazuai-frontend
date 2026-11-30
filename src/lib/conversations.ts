import { useInfiniteQuery, useQuery, useQueryClient } from "@tanstack/react-query";
import { grazuRequest, initializeGuestChat } from "./grazu-api";
import { rememberGuestSelection, takeTransferredSelection } from "./chat-view-state";

export type Citation = {
  citationId: string;
  chunkId: string;
  documentId: string;
  versionId: string;
  title: string;
  versionNumber: number;
  article: string | null;
  clause: string | null;
  sourcePages: number[];
  excerpt: string;
  excerptTruncated: boolean;
  downloadPath: string;
  originalFilename: string;
  mimeType: string;
};
export type ChatResponse = {
  answer: string | null;
  generalAnswer?: string | null;
  answerMode: "platform" | "general_ai" | "regulatory_rag" | "out_of_scope";
  generationStatus: string;
  responderMode: "ai_bot";
  citations: Citation[];
  evidence: Citation[];
  notice: string;
  retrievalStatus: string;
  retrievalMode: string;
  contextLimited: boolean;
};
export type Conversation = {
  id: string;
  title: string;
  useCaseId: string | null;
  useCaseTitle?: string | null;
  scopeType?: "all_use_cases" | "specific_use_case";
  createdAt: string;
  updatedAt: string;
};
export type Message = {
  id: string;
  turnId: string;
  requestId: string;
  ordinal: number;
  role: "user" | "assistant";
  content: string | null;
  result?: ChatResponse;
  status: "pending" | "completed" | "failed" | "cancelled";
  useCaseId: string | null;
  createdAt: string;
};
export type MessagePage = { conversation: Conversation; items: Message[]; hasMore: boolean };
type ListPage = { items: Conversation[]; page: number; hasMore: boolean };
export const initialChatSuggestions = [
  "Bagaimana mendaftarkan use case AI?",
  "Bagaimana alur asesmen etika AI?",
  "Apa tahapan penilaian risiko AI?",
  "Bagaimana mencari regulasi AI?",
] as const;
export function useConversations(scope: string, guest: boolean) {
  const client = useQueryClient();
  const ready = async () => {
    if (guest) await initializeGuestChat();
  };
  const list = useInfiniteQuery({
    queryKey: ["conversations", scope],
    initialPageParam: 1,
    queryFn: async ({ pageParam, signal }) => {
      await ready();
      return grazuRequest<ListPage>(`/knowledge/conversations?page=${pageParam}`, {
        signal: AbortSignal.any([signal, AbortSignal.timeout(15_000)]),
      });
    },
    getNextPageParam: (page) => (page.hasMore ? page.page + 1 : undefined),
    retry: false,
  });
  const selection = useQuery({
    queryKey: ["conversation-selection", scope],
    queryFn: () => ({ id: null as string | null, initialized: false }),
    initialData: () => {
      const transferred = guest ? null : takeTransferredSelection();
      return { id: transferred, initialized: !!transferred };
    },
    staleTime: Infinity,
  });
  const select = (id: string | null) => {
    client.setQueryData(["conversation-selection", scope], { id, initialized: true });
    if (guest) rememberGuestSelection(id);
    void client.cancelQueries({ queryKey: ["conversation-messages", scope], exact: false });
  };
  const current = selection.data.initialized
    ? selection.data.id
    : (list.data?.pages[0]?.items[0]?.id ?? null);
  const messages = useInfiniteQuery({
    queryKey: ["conversation-messages", scope, current],
    enabled: !!current,
    initialPageParam: null as number | null,
    queryFn: async ({ pageParam, signal }) => {
      await ready();
      return grazuRequest<MessagePage>(
        `/knowledge/conversations/${current}/messages${pageParam ? `?before=${pageParam}` : ""}`,
        { signal: AbortSignal.any([signal, AbortSignal.timeout(15_000)]) },
      );
    },
    getNextPageParam: (page) => (page.hasMore ? page.items[0]?.ordinal : undefined),
    refetchInterval: (query) =>
      query.state.data?.pages.some((page) => page.items.some((m) => m.status === "pending"))
        ? 1500
        : false,
    retry: false,
  });
  const useCases = useQuery({
    queryKey: ["conversation-use-cases", scope],
    queryFn: async ({ signal }) => {
      await ready();
      return grazuRequest<{
        available: boolean;
        items: { id: string; name: string }[];
        retrievalAvailable: boolean;
        notice: string;
      }>("/knowledge/chat/use-cases", { signal });
    },
    enabled: !guest,
    retry: false,
  });
  const refresh = async (id = current) => {
    await Promise.all([
      client.invalidateQueries({ queryKey: ["conversations", scope] }),
      ...(id ? [client.invalidateQueries({ queryKey: ["conversation-messages", scope, id] })] : []),
    ]);
  };
  const create = async (signal: AbortSignal, useCaseId: string | null) => {
    await ready();
    if (signal.aborted) throw new DOMException("Request cancelled", "AbortError");
    const conversation = await grazuRequest<Conversation>("/knowledge/conversations", {
      method: "POST",
      body: JSON.stringify({ useCaseId }),
      signal: AbortSignal.any([signal, AbortSignal.timeout(15_000)]),
    });
    if (signal.aborted) throw new DOMException("Request cancelled", "AbortError");
    select(conversation.id);
    await client.invalidateQueries({ queryKey: ["conversations", scope] });
    return conversation.id;
  };
  return { list, messages, useCases, current, select, refresh, create };
}
