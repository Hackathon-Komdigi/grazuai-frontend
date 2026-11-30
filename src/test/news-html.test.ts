// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { checkNewsHtml, compactHtml, formatHtml, markdownToHtml } from "@/lib/news-html";

describe("news HTML source", () => {
  it("rejects scripts and keeps the raw draft untouched", () => {
    const raw = "<p>Halo</p><script>alert(1)</script>";
    const r = checkNewsHtml(raw);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.sanitized).toBe("<p>Halo</p>");
  });
  it("rejects inline event handlers and javascript URLs", () => {
    expect(checkNewsHtml('<p onclick="x()">a</p>').ok).toBe(false);
    const r = checkNewsHtml('<a href="javascript:alert(1)">x</a>');
    if (r.ok) expect(r.html).not.toContain("javascript:");
  });
  it("flags unclosed tags as malformed", () => {
    expect(checkNewsHtml("<p><strong>teks</p>").ok).toBe(false);
  });
  it("accepts allowed formatting", () => {
    expect(checkNewsHtml("<h2>Judul</h2><p><strong>a</strong> <u>b</u></p>").ok).toBe(true);
  });
  it("format then compact round-trips without changes", () => {
    const h = "<h2>A</h2><ul><li><p>x <em>y</em></p></li></ul><p>z</p>";
    expect(compactHtml(formatHtml(h))).toBe(h);
    expect(compactHtml(formatHtml(compactHtml(formatHtml(h))))).toBe(h);
  });
  it("converts legacy markdown articles", () => {
    expect(markdownToHtml("## Sub\n\n**tebal**")).toBe("<h2>Sub</h2><p><strong>tebal</strong></p>");
  });
});
