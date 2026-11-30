import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { ChatSources, RichChatText } from "@/components/grazu/chat-answer";
import type { ChatResponse, Citation } from "@/lib/conversations";
const citation = (
  chunkId: string,
  citationId: string,
  documentId = "doc-a",
  versionId = "version-a",
): Citation => ({
  citationId,
  chunkId,
  documentId,
  versionId,
  title: "Pedoman AI",
  versionNumber: 2,
  article: null,
  clause: null,
  sourcePages: [8],
  excerpt: `Kutipan ${chunkId}`,
  excerptTruncated: false,
  downloadPath: "",
  originalFilename: "source.pdf",
  mimeType: "application/pdf",
});
const response = (evidence: Citation[]): ChatResponse => ({
  answer: "Penjelasan berdasarkan sumber. [S1]",
  answerMode: "regulatory_rag",
  generationStatus: "completed",
  responderMode: "ai_bot",
  citations: evidence.slice(0, 1),
  evidence,
  notice: "",
  retrievalStatus: "",
  retrievalMode: "",
  contextLimited: false,
});
describe("chat answer presentation", () => {
  it("renders Markdown and removes executable HTML and URLs", () => {
    const result = renderToStaticMarkup(
      <RichChatText
        messageId="turn-1"
        response={response([])}
        text={
          '**Tebal**\n\n1. Satu\n2. Dua\n\n| A | B |\n|---|---|\n| x | y |\n\n<script>alert(1)</script><a href="javascript:alert(1)" onclick="alert(1)">unsafe</a><img src="https://tracker.example/x" />'
        }
      />,
    );
    expect(result).toContain("<strong>Tebal</strong>");
    expect(result).toContain("<ol>");
    expect(result).toContain("<table>");
    expect(result).not.toContain("<script");
    expect(result).not.toContain("javascript:");
    expect(result).not.toContain("onclick");
    expect(result).not.toContain("<img");
  });
  it("groups five chunks by document and version and scopes citation links", () => {
    const evidence = Array.from({ length: 5 }, (_, index) =>
      citation(`chunk-${index}`, `S${index + 1}`),
    );
    const sources = renderToStaticMarkup(
      <ChatSources response={response(evidence)} messageId="turn-a" />,
    );
    expect(sources).toContain("Sumber dokumen pendukung (1)");
    expect(sources).toContain("5 kutipan");
    const separate = renderToStaticMarkup(
      <ChatSources
        response={response([
          evidence[0]!,
          citation("other", "S2", "doc-b"),
          citation("other-version", "S3", "doc-a", "version-b"),
        ])}
        messageId="turn-b"
      />,
    );
    expect(separate).toContain("Sumber dokumen pendukung (3)");
    const answer = renderToStaticMarkup(
      <RichChatText
        response={response(evidence)}
        messageId="turn-a"
        text="[S1] and `[S2]` and [S9]"
      />,
    );
    expect(answer).toContain('href="#chat-source-turn-a-S1"');
    expect(answer).not.toContain('href="#chat-source-turn-a-S2"');
    expect(answer).not.toContain('href="#chat-source-turn-a-S9"');
  });
  it("does not label retrieved but uncited documents as supporting an answer", () => {
    const html = renderToStaticMarkup(
      <ChatSources
        response={{ ...response([citation("chunk-a", "S1")]), answer: null, citations: [] }}
        messageId="turn-c"
      />,
    );
    expect(html).toContain("Dokumen ditemukan, belum disitasi (1)");
    expect(html).not.toContain("Sumber dokumen pendukung");
  });
});
