import { useEffect, useState, type ReactNode } from "react";

/**
 * Safe renderer for the news editor's lightweight markup (Markdown subset).
 * Produces React elements only — never injects raw HTML.
 * Supported: ## / ### headings, > quotes, - / 1. lists, **bold**, *italic*, [text](https://url).
 */
const safeUrl = (u: string) => (/^(https?:\/\/|mailto:|\/)/i.test(u) ? u : null);

function inline(text: string, key = 0): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /\*\*(.+?)\*\*|\*(.+?)\*|\[([^\]]+)\]\(([^)\s]+)\)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const k = `${key}-${i++}`;
    if (m[1] !== undefined) out.push(<strong key={k}>{inline(m[1], i)}</strong>);
    else if (m[2] !== undefined) out.push(<em key={k}>{inline(m[2], i)}</em>);
    else {
      const href = safeUrl(m[4] ?? "");
      out.push(
        href ? (
          <a
            key={k}
            href={href}
            target="_blank"
            rel="noopener noreferrer nofollow"
            className="text-link underline"
          >
            {m[3]}
          </a>
        ) : (
          m[3]
        ),
      );
    }
    last = re.lastIndex;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

function HtmlContent({ source, className }: { source: string; className: string }) {
  const [html, setHtml] = useState<string | null>(null);
  useEffect(() => {
    // Sanitizer needs the browser DOM, so sanitized HTML is rendered after hydration only.
    let alive = true;
    import("@/lib/news-html").then((m) => alive && setHtml(m.sanitizeNewsHtml(source).html));
    return () => {
      alive = false;
    };
  }, [source]);
  if (html === null) return <div className={`news-rich min-h-24 ${className}`} aria-busy="true" />;
  return <div className={`news-rich ${className}`} dangerouslySetInnerHTML={{ __html: html }} />;
}

export function NewsContent({ source, className = "" }: { source: string; className?: string }) {
  if (/^\s*</.test(source)) return <HtmlContent source={source} className={className} />;
  const lines = source.replace(/\r/g, "").split("\n");
  const blocks: ReactNode[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i] ?? "";
    const k = `b${i}`;
    if (!line.trim()) {
      i++;
      continue;
    }
    if (line.startsWith("### ")) {
      blocks.push(
        <h3 key={k} className="mt-6 text-lg font-semibold">
          {inline(line.slice(4))}
        </h3>,
      );
      i++;
      continue;
    }
    if (line.startsWith("## ")) {
      blocks.push(
        <h2 key={k} className="mt-8 text-xl font-semibold">
          {inline(line.slice(3))}
        </h2>,
      );
      i++;
      continue;
    }
    const collect = (test: (l: string) => boolean, strip: (l: string) => string) => {
      const items: string[] = [];
      while (i < lines.length && test(lines[i] ?? "")) items.push(strip(lines[i++] ?? ""));
      return items;
    };
    if (line.startsWith(">")) {
      const q = collect(
        (l) => l.startsWith(">"),
        (l) => l.replace(/^>\s?/, ""),
      );
      blocks.push(
        <blockquote
          key={k}
          className="mt-5 border-l-4 border-primary/50 pl-4 italic text-muted-foreground"
        >
          {inline(q.join(" "))}
        </blockquote>,
      );
      continue;
    }
    if (/^[-*]\s/.test(line)) {
      const items = collect(
        (l) => /^[-*]\s/.test(l),
        (l) => l.slice(2),
      );
      blocks.push(
        <ul key={k} className="mt-4 list-disc space-y-1 pl-6">
          {items.map((t, j) => (
            <li key={j}>{inline(t)}</li>
          ))}
        </ul>,
      );
      continue;
    }
    if (/^\d+\.\s/.test(line)) {
      const items = collect(
        (l) => /^\d+\.\s/.test(l),
        (l) => l.replace(/^\d+\.\s/, ""),
      );
      blocks.push(
        <ol key={k} className="mt-4 list-decimal space-y-1 pl-6">
          {items.map((t, j) => (
            <li key={j}>{inline(t)}</li>
          ))}
        </ol>,
      );
      continue;
    }
    const para = collect(
      (l) => !!l.trim() && !/^(#{2,3} |>|[-*]\s|\d+\.\s)/.test(l),
      (l) => l,
    );
    blocks.push(
      <p key={k} className="mt-4 leading-7">
        {inline(para.join(" "))}
      </p>,
    );
  }
  return <div className={`text-base ${className}`}>{blocks}</div>;
}
