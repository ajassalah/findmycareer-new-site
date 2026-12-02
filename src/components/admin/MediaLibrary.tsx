import { useCallback, useEffect, useRef, useState } from "react";
import type { MediaItem } from "@/lib/cms/media";
import { api, uploadImage } from "./api";
import { Btn, EmptyState, TextInput } from "./ui";
import { cn } from "@/lib/utils";

const kb = (n: number) => (n > 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.round(n / 1024)} KB`);

/** Media library grid. With `onSelect` it acts as a picker (used by image fields and the rich-text editor). */
export function MediaLibrary({ onSelect, notify }: { onSelect?: (item: MediaItem) => void; notify: (msg: string, tone?: "error" | "success") => void }) {
  const [items, setItems] = useState<MediaItem[] | null>(null);
  const [selected, setSelected] = useState<MediaItem | null>(null);
  const [uploading, setUploading] = useState(0);
  const [dragOver, setDragOver] = useState(false);
  const [filter, setFilter] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    try {
      const data = await api<{ media: MediaItem[] }>("/api/admin/media");
      setItems(data.media);
    } catch (e) {
      notify((e as Error).message, "error");
      setItems([]);
    }
  }, [notify]);

  useEffect(() => {
    load();
  }, [load]);

  const upload = async (files: FileList | File[]) => {
    const list = Array.from(files).filter((f) => f.type.startsWith("image/"));
    if (!list.length) return notify("Choose JPEG, PNG, WebP, AVIF or GIF images", "error");
    setUploading((n) => n + list.length);
    for (const file of list) {
      try {
        const item = await uploadImage(file);
        setItems((prev) => [item, ...(prev ?? [])]);
        setSelected(item);
      } catch (e) {
        notify(`${file.name}: ${(e as Error).message}`, "error");
      } finally {
        setUploading((n) => n - 1);
      }
    }
  };

  const saveAlt = async (item: MediaItem, alt: string) => {
    try {
      const data = await api<{ media: MediaItem }>(`/api/admin/media/${item.id}`, { method: "PUT", body: { alt } });
      setItems((prev) => prev?.map((m) => (m.id === item.id ? data.media : m)) ?? null);
      setSelected(data.media);
      notify("Alt text saved", "success");
    } catch (e) {
      notify((e as Error).message, "error");
    }
  };

  const remove = async (item: MediaItem) => {
    if (!confirm(`Delete ${item.originalName}? This cannot be undone.`)) return;
    try {
      await api(`/api/admin/media/${item.id}`, { method: "DELETE" });
      setItems((prev) => prev?.filter((m) => m.id !== item.id) ?? null);
      setSelected(null);
    } catch (e) {
      notify((e as Error).message, "error");
    }
  };

  const visible = (items ?? []).filter((m) => !filter || `${m.originalName} ${m.alt}`.toLowerCase().includes(filter.toLowerCase()));

  return (
    <div
      className={cn("flex h-full min-h-0", dragOver && "ring-4 ring-inset ring-blue-400")}
      onDragOver={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragOver(false);
        upload(e.dataTransfer.files);
      }}
    >
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-center gap-2 border-b border-slate-200 p-3">
          <TextInput placeholder="Search images…" value={filter} onChange={(e) => setFilter(e.target.value)} className="max-w-xs" />
          <Btn tone="primary" onClick={() => fileInput.current?.click()}>
            Upload images
          </Btn>
          {uploading > 0 && <span className="text-xs text-slate-500">Uploading {uploading}…</span>}
          <input
            ref={fileInput}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/avif,image/gif"
            multiple
            hidden
            onChange={(e) => {
              if (e.target.files) upload(e.target.files);
              e.target.value = "";
            }}
          />
          <span className="ml-auto hidden text-xs text-slate-400 sm:inline">Drag &amp; drop files anywhere here · max 8 MB</span>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-3">
          {items === null ? (
            <EmptyState>Loading…</EmptyState>
          ) : visible.length === 0 ? (
            <EmptyState>No images yet. Upload or drop images here.</EmptyState>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
              {visible.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setSelected(m)}
                  onDoubleClick={() => onSelect?.(m)}
                  className={cn(
                    "group overflow-hidden rounded-lg border bg-slate-50 text-left transition",
                    selected?.id === m.id ? "border-blue-500 ring-2 ring-blue-500/30" : "border-slate-200 hover:border-slate-400",
                  )}
                >
                  <div className="aspect-[4/3] bg-[conic-gradient(#f1f5f9_25%,#fff_0_50%,#f1f5f9_0_75%,#fff_0)] bg-[length:16px_16px]">
                    <img src={m.url} alt={m.alt} loading="lazy" className="h-full w-full object-cover" />
                  </div>
                  <div className="p-2">
                    <p className="truncate text-xs font-medium text-slate-800">{m.originalName}</p>
                    <p className={cn("truncate text-[11px]", m.alt ? "text-slate-500" : "text-amber-600")}>{m.alt || "No alt text"}</p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {selected && (
        <aside className="hidden w-72 shrink-0 flex-col gap-3 overflow-y-auto border-l border-slate-200 bg-white p-4 md:flex">
          <img src={selected.url} alt={selected.alt} className="w-full rounded-md border border-slate-200" />
          <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs text-slate-600">
            <dt className="font-semibold">File</dt>
            <dd className="truncate">{selected.originalName}</dd>
            <dt className="font-semibold">Size</dt>
            <dd>
              {kb(selected.size)}
              {selected.width ? ` · ${selected.width}×${selected.height}` : ""}
            </dd>
            <dt className="font-semibold">URL</dt>
            <dd className="truncate">{selected.url}</dd>
          </dl>
          <AltEditor key={selected.id} item={selected} onSave={saveAlt} />
          <div className="flex flex-wrap gap-2">
            {onSelect && (
              <Btn tone="primary" onClick={() => onSelect(selected)}>
                Use this image
              </Btn>
            )}
            <Btn
              size="sm"
              onClick={() => {
                navigator.clipboard?.writeText(`${window.location.origin}${selected.url}`);
                notify("URL copied", "success");
              }}
            >
              Copy URL
            </Btn>
            <Btn size="sm" tone="danger" onClick={() => remove(selected)}>
              Delete
            </Btn>
          </div>
          {selected.size > 600 * 1024 && (
            <p className="rounded-md bg-amber-50 p-2 text-xs text-amber-800">
              This file is {kb(selected.size)}. For faster pages, export images as WebP/AVIF around 1600px wide, under ~300 KB.
            </p>
          )}
        </aside>
      )}
    </div>
  );
}

function AltEditor({ item, onSave }: { item: MediaItem; onSave: (item: MediaItem, alt: string) => void }) {
  const [alt, setAlt] = useState(item.alt);
  return (
    <div className="space-y-1.5">
      <label className="text-xs font-semibold text-slate-700" htmlFor="media-alt">
        Alt text (describe the image for screen readers and search)
      </label>
      <TextInput id="media-alt" value={alt} onChange={(e) => setAlt(e.target.value)} maxLength={255} />
      <Btn size="sm" disabled={alt === item.alt} onClick={() => onSave(item, alt)}>
        Save alt text
      </Btn>
    </div>
  );
}

/** Modal wrapper for picking an image. */
export function MediaPicker({ open, onClose, onSelect, notify }: { open: boolean; onClose: () => void; onSelect: (m: MediaItem) => void; notify: (msg: string, tone?: "error" | "success") => void }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label="Select image" className="flex h-[85vh] w-full max-w-6xl flex-col overflow-hidden rounded-xl bg-white shadow-2xl">
        <header className="flex h-12 items-center justify-between border-b border-slate-200 px-4">
          <h2 className="text-sm font-semibold">Select an image</h2>
          <Btn tone="ghost" size="sm" onClick={onClose}>
            Close
          </Btn>
        </header>
        <div className="min-h-0 flex-1">
          <MediaLibrary
            notify={notify}
            onSelect={(m) => {
              onSelect(m);
              onClose();
            }}
          />
        </div>
      </div>
    </div>
  );
}

/** Image field: preview + choose/replace/remove + alt text. */
export function ImageField({
  value,
  alt,
  onChange,
  onAltChange,
  notify,
  altLabel = "Alt text",
}: {
  value: string;
  alt?: string;
  onChange: (url: string, alt?: string) => void;
  onAltChange?: (alt: string) => void;
  notify: (msg: string, tone?: "error" | "success") => void;
  altLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="space-y-2">
      {value ? (
        <div className="relative overflow-hidden rounded-lg border border-slate-200 bg-slate-50">
          <img src={value} alt={alt || ""} className="max-h-64 w-full object-cover" />
          <div className="absolute right-2 top-2 flex gap-1">
            <Btn size="sm" onClick={() => setOpen(true)}>
              Replace
            </Btn>
            <Btn size="sm" tone="danger" onClick={() => onChange("", "")}>
              Remove
            </Btn>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="flex h-32 w-full items-center justify-center rounded-lg border-2 border-dashed border-slate-300 text-sm text-slate-500 hover:border-blue-400 hover:text-blue-600"
        >
          + Select or upload image
        </button>
      )}
      {value && onAltChange && (
        <TextInput placeholder={altLabel} aria-label={altLabel} value={alt ?? ""} onChange={(e) => onAltChange(e.target.value)} maxLength={255} />
      )}
      <MediaPicker open={open} onClose={() => setOpen(false)} notify={notify} onSelect={(m) => onChange(m.url, m.alt)} />
    </div>
  );
}
