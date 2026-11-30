import { createFileRoute } from "@tanstack/react-router";
import { RegulatoryChat } from "@/components/grazu/regulatory-chat";
import { pageHead } from "@/lib/grazu-navigation";
export const Route = createFileRoute("/app/assistant")({
  validateSearch: (search): { conversation?: string } =>
    typeof search["conversation"] === "string" && /^[0-9a-f-]{36}$/i.test(search["conversation"])
      ? { conversation: search["conversation"] }
      : {},
  head: () =>
    pageHead("GRAZU AI Assistant", "Tanya regulasi berdasarkan bukti dan sumber yang diizinkan."),
  component: () => <RegulatoryChat requestedConversation={Route.useSearch().conversation} />,
});
