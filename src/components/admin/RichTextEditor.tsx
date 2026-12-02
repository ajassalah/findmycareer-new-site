import { useState } from "react";
import { EditorContent, useEditor, useEditorState } from "@tiptap/react";
import type { Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Image from "@tiptap/extension-image";
import { Table, TableCell, TableHeader, TableRow } from "@tiptap/extension-table";
import { Placeholder } from "@tiptap/extensions";
import { MediaPicker } from "./MediaLibrary";
import { cn } from "@/lib/utils";

type Props = {
  value: string;
  onChange: (html: string) => void;
  notify: (msg: string, tone?: "error" | "success") => void;
};

/**
 * Portable-text-like editing with a constrained schema: H2–H4, paragraphs, lists, quotes, links,
 * images, tables and rules. Output HTML is sanitised again on the server before it is stored.
 * Remount with a new `key` to load different content (e.g. after restoring a revision).
 */
export default function RichTextEditor({ value, onChange, notify }: Props) {
  const [source, setSource] = useState(false);
  const [html, setHtml] = useState(value);
  const [picker, setPicker] = useState(false);

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3, 4] },
        link: { openOnClick: false, autolink: true, defaultProtocol: "https", HTMLAttributes: { rel: null, target: null } },
      }),
      Image.configure({ HTMLAttributes: { loading: "lazy" } }),
      Table.configure({ resizable: false }),
      TableRow,
      TableHeader,
      TableCell,
      Placeholder.configure({ placeholder: "Start writing. Answer the reader's question in the first paragraph, then use H2 sections…" }),
    ],
    content: value,
    editorProps: {
      attributes: { class: "blog-content min-h-[420px] px-5 py-4 focus:outline-none", "aria-label": "Article body" },
    },
    onUpdate: ({ editor: e }) => {
      const out = e.isEmpty ? "" : e.getHTML();
      setHtml(out);
      onChange(out);
    },
  });

  const toggleSource = () => {
    if (!editor) return;
    if (source) editor.commands.setContent(html, { emitUpdate: true });
    else setHtml(editor.isEmpty ? "" : editor.getHTML());
    setSource(!source);
  };

  return (
    <div className="overflow-hidden rounded-lg border border-slate-300 bg-white focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-500/20">
      {editor && <Toolbar editor={editor} source={source} onToggleSource={toggleSource} onImage={() => setPicker(true)} />}
      {source ? (
        <textarea
          aria-label="HTML source"
          className="block min-h-[420px] w-full resize-y bg-slate-950 p-4 font-mono text-xs leading-relaxed text-slate-100 focus:outline-none"
          value={html}
          onChange={(e) => {
            setHtml(e.target.value);
            onChange(e.target.value);
          }}
        />
      ) : (
        <EditorContent editor={editor} className="admin-editor max-h-[70vh] overflow-y-auto" />
      )}
      <MediaPicker
        open={picker}
        notify={notify}
        onClose={() => setPicker(false)}
        onSelect={(m) => {
          if (!m.alt) notify("Tip: add alt text to this image in the Media library", "error");
          editor?.chain().focus().setImage({ src: m.url, alt: m.alt || "" }).run();
        }}
      />
    </div>
  );
}

function Toolbar({ editor, source, onToggleSource, onImage }: { editor: Editor; source: boolean; onToggleSource: () => void; onImage: () => void }) {
  const s = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      block: e.isActive("heading", { level: 2 }) ? "h2" : e.isActive("heading", { level: 3 }) ? "h3" : e.isActive("heading", { level: 4 }) ? "h4" : "p",
      bold: e.isActive("bold"),
      italic: e.isActive("italic"),
      underline: e.isActive("underline"),
      strike: e.isActive("strike"),
      link: e.isActive("link"),
      bullet: e.isActive("bulletList"),
      ordered: e.isActive("orderedList"),
      quote: e.isActive("blockquote"),
      table: e.isActive("table"),
      canUndo: e.can().undo(),
      canRedo: e.can().redo(),
    }),
  });

  const setLink = () => {
    const prev = editor.getAttributes("link").href as string | undefined;
    const url = window.prompt("Link URL (use /path for pages on this site)", prev ?? "https://");
    if (url === null) return;
    if (url.trim() === "") return void editor.chain().focus().extendMarkRange("link").unsetLink().run();
    if (!/^(https?:\/\/|\/|mailto:|tel:|#)/i.test(url.trim())) return window.alert("Links must start with https://, /, mailto: or tel:");
    editor.chain().focus().extendMarkRange("link").setLink({ href: url.trim() }).run();
  };

  const B = ({ on, label, active, disabled, children }: { on: () => void; label: string; active?: boolean; disabled?: boolean; children: React.ReactNode }) => (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      disabled={disabled || source}
      onMouseDown={(e) => e.preventDefault()}
      onClick={on}
      className={cn(
        "grid h-8 min-w-8 place-items-center rounded px-1.5 text-sm text-slate-700 hover:bg-slate-100 disabled:opacity-40",
        active && "bg-blue-50 text-blue-700",
      )}
    >
      {children}
    </button>
  );
  const Sep = () => <span className="mx-1 h-5 w-px bg-slate-200" />;

  return (
    <div className="sticky top-0 z-10 flex flex-wrap items-center gap-0.5 border-b border-slate-200 bg-slate-50 px-2 py-1">
      <select
        aria-label="Text style"
        disabled={source}
        value={s.block}
        onChange={(e) => {
          const v = e.target.value;
          const c = editor.chain().focus();
          if (v === "p") c.setParagraph().run();
          else c.toggleHeading({ level: Number(v.slice(1)) as 2 | 3 | 4 }).run();
        }}
        className="h-8 rounded border border-slate-300 bg-white px-2 text-sm"
      >
        <option value="p">Normal</option>
        <option value="h2">Heading 2</option>
        <option value="h3">Heading 3</option>
        <option value="h4">Heading 4</option>
      </select>
      <Sep />
      <B label="Bold (Ctrl+B)" active={s.bold} on={() => editor.chain().focus().toggleBold().run()}>
        <b>B</b>
      </B>
      <B label="Italic (Ctrl+I)" active={s.italic} on={() => editor.chain().focus().toggleItalic().run()}>
        <i>I</i>
      </B>
      <B label="Underline (Ctrl+U)" active={s.underline} on={() => editor.chain().focus().toggleUnderline().run()}>
        <u>U</u>
      </B>
      <B label="Strikethrough" active={s.strike} on={() => editor.chain().focus().toggleStrike().run()}>
        <s>S</s>
      </B>
      <B label="Link" active={s.link} on={setLink}>
        🔗
      </B>
      <Sep />
      <B label="Bulleted list" active={s.bullet} on={() => editor.chain().focus().toggleBulletList().run()}>
        • ≡
      </B>
      <B label="Numbered list" active={s.ordered} on={() => editor.chain().focus().toggleOrderedList().run()}>
        1.
      </B>
      <B label="Quote" active={s.quote} on={() => editor.chain().focus().toggleBlockquote().run()}>
        ❝
      </B>
      <B label="Divider" on={() => editor.chain().focus().setHorizontalRule().run()}>
        ―
      </B>
      <Sep />
      <B label="Insert image" on={onImage}>
        🖼
      </B>
      <B label="Insert table" on={() => editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()}>
        ▦
      </B>
      {s.table && (
        <>
          <B label="Add row" on={() => editor.chain().focus().addRowAfter().run()}>
            +row
          </B>
          <B label="Add column" on={() => editor.chain().focus().addColumnAfter().run()}>
            +col
          </B>
          <B label="Delete row" on={() => editor.chain().focus().deleteRow().run()}>
            −row
          </B>
          <B label="Delete column" on={() => editor.chain().focus().deleteColumn().run()}>
            −col
          </B>
          <B label="Delete table" on={() => editor.chain().focus().deleteTable().run()}>
            ✕▦
          </B>
        </>
      )}
      <Sep />
      <B label="Undo (Ctrl+Z)" disabled={!s.canUndo} on={() => editor.chain().focus().undo().run()}>
        ↶
      </B>
      <B label="Redo (Ctrl+Shift+Z)" disabled={!s.canRedo} on={() => editor.chain().focus().redo().run()}>
        ↷
      </B>
      <button
        type="button"
        onClick={onToggleSource}
        className={cn("ml-auto h-8 rounded px-2 font-mono text-xs text-slate-600 hover:bg-slate-100", source && "bg-slate-800 text-white hover:bg-slate-700")}
      >
        {"</>"} HTML
      </button>
    </div>
  );
}
