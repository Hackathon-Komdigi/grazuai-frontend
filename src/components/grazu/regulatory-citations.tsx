import { Link } from "@tanstack/react-router";
import { ExternalLink } from "lucide-react";
import { validateCitations, viewerAccessLevels, type Citation } from "@/lib/regulatory-retrieval";
import { setPublicViewer, useRegulatoryDocuments } from "@/lib/regulations";

export function RegulatoryCitations({
  citations,
  role = "guest",
}: {
  citations: Citation[];
  role?: string;
}) {
  const documents = useRegulatoryDocuments();
  const { valid } = validateCitations(citations, viewerAccessLevels(role), documents);
  if (!valid.length) return null;
  return (
    <ol aria-label="Sumber regulasi" className="mt-3 space-y-3 border-t pt-3 text-xs">
      {valid.map((citation, index) => (
        <li
          key={`${citation.documentId}-${citation.revisionId}-${citation.chunkId ?? "source"}`}
          className="min-w-0 break-words rounded-md border bg-background p-3"
        >
          {citation.backendValidated ? (
            <Link
              to="/app/policy/$id"
              params={{ id: citation.documentId }}
              className="inline-flex min-h-11 items-center font-medium text-primary underline-offset-4 hover:underline"
            >
              [{index + 1}] {citation.title}
            </Link>
          ) : (
            <Link
              to="/regulasi/$id"
              params={{ id: citation.documentId }}
              onClick={() =>
                setPublicViewer(
                  role === "superadmin"
                    ? "superadmin"
                    : role === "admin" || role === "client"
                      ? "client"
                      : "guest",
                )
              }
              className="inline-flex min-h-11 items-center font-medium text-primary underline-offset-4 hover:underline"
            >
              [{index + 1}] {citation.title}
            </Link>
          )}
          <p className="leading-5 text-muted-foreground">
            Versi {citation.version} · {citation.reference}
          </p>
          {(citation.article || citation.clause) && (
            <p className="mt-1 text-muted-foreground">
              {[
                citation.article && `Pasal ${citation.article}`,
                citation.clause && `Ayat ${citation.clause}`,
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
          )}
          {citation.sourcePages?.length ? (
            <p className="mt-1 text-muted-foreground">
              Halaman sumber: {citation.sourcePages.join(", ")}
            </p>
          ) : citation.backendValidated ? (
            <p className="mt-1 text-muted-foreground">Nomor halaman tidak tersedia dari sumber.</p>
          ) : null}
          {citation.excerpt && (
            <details className="mt-2">
              <summary className="min-h-11 cursor-pointer py-2 font-medium">
                Lihat bukti pendukung
              </summary>
              <blockquote className="border-l-2 pl-3 leading-5 text-muted-foreground">
                {citation.excerpt}
              </blockquote>
            </details>
          )}
          {citation.officialUrl && (
            <a
              className="mt-2 inline-flex min-h-11 items-center gap-1 text-primary hover:underline"
              href={citation.officialUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              Sumber resmi <ExternalLink size={12} aria-hidden="true" />
            </a>
          )}
        </li>
      ))}
    </ol>
  );
}
