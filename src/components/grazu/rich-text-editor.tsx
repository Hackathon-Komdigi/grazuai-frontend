import { useEffect, useImperativeHandle, useRef, useState, type ReactNode, type Ref } from "react";
import { EditorContent, useEditor, useEditorState, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { TextAlign } from "@tiptap/extension-text-align";
import { TextStyle, Color, BackgroundColor } from "@tiptap/extension-text-style";
import { Subscript } from "@tiptap/extension-subscript";
import { Superscript } from "@tiptap/extension-superscript";
import { Image } from "@tiptap/extension-image";
import { Table, TableRow, TableHeader, TableCell } from "@tiptap/extension-table";
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Baseline,
  Bold,
  Code2,
  Eraser,
  Heading1,
  Heading2,
  Heading3,
  Highlighter,
  ImagePlus,
  IndentDecrease,
  IndentIncrease,
  Italic,
  Link2,
  List,
  ListOrdered,
  MoreHorizontal,
  Omega,
  Pilcrow,
  Quote,
  Redo2,
  SeparatorHorizontal,
  Strikethrough,
  Subscript as SubIcon,
  Superscript as SupIcon,
  Table as TableIcon,
  Underline,
  Undo2,
  Unlink,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import {
  checkNewsHtml,
  compactHtml,
  formatHtml,
  toEditorHtml,
  type HtmlCheck,
} from "@/lib/news-html";

export type EditorMode = "visual" | "html";
export type RichTextHandle = {
  /** Validates the HTML draft (when in source mode) and returns the content to save. */
  commit: () => HtmlCheck;
};

const COLORS = [
  "#0f172a",
  "#475569",
  "#dc2626",
  "#ea580c",
  "#ca8a04",
  "#16a34a",
  "#0891b2",
  "#2563eb",
  "#7c3aed",
  "#db2777",
];
const HIGHLIGHTS = ["#fef08a", "#bbf7d0", "#bae6fd", "#fecaca", "#e9d5ff", "#fed7aa"];
const SPECIAL = [
  "©",
  "®",
  "™",
  "°",
  "±",
  "×",
  "÷",
  "€",
  "£",
  "¥",
  "§",
  "¶",
  "•",
  "…",
  "–",
  "—",
  "«",
  "»",
  "“",
  "”",
  "←",
  "→",
  "↑",
  "↓",
  "✓",
  "★",
  "½",
  "¼",
  "²",
  "³",
];
const URL_OK = /^(https?:\/\/|mailto:)/i;
const normalize = (h: string) => (h === "<p></p>" ? "" : h);

function Btn({
  label,
  icon,
  active,
  disabled,
  onClick,
  shortcut,
}: {
  label: string;
  icon: ReactNode;
  active?: boolean | undefined;
  disabled?: boolean | undefined;
  onClick: () => void;
  shortcut?: string | undefined;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          type="button"
          variant={active ? "secondary" : "ghost"}
          size="icon"
          className={`h-8 w-8 ${active ? "text-primary ring-1 ring-primary/40" : ""}`}
          aria-label={label}
          aria-pressed={active}
          disabled={disabled}
          onMouseDown={(e) => e.preventDefault()}
          onClick={onClick}
        >
          {icon}
        </Button>
      </TooltipTrigger>
      <TooltipContent>
        {label}
        {shortcut ? ` (${shortcut})` : ""}
      </TooltipContent>
    </Tooltip>
  );
}
const Sep = () => <span className="mx-0.5 h-6 w-px shrink-0 bg-border" aria-hidden />;

export function RichTextEditor({
  id,
  value,
  onChange,
  ref,
  invalid,
}: {
  id?: string;
  value: string;
  onChange: (html: string) => void;
  ref?: Ref<RichTextHandle>;
  invalid?: boolean;
}) {
  const [mode, setMode] = useState<EditorMode>("visual");
  const [source, setSource] = useState("");
  const [srcError, setSrcError] = useState<{
    message: string;
    sanitized?: string | undefined;
  } | null>(null);
  const [linkOpen, setLinkOpen] = useState(false);
  const [imageOpen, setImageOpen] = useState(false);

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
        link: {
          openOnClick: false,
          autolink: true,
          protocols: ["http", "https", "mailto"],
          HTMLAttributes: { rel: "noopener noreferrer nofollow", target: "_blank" },
        },
      }),
      TextStyle,
      Color,
      BackgroundColor,
      Subscript,
      Superscript,
      TextAlign.configure({ types: ["heading", "paragraph"] }),
      Image.configure({ HTMLAttributes: { loading: "lazy" } }),
      Table.configure({ resizable: false }),
      TableRow,
      TableHeader,
      TableCell,
    ],
    content: toEditorHtml(value),
    editorProps: {
      attributes: {
        class: "news-rich min-h-[420px] px-4 py-3 outline-none",
        "aria-label": "Konten berita",
        role: "textbox",
        "aria-multiline": "true",
        ...(id ? { id } : {}),
      },
    },
    onUpdate: ({ editor }) => onChange(normalize(editor.getHTML())),
  });

  // Normalize legacy (Markdown) content to HTML once the editor is ready.
  useEffect(() => {
    if (editor && value && normalize(editor.getHTML()) !== value)
      onChange(normalize(editor.getHTML()));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editor]);

  function toHtml() {
    if (!editor) return;
    setSource(formatHtml(normalize(editor.getHTML())));
    setSrcError(null);
    setMode("html");
  }
  function applySource(html: string): boolean {
    const r = checkNewsHtml(compactHtml(html));
    if (!r.ok) {
      setSrcError({ message: r.message, sanitized: r.sanitized });
      return false;
    }
    editor?.commands.setContent(r.html, { emitUpdate: false });
    onChange(normalize(editor?.getHTML() ?? r.html));
    return true;
  }
  function toVisual() {
    if (applySource(source)) {
      setSrcError(null);
      setMode("visual");
      requestAnimationFrame(() => editor?.commands.focus());
    }
  }

  useImperativeHandle(ref, () => ({
    commit: () => {
      if (mode === "visual") return { ok: true, html: normalize(editor?.getHTML() ?? value) };
      const r = checkNewsHtml(compactHtml(source));
      if (!r.ok) {
        setSrcError({ message: r.message, sanitized: r.sanitized });
        return r;
      }
      applySource(source);
      return { ok: true, html: r.html };
    },
  }));

  return (
    <TooltipProvider delayDuration={300}>
      <div
        className={`overflow-hidden rounded-md border bg-background ${invalid ? "border-destructive" : ""}`}
      >
        <Toolbar
          editor={editor}
          mode={mode}
          onToggleMode={() => (mode === "visual" ? toHtml() : toVisual())}
          onLink={() => setLinkOpen(true)}
          onImage={() => setImageOpen(true)}
        />
        {mode === "visual" ? (
          <div className="max-h-[640px] overflow-y-auto">
            <EditorContent editor={editor} />
          </div>
        ) : (
          <SourceArea
            value={source}
            onChange={(v) => {
              setSource(v);
              setSrcError(null);
              onChange(v);
            }}
          />
        )}
        {srcError && (
          <div
            role="alert"
            className="space-y-2 border-t border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive"
          >
            <p>{srcError.message}</p>
            <p className="text-xs">
              Kode HTML Anda tetap tersimpan di editor. Perbaiki lalu klik tombol {"</>"} lagi.
            </p>
            {srcError.sanitized !== undefined && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  const f = formatHtml(srcError.sanitized!);
                  setSource(f);
                  setSrcError(null);
                }}
              >
                Bersihkan otomatis
              </Button>
            )}
          </div>
        )}
      </div>
      <LinkDialog open={linkOpen} onOpenChange={setLinkOpen} editor={editor} />
      <ImageDialog open={imageOpen} onOpenChange={setImageOpen} editor={editor} />
    </TooltipProvider>
  );
}

function Toolbar({
  editor,
  mode,
  onToggleMode,
  onLink,
  onImage,
}: {
  editor: Editor | null;
  mode: EditorMode;
  onToggleMode: () => void;
  onLink: () => void;
  onImage: () => void;
}) {
  const s = useEditorState({
    editor,
    selector: ({ editor: e }) =>
      e
        ? {
            bold: e.isActive("bold"),
            italic: e.isActive("italic"),
            underline: e.isActive("underline"),
            strike: e.isActive("strike"),
            sub: e.isActive("subscript"),
            sup: e.isActive("superscript"),
            p: e.isActive("paragraph"),
            h1: e.isActive("heading", { level: 1 }),
            h2: e.isActive("heading", { level: 2 }),
            h3: e.isActive("heading", { level: 3 }),
            quote: e.isActive("blockquote"),
            left: e.isActive({ textAlign: "left" }),
            center: e.isActive({ textAlign: "center" }),
            right: e.isActive({ textAlign: "right" }),
            justify: e.isActive({ textAlign: "justify" }),
            ul: e.isActive("bulletList"),
            ol: e.isActive("orderedList"),
            link: e.isActive("link"),
            table: e.isActive("table"),
            canUndo: e.can().undo(),
            canRedo: e.can().redo(),
            canSink: e.can().sinkListItem("listItem"),
            canLift: e.can().liftListItem("listItem"),
          }
        : null,
  });
  const html = mode === "html";
  const off = html || !editor;
  const c = () => editor!.chain().focus();

  const secondary = (
    <>
      <Btn
        label="Subskrip"
        icon={<SubIcon size={16} />}
        active={s?.sub}
        disabled={off}
        onClick={() => c().toggleSubscript().run()}
        shortcut="Ctrl+,"
      />
      <Btn
        label="Superskrip"
        icon={<SupIcon size={16} />}
        active={s?.sup}
        disabled={off}
        onClick={() => c().toggleSuperscript().run()}
        shortcut="Ctrl+."
      />
      <Sep />
      <Btn
        label="Rata kiri"
        icon={<AlignLeft size={16} />}
        active={s?.left}
        disabled={off}
        onClick={() => c().setTextAlign("left").run()}
        shortcut="Ctrl+Shift+L"
      />
      <Btn
        label="Rata tengah"
        icon={<AlignCenter size={16} />}
        active={s?.center}
        disabled={off}
        onClick={() => c().setTextAlign("center").run()}
        shortcut="Ctrl+Shift+E"
      />
      <Btn
        label="Rata kanan"
        icon={<AlignRight size={16} />}
        active={s?.right}
        disabled={off}
        onClick={() => c().setTextAlign("right").run()}
        shortcut="Ctrl+Shift+R"
      />
      <Btn
        label="Rata kiri-kanan"
        icon={<AlignJustify size={16} />}
        active={s?.justify}
        disabled={off}
        onClick={() => c().setTextAlign("justify").run()}
        shortcut="Ctrl+Shift+J"
      />
      <Btn
        label="Tambah indentasi (daftar)"
        icon={<IndentIncrease size={16} />}
        disabled={off || !s?.canSink}
        onClick={() => c().sinkListItem("listItem").run()}
        shortcut="Tab"
      />
      <Btn
        label="Kurangi indentasi (daftar)"
        icon={<IndentDecrease size={16} />}
        disabled={off || !s?.canLift}
        onClick={() => c().liftListItem("listItem").run()}
        shortcut="Shift+Tab"
      />
      <Sep />
      <SpecialChars editor={editor} disabled={off} />
    </>
  );

  return (
    <div
      role="toolbar"
      aria-label="Format teks"
      className="flex flex-wrap items-center gap-0.5 border-b bg-muted/40 p-1"
    >
      <Btn
        label="Urungkan"
        icon={<Undo2 size={16} />}
        disabled={off || !s?.canUndo}
        onClick={() => c().undo().run()}
        shortcut="Ctrl+Z"
      />
      <Btn
        label="Ulangi"
        icon={<Redo2 size={16} />}
        disabled={off || !s?.canRedo}
        onClick={() => c().redo().run()}
        shortcut="Ctrl+Y"
      />
      <Btn
        label="Hapus format"
        icon={<Eraser size={16} />}
        disabled={off}
        onClick={() => c().unsetAllMarks().clearNodes().run()}
      />
      <Sep />
      <Btn
        label="Tebal"
        icon={<Bold size={16} />}
        active={s?.bold}
        disabled={off}
        onClick={() => c().toggleBold().run()}
        shortcut="Ctrl+B"
      />
      <Btn
        label="Miring"
        icon={<Italic size={16} />}
        active={s?.italic}
        disabled={off}
        onClick={() => c().toggleItalic().run()}
        shortcut="Ctrl+I"
      />
      <Btn
        label="Garis bawah"
        icon={<Underline size={16} />}
        active={s?.underline}
        disabled={off}
        onClick={() => c().toggleUnderline().run()}
        shortcut="Ctrl+U"
      />
      <Btn
        label="Coret"
        icon={<Strikethrough size={16} />}
        active={s?.strike}
        disabled={off}
        onClick={() => c().toggleStrike().run()}
        shortcut="Ctrl+Shift+S"
      />
      <ColorPick
        label="Warna teks"
        icon={<Baseline size={16} />}
        colors={COLORS}
        disabled={off}
        onPick={(v) => (v ? c().setColor(v).run() : c().unsetColor().run())}
      />
      <ColorPick
        label="Warna sorotan"
        icon={<Highlighter size={16} />}
        colors={HIGHLIGHTS}
        disabled={off}
        onPick={(v) => (v ? c().setBackgroundColor(v).run() : c().unsetBackgroundColor().run())}
      />
      <Sep />
      <Btn
        label="Paragraf normal"
        icon={<Pilcrow size={16} />}
        active={s?.p && !s?.quote}
        disabled={off}
        onClick={() => c().setParagraph().run()}
        shortcut="Ctrl+Alt+0"
      />
      <Btn
        label="Judul 1"
        icon={<Heading1 size={16} />}
        active={s?.h1}
        disabled={off}
        onClick={() => c().toggleHeading({ level: 1 }).run()}
        shortcut="Ctrl+Alt+1"
      />
      <Btn
        label="Judul 2"
        icon={<Heading2 size={16} />}
        active={s?.h2}
        disabled={off}
        onClick={() => c().toggleHeading({ level: 2 }).run()}
        shortcut="Ctrl+Alt+2"
      />
      <Btn
        label="Judul 3"
        icon={<Heading3 size={16} />}
        active={s?.h3}
        disabled={off}
        onClick={() => c().toggleHeading({ level: 3 }).run()}
        shortcut="Ctrl+Alt+3"
      />
      <Btn
        label="Kutipan"
        icon={<Quote size={16} />}
        active={s?.quote}
        disabled={off}
        onClick={() => c().toggleBlockquote().run()}
        shortcut="Ctrl+Shift+B"
      />
      <Btn
        label="Garis horizontal"
        icon={<SeparatorHorizontal size={16} />}
        disabled={off}
        onClick={() => c().setHorizontalRule().run()}
      />
      <Sep />
      <Btn
        label="Daftar berpoin"
        icon={<List size={16} />}
        active={s?.ul}
        disabled={off}
        onClick={() => c().toggleBulletList().run()}
        shortcut="Ctrl+Shift+8"
      />
      <Btn
        label="Daftar bernomor"
        icon={<ListOrdered size={16} />}
        active={s?.ol}
        disabled={off}
        onClick={() => c().toggleOrderedList().run()}
        shortcut="Ctrl+Shift+7"
      />
      <div className="hidden items-center gap-0.5 md:flex">{secondary}</div>
      <Sep />
      <Btn
        label={s?.link ? "Edit tautan" : "Sisipkan tautan"}
        icon={<Link2 size={16} />}
        active={s?.link}
        disabled={off}
        onClick={onLink}
        shortcut="Ctrl+K"
      />
      {s?.link && (
        <Btn
          label="Hapus tautan"
          icon={<Unlink size={16} />}
          disabled={off}
          onClick={() => c().extendMarkRange("link").unsetLink().run()}
        />
      )}
      <Btn
        label="Sisipkan gambar"
        icon={<ImagePlus size={16} />}
        disabled={off}
        onClick={onImage}
      />
      <TableMenu editor={editor} disabled={off} inTable={!!s?.table} />
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-8 w-8 md:hidden"
            aria-label="Format lainnya"
            disabled={off}
          >
            <MoreHorizontal size={16} />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="flex max-w-[260px] flex-wrap gap-0.5 p-1">
          {secondary}
        </DropdownMenuContent>
      </DropdownMenu>
      <div className="ml-auto flex items-center gap-1 pl-1">
        <span className="hidden text-xs text-muted-foreground sm:inline">
          {html ? "Kode HTML" : "Editor Visual"}
        </span>
        <Btn
          label={html ? "Beralih ke Editor Visual" : "Beralih ke Kode HTML"}
          icon={<Code2 size={16} />}
          active={html}
          disabled={!editor}
          onClick={onToggleMode}
        />
      </div>
    </div>
  );
}

function ColorPick({
  label,
  icon,
  colors,
  disabled,
  onPick,
}: {
  label: string;
  icon: ReactNode;
  colors: string[];
  disabled: boolean;
  onPick: (c: string | null) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <Tooltip>
        <TooltipTrigger asChild>
          <PopoverTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              aria-label={label}
              disabled={disabled}
            >
              {icon}
            </Button>
          </PopoverTrigger>
        </TooltipTrigger>
        <TooltipContent>{label}</TooltipContent>
      </Tooltip>
      <PopoverContent className="w-auto p-2" onOpenAutoFocus={(e) => e.preventDefault()}>
        <div className="grid grid-cols-5 gap-1.5">
          {colors.map((col) => (
            <button
              key={col}
              type="button"
              aria-label={`${label} ${col}`}
              className="h-6 w-6 rounded border"
              style={{ backgroundColor: col }}
              onClick={() => {
                onPick(col);
                setOpen(false);
              }}
            />
          ))}
        </div>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="mt-2 w-full"
          onClick={() => {
            onPick(null);
            setOpen(false);
          }}
        >
          Hapus warna
        </Button>
      </PopoverContent>
    </Popover>
  );
}

function SpecialChars({ editor, disabled }: { editor: Editor | null; disabled: boolean }) {
  return (
    <Popover>
      <Tooltip>
        <TooltipTrigger asChild>
          <PopoverTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              aria-label="Karakter khusus"
              disabled={disabled}
            >
              <Omega size={16} />
            </Button>
          </PopoverTrigger>
        </TooltipTrigger>
        <TooltipContent>Karakter khusus</TooltipContent>
      </Tooltip>
      <PopoverContent className="w-auto p-2" onOpenAutoFocus={(e) => e.preventDefault()}>
        <div className="grid grid-cols-6 gap-1">
          {SPECIAL.map((ch) => (
            <button
              key={ch}
              type="button"
              className="h-8 w-8 rounded text-base hover:bg-muted"
              aria-label={`Sisipkan ${ch}`}
              onClick={() => editor?.chain().focus().insertContent(ch).run()}
            >
              {ch}
            </button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}

function TableMenu({
  editor,
  disabled,
  inTable,
}: {
  editor: Editor | null;
  disabled: boolean;
  inTable: boolean;
}) {
  const c = () => editor!.chain().focus();
  return (
    <DropdownMenu>
      <Tooltip>
        <TooltipTrigger asChild>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              variant={inTable ? "secondary" : "ghost"}
              size="icon"
              className="h-8 w-8"
              aria-label="Tabel"
              disabled={disabled}
            >
              <TableIcon size={16} />
            </Button>
          </DropdownMenuTrigger>
        </TooltipTrigger>
        <TooltipContent>Tabel</TooltipContent>
      </Tooltip>
      <DropdownMenuContent align="start">
        <DropdownMenuItem
          onSelect={() => c().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()}
        >
          Sisipkan tabel 3×3
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem disabled={!inTable} onSelect={() => c().addRowAfter().run()}>
          Tambah baris
        </DropdownMenuItem>
        <DropdownMenuItem disabled={!inTable} onSelect={() => c().deleteRow().run()}>
          Hapus baris
        </DropdownMenuItem>
        <DropdownMenuItem disabled={!inTable} onSelect={() => c().addColumnAfter().run()}>
          Tambah kolom
        </DropdownMenuItem>
        <DropdownMenuItem disabled={!inTable} onSelect={() => c().deleteColumn().run()}>
          Hapus kolom
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          disabled={!inTable}
          className="text-destructive"
          onSelect={() => c().deleteTable().run()}
        >
          Hapus tabel
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function LinkDialog({
  open,
  onOpenChange,
  editor,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  editor: Editor | null;
}) {
  const [url, setUrl] = useState("");
  const [err, setErr] = useState("");
  useEffect(() => {
    if (open && editor) {
      setUrl((editor.getAttributes("link")["href"] as string) ?? "https://");
      setErr("");
    }
  }, [open, editor]);
  useEffect(() => {
    if (!editor) return;
    const h = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k" && editor.isFocused) {
        e.preventDefault();
        onOpenChange(true);
      }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [editor, onOpenChange]);
  function submit() {
    const v = url.trim();
    if (!URL_OK.test(v)) {
      setErr("Tautan harus diawali https://, http://, atau mailto:");
      return;
    }
    const ch = editor!.chain().focus().extendMarkRange("link");
    if (editor!.state.selection.empty && !editor!.isActive("link"))
      editor!
        .chain()
        .focus()
        .insertContent(`<a href="${v.replace(/"/g, "&quot;")}">${v.replace(/</g, "&lt;")}</a>`)
        .run();
    else ch.setLink({ href: v }).run();
    onOpenChange(false);
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Tautan</DialogTitle>
        </DialogHeader>
        <div>
          <Label htmlFor="rte-link">URL tautan</Label>
          <Input
            id="rte-link"
            className="mt-1.5"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), submit())}
          />
          {err && (
            <p className="mt-1 text-xs text-destructive" role="alert">
              {err}
            </p>
          )}
        </div>
        <DialogFooter>
          {editor?.isActive("link") && (
            <Button
              type="button"
              variant="ghost"
              className="text-destructive"
              onClick={() => {
                editor.chain().focus().extendMarkRange("link").unsetLink().run();
                onOpenChange(false);
              }}
            >
              Hapus tautan
            </Button>
          )}
          <Button type="button" onClick={submit}>
            Simpan
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ImageDialog({
  open,
  onOpenChange,
  editor,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  editor: Editor | null;
}) {
  const [url, setUrl] = useState("");
  const [alt, setAlt] = useState("");
  const [err, setErr] = useState("");
  const [ok, setOk] = useState(false);
  useEffect(() => {
    if (open) {
      setUrl("");
      setAlt("");
      setErr("");
      setOk(false);
    }
  }, [open]);
  const valid = /^https:\/\/[^\s"'<>]+$/i.test(url.trim());
  function submit() {
    if (!valid) {
      setErr("Gunakan URL gambar HTTPS yang valid (JPG, PNG, atau WebP).");
      return;
    }
    if (!ok) {
      setErr("Gambar belum dapat dimuat dari URL tersebut.");
      return;
    }
    editor?.chain().focus().setImage({ src: url.trim(), alt: alt.trim() }).run();
    onOpenChange(false);
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Sisipkan Gambar</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <Label htmlFor="rte-img">URL gambar (HTTPS)</Label>
            <Input
              id="rte-img"
              className="mt-1.5"
              placeholder="https://contoh.id/gambar.jpg"
              value={url}
              onChange={(e) => {
                setUrl(e.target.value);
                setOk(false);
                setErr("");
              }}
            />
          </div>
          <div>
            <Label htmlFor="rte-alt">Teks alternatif</Label>
            <Input
              id="rte-alt"
              className="mt-1.5"
              placeholder="Deskripsi singkat gambar"
              value={alt}
              onChange={(e) => setAlt(e.target.value)}
            />
          </div>
          {valid && (
            <img
              src={url.trim()}
              alt="Pratinjau"
              className="max-h-48 w-full rounded border object-contain"
              onLoad={() => setOk(true)}
              onError={() => {
                setOk(false);
                setErr("Gambar tidak dapat dimuat dari URL tersebut.");
              }}
            />
          )}
          {err && (
            <p className="text-xs text-destructive" role="alert">
              {err}
            </p>
          )}
          <p className="text-xs text-muted-foreground">
            Unggah gambar dari perangkat untuk isi artikel belum tersedia pada mode demo, karena
            file lokal tidak tersimpan permanen. Gunakan gambar yang sudah tersedia di alamat HTTPS.
          </p>
        </div>
        <DialogFooter>
          <Button type="button" onClick={submit}>
            Sisipkan
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function SourceArea({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const ta = useRef<HTMLTextAreaElement>(null);
  const gutter = useRef<HTMLDivElement>(null);
  const escaped = useRef(false);
  const lines = value.split("\n").length;
  useEffect(() => {
    ta.current?.focus();
  }, []);
  function onKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Escape") {
      escaped.current = true;
      return;
    }
    const el = e.currentTarget;
    if (e.key === "Tab" && !escaped.current) {
      e.preventDefault();
      const { selectionStart: s, selectionEnd: en } = el;
      const next = value.slice(0, s) + "  " + value.slice(en);
      onChange(next);
      requestAnimationFrame(() => el.setSelectionRange(s + 2, s + 2));
    } else if (e.key === "Enter") {
      e.preventDefault();
      const s = el.selectionStart;
      const lineStart = value.lastIndexOf("\n", s - 1) + 1;
      const indent = /^\s*/.exec(value.slice(lineStart, s))?.[0] ?? "";
      const extra =
        /<(?!\/)(?!br|hr|img)[a-z0-9]+[^>]*>$/i.test(value.slice(lineStart, s)) &&
        !/<\/[a-z0-9]+>$/i.test(value.slice(lineStart, s))
          ? "  "
          : "";
      const ins = "\n" + indent + extra;
      onChange(value.slice(0, s) + ins + value.slice(el.selectionEnd));
      requestAnimationFrame(() => el.setSelectionRange(s + ins.length, s + ins.length));
    }
    if (e.key !== "Escape") escaped.current = false;
  }
  return (
    <div className="flex h-[480px] font-mono text-sm leading-6">
      <div
        ref={gutter}
        aria-hidden
        className="select-none overflow-hidden border-r bg-muted/40 px-2 py-3 text-right text-muted-foreground"
      >
        {Array.from({ length: lines }, (_, i) => (
          <div key={i}>{i + 1}</div>
        ))}
      </div>
      <textarea
        ref={ta}
        value={value}
        spellCheck={false}
        aria-label="Kode HTML konten berita"
        aria-describedby="rte-src-help"
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={onKeyDown}
        onScroll={(e) => {
          if (gutter.current) gutter.current.scrollTop = e.currentTarget.scrollTop;
        }}
        className="min-w-0 flex-1 resize-none whitespace-pre bg-background px-3 py-3 text-foreground outline-none"
      />
      <span id="rte-src-help" className="sr-only">
        Tekan Escape lalu Tab untuk keluar dari area kode.
      </span>
    </div>
  );
}
