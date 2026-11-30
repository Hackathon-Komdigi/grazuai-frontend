import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeRaw from "rehype-raw";
import rehypeSanitize from "rehype-sanitize";
import type { ChatResponse, Citation } from "@/lib/conversations";
import { PolicyFileActions } from "./policy-file-actions";
import { setSourceOpen, sourceOpen } from "@/lib/chat-view-state";

const ignoredNotices = new Set([
  "Penjelasan umum dari pengetahuan model, bukan kesimpulan hukum atau kutipan dokumen unggahan.",
  "Jawaban berdasarkan bukti yang tersedia. Penanda sumber telah divalidasi; kesesuaian setiap klaim tetap perlu ditinjau.",
]);
const schema = {
  tagNames: [
    "p",
    "strong",
    "em",
    "b",
    "i",
    "h1",
    "h2",
    "h3",
    "h4",
    "blockquote",
    "ul",
    "ol",
    "li",
    "br",
    "hr",
    "table",
    "thead",
    "tbody",
    "tr",
    "th",
    "td",
    "pre",
    "code",
    "a",
    "del",
  ],
  attributes: { a: ["href", "title"], th: ["align"], td: ["align"], code: ["className"] },
  protocols: { href: ["http", "https", "mailto"] },
};
type Node = { type: string; value?: string; url?: string; children?: Node[] };
function citationPlugin(valid: Set<string>, messageId: string) {
  return () => (tree: Node) => {
    const walk = (node: Node) => {
      if (!node.children || node.type === "code" || node.type === "inlineCode") return;
      node.children = node.children.flatMap((child) => {
        if (child.type !== "text" || !child.value) {
          walk(child);
          return [child];
        }
        const parts: Node[] = [];
        let cursor = 0;
        for (const match of child.value.matchAll(/\[(S\d+)\]/g)) {
          const index = match.index ?? 0;
          if (index > cursor) parts.push({ type: "text", value: child.value.slice(cursor, index) });
          const label = match[1] ?? "";
          parts.push(
            valid.has(label)
              ? {
                  type: "link",
                  url: `#chat-source-${messageId}-${label}`,
                  children: [{ type: "text", value: `[${label}]` }],
                }
              : { type: "text", value: match[0] },
          );
          cursor = index + match[0].length;
        }
        if (cursor < child.value.length)
          parts.push({ type: "text", value: child.value.slice(cursor) });
        return parts.length ? parts : [child];
      });
    };
    walk(tree);
  };
}
export function RichChatText({
  text,
  response,
  messageId,
}: {
  text: string;
  response: ChatResponse;
  messageId: string;
}) {
  const evidence = [...response.evidence, ...response.citations];
  const byLabel = new Map(evidence.map((item) => [item.citationId, item]));
  return (
    <div className="min-w-0 break-words text-sm leading-relaxed [&_p]:my-2 [&_ul]:my-2 [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:my-2 [&_ol]:list-decimal [&_ol]:pl-6 [&_li]:my-1 [&_blockquote]:my-2 [&_blockquote]:border-l-2 [&_blockquote]:pl-3 [&_h1]:my-3 [&_h1]:text-lg [&_h2]:my-3 [&_h2]:text-base [&_h3]:my-2 [&_h3]:font-semibold [&_pre]:my-2 [&_pre]:max-w-full [&_pre]:overflow-x-auto [&_pre]:rounded [&_pre]:bg-muted [&_pre]:p-3 [&_code]:break-words [&_table]:block [&_table]:max-w-full [&_table]:overflow-x-auto [&_th]:border [&_th]:p-2 [&_td]:border [&_td]:p-2">
      <ReactMarkdown
        remarkPlugins={[remarkGfm, citationPlugin(new Set(byLabel.keys()), messageId)]}
        rehypePlugins={[rehypeRaw, [rehypeSanitize, schema]]}
        components={{
          a: ({ href, children }) => {
            const label = (href ?? "").startsWith(`#chat-source-${messageId}-`)
              ? href?.slice(`#chat-source-${messageId}-`.length)
              : undefined;
            const source = label ? byLabel.get(label) : undefined;
            return (
              <a
                href={href}
                title={
                  source
                    ? `Sumber ${label} · ${source.title}${source.sourcePages.length ? ` · Halaman ${source.sourcePages.join(", ")}` : ""}`
                    : undefined
                }
                className="rounded text-primary underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2"
                onClick={
                  source
                    ? (event) => {
                        event.preventDefault();
                        const target = document.getElementById(`chat-source-${messageId}-${label}`);
                        for (
                          let group = target?.closest("details");
                          group;
                          group = group.parentElement?.closest("details") ?? null
                        )
                          group.open = true;
                        target?.scrollIntoView({ block: "center", behavior: "smooth" });
                        target?.focus();
                      }
                    : undefined
                }
              >
                {children}
              </a>
            );
          },
        }}
      >
        {text}
      </ReactMarkdown>
    </div>
  );
}
export function ChatSources({
  response,
  messageId,
  scope = "",
}: {
  response: ChatResponse;
  messageId: string;
  scope?: string;
}) {
  const cited = new Set(response.citations.map((item) => item.citationId));
  const groups = new Map<string, Citation[]>();
  for (const item of [...response.evidence, ...response.citations]) {
    const key =
      item.documentId && item.versionId
        ? `${item.documentId}:${item.versionId}`
        : `unknown:${item.citationId}`;
    const group = groups.get(key) ?? [];
    if (!group.some((previous) => previous.chunkId === item.chunkId)) group.push(item);
    groups.set(key, group);
  }
  if (!groups.size) return null;
  return (
    <details
      className="rounded-md border p-3 text-xs"
      ref={(node) => {
        if (node) node.open = sourceOpen(scope, messageId);
      }}
      onToggle={(event) => setSourceOpen(scope, messageId, event.currentTarget.open)}
    >
      <summary className="cursor-pointer font-medium">
        {response.answer ? "Sumber dokumen pendukung" : "Dokumen ditemukan, belum disitasi"} (
        {groups.size})
      </summary>
      <div className="mt-3 space-y-4">
        {[...groups.values()].map((items, index) => {
          const first = items[0]!;
          const pages = [...new Set(items.flatMap((item) => item.sourcePages))].sort(
            (a, b) => a - b,
          );
          return (
            <section
              key={`${first.documentId}:${first.versionId}:${index}`}
              className="min-w-0 rounded-md border p-3"
            >
              <p className="font-medium">
                {first.title} · versi {first.versionNumber}
              </p>
              <p className="mt-1 text-muted-foreground">
                {pages.length ? `Halaman ${pages.join(", ")} · ` : ""}
                {items.length} kutipan
              </p>
              <div className="mt-2">
                <PolicyFileActions
                  documentId={first.documentId}
                  file={{
                    versionId: first.versionId,
                    versionNumber: first.versionNumber,
                    originalFilename: first.originalFilename,
                    mimeType: first.mimeType,
                  }}
                  admin={false}
                  title={first.title}
                  unavailableMessage="Sumber tidak lagi tersedia untuk akses Anda."
                />
              </div>
              <details
                className="mt-3"
                ref={(node) => {
                  if (node)
                    node.open = sourceOpen(
                      scope,
                      `${messageId}:${first.documentId}:${first.versionId}`,
                    );
                }}
                onToggle={(event) =>
                  setSourceOpen(
                    scope,
                    `${messageId}:${first.documentId}:${first.versionId}`,
                    event.currentTarget.open,
                  )
                }
              >
                <summary className="cursor-pointer">Lihat kutipan</summary>
                <div className="mt-2 space-y-3">
                  {items.map((item) => (
                    <div
                      key={`${item.chunkId}:${item.citationId}`}
                      id={`chat-source-${messageId}-${item.citationId}`}
                      tabIndex={-1}
                      className="rounded border p-2 focus:bg-accent"
                    >
                      <p className="font-medium">
                        [{item.citationId}]{" "}
                        {cited.has(item.citationId) ? "Disitasi" : "Konteks tambahan"}
                      </p>
                      <p className="break-all text-muted-foreground">ID kutipan: {item.chunkId}</p>
                      <p className="text-muted-foreground">
                        {[
                          item.article,
                          item.clause,
                          item.sourcePages.length ? `Halaman ${item.sourcePages.join(", ")}` : null,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                      <p className="mt-1 whitespace-pre-wrap break-words">
                        {item.excerpt}
                        {item.excerptTruncated ? "…" : ""}
                      </p>
                    </div>
                  ))}
                </div>
              </details>
            </section>
          );
        })}
      </div>
    </details>
  );
}
export function visibleChatNotice(notice: string) {
  return ignoredNotices.has(notice) ? "" : notice;
}
