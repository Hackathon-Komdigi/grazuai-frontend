import DOMPurify from "dompurify";

/**
 * HTML helpers for the news editor. Article content is stored as sanitized HTML;
 * legacy articles may still hold the earlier Markdown subset and are converted on load.
 * Sanitizing requires a browser DOM — call these only on the client.
 */

export const ALLOWED_TAGS = [
  "p",
  "br",
  "h1",
  "h2",
  "h3",
  "strong",
  "b",
  "em",
  "i",
  "u",
  "s",
  "del",
  "sub",
  "sup",
  "mark",
  "span",
  "a",
  "ul",
  "ol",
  "li",
  "blockquote",
  "hr",
  "img",
  "table",
  "thead",
  "tbody",
  "tr",
  "th",
  "td",
  "colgroup",
  "col",
  "code",
  "pre",
];
export const ALLOWED_ATTR = [
  "href",
  "target",
  "rel",
  "src",
  "alt",
  "title",
  "style",
  "colspan",
  "rowspan",
  "colwidth",
  "data-color",
  "start",
  "width",
];
const VOID = new Set(["br", "hr", "img", "col", "input", "meta", "link", "source", "wbr"]);
const SAFE_URL = /^(https?:|mailto:|\/|#)/i;
const SAFE_STYLE = /^(color|background-color|text-align|padding-left|margin-left)\s*:/i;

export const isHtmlContent = (s: string) => /^\s*</.test(s);

let hooked = false;
function ensureHooks() {
  if (hooked) return;
  hooked = true;
  DOMPurify.addHook("uponSanitizeAttribute", (_node, data) => {
    if (
      (data.attrName === "href" || data.attrName === "src") &&
      !SAFE_URL.test(data.attrValue.trim())
    ) {
      data.keepAttr = false;
    }
    if (data.attrName === "style") {
      const kept = data.attrValue
        .split(";")
        .map((d) => d.trim())
        .filter((d) => d && SAFE_STYLE.test(d) && !/url\(|expression/i.test(d));
      if (kept.length) data.attrValue = kept.join("; ");
      else data.keepAttr = false;
    }
  });
  DOMPurify.addHook("afterSanitizeAttributes", (node) => {
    if (node.tagName === "A" && node.getAttribute("href")) {
      node.setAttribute("target", "_blank");
      node.setAttribute("rel", "noopener noreferrer nofollow");
    }
  });
}

export function sanitizeNewsHtml(html: string): { html: string; removed: string[] } {
  ensureHooks();
  const out = DOMPurify.sanitize(html, { ALLOWED_TAGS, ALLOWED_ATTR, ALLOW_DATA_ATTR: false });
  const removed = new Set<string>();
  for (const r of DOMPurify.removed as Array<{ element?: Element; attribute?: Attr | null }>) {
    if (r.attribute) removed.add(`atribut "${r.attribute.name}"`);
    else if (r.element?.nodeName && !["#text", "BODY", "HTML", "HEAD"].includes(r.element.nodeName))
      removed.add(`<${r.element.nodeName.toLowerCase()}>`);
  }
  return { html: out, removed: [...removed] };
}

/** Detects structural problems (unclosed / mismatched tags) that the browser would silently "fix". */
export function findMalformed(html: string): string | null {
  const stack: string[] = [];
  const re = /<\/?([a-zA-Z][a-zA-Z0-9]*)\b[^>]*?(\/?)>/g;
  const stripped = html.replace(/<!--[\s\S]*?-->/g, "");
  if (/<[a-zA-Z][^>]*$/.test(stripped)) return 'Ada tag yang tidak ditutup dengan tanda ">".';
  let m: RegExpExecArray | null;
  while ((m = re.exec(stripped))) {
    const tag = m[1]!.toLowerCase();
    if (VOID.has(tag) || m[2] === "/") continue;
    if (m[0].startsWith("</")) {
      const top = stack.pop();
      if (top !== tag)
        return top
          ? `Tag penutup </${tag}> tidak cocok dengan <${top}> yang masih terbuka.`
          : `Tag penutup </${tag}> tidak memiliki tag pembuka.`;
    } else stack.push(tag);
  }
  if (stack.length) return `Tag <${stack[stack.length - 1]}> belum ditutup.`;
  return null;
}

export type HtmlCheck =
  { ok: true; html: string } | { ok: false; message: string; sanitized?: string };

export function checkNewsHtml(raw: string): HtmlCheck {
  const malformed = findMalformed(raw);
  if (malformed) return { ok: false, message: `HTML tidak valid: ${malformed}` };
  const { html, removed } = sanitizeNewsHtml(raw);
  if (removed.length)
    return {
      ok: false,
      message: `HTML berisi elemen yang tidak diizinkan atau tidak aman: ${removed.slice(0, 6).join(", ")}. Hapus elemen tersebut atau gunakan "Bersihkan otomatis".`,
      sanitized: html,
    };
  return { ok: true, html };
}

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function mdInline(t: string): string {
  return esc(t)
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/\*(.+?)\*/g, "<em>$1</em>")
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_m, txt, url) =>
      SAFE_URL.test(url) ? `<a href="${url}">${txt}</a>` : txt,
    );
}

/** Converts the legacy Markdown subset into HTML so old articles open in the visual editor. */
export function markdownToHtml(md: string): string {
  const lines = md.replace(/\r/g, "").split("\n");
  const out: string[] = [];
  let i = 0;
  while (i < lines.length) {
    const l = lines[i] ?? "";
    if (!l.trim()) {
      i++;
      continue;
    }
    if (l.startsWith("### ")) {
      out.push(`<h3>${mdInline(l.slice(4))}</h3>`);
      i++;
      continue;
    }
    if (l.startsWith("## ")) {
      out.push(`<h2>${mdInline(l.slice(3))}</h2>`);
      i++;
      continue;
    }
    if (l.startsWith("> ")) {
      const q: string[] = [];
      while (i < lines.length && (lines[i] ?? "").startsWith("> "))
        q.push((lines[i++] ?? "").slice(2));
      out.push(`<blockquote><p>${mdInline(q.join(" "))}</p></blockquote>`);
      continue;
    }
    const list = (re: RegExp, tag: string) => {
      const items: string[] = [];
      while (i < lines.length && re.test(lines[i] ?? ""))
        items.push(`<li><p>${mdInline((lines[i++] ?? "").replace(re, ""))}</p></li>`);
      out.push(`<${tag}>${items.join("")}</${tag}>`);
    };
    if (/^[-*] /.test(l)) {
      list(/^[-*] /, "ul");
      continue;
    }
    if (/^\d+\. /.test(l)) {
      list(/^\d+\. /, "ol");
      continue;
    }
    const p: string[] = [];
    while (
      i < lines.length &&
      (lines[i] ?? "").trim() &&
      !/^(#{2,3} |> |[-*] |\d+\. )/.test(lines[i] ?? "")
    )
      p.push(lines[i++] ?? "");
    out.push(`<p>${mdInline(p.join(" "))}</p>`);
  }
  return out.join("");
}

export const toEditorHtml = (content: string) =>
  !content.trim() ? "" : isHtmlContent(content) ? content : markdownToHtml(content);

const BLOCK = new Set([
  "p",
  "h1",
  "h2",
  "h3",
  "ul",
  "ol",
  "li",
  "blockquote",
  "hr",
  "table",
  "thead",
  "tbody",
  "tr",
  "th",
  "td",
  "colgroup",
  "col",
  "pre",
  "img",
]);

/** Pretty-prints HTML (one block per line, nested indentation) for the source editor. */
export function formatHtml(html: string): string {
  const tokens = html.split(/(<[^>]+>)/g).filter((t) => t !== "");
  const lines: string[] = [];
  let depth = 0;
  let cur = "";
  const flush = () => {
    if (cur.trim()) lines.push("  ".repeat(depth) + cur.trim());
    cur = "";
  };
  for (const t of tokens) {
    const m = /^<(\/?)([a-zA-Z0-9]+)/.exec(t);
    const tag = m?.[2]?.toLowerCase();
    if (!tag || !BLOCK.has(tag) || false) {
      cur += t;
      continue;
    }
    const closing = m![1] === "/";
    const inlineBlock = ["p", "h1", "h2", "h3"].includes(tag);
    if (inlineBlock) {
      if (!closing) {
        flush();
        cur = t;
      } else {
        cur += t;
        flush();
      }
      continue;
    }
    if (closing) {
      flush();
      depth = Math.max(0, depth - 1);
      lines.push("  ".repeat(depth) + t);
    } else if (VOID.has(tag) || t.endsWith("/>")) {
      flush();
      lines.push("  ".repeat(depth) + t);
    } else {
      flush();
      lines.push("  ".repeat(depth) + t);
      depth++;
    }
  }
  flush();
  return lines.join("\n");
}

/** Collapses formatting whitespace between tags before parsing source back into the editor. */
export const compactHtml = (html: string) => html.replace(/>\s*\n\s*</g, "><").trim();
