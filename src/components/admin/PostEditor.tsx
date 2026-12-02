import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import type { AdminPost, PostFields } from "@/lib/cms/posts";
import type { Author } from "@/lib/cms/authors";
import { api, slugify, timeAgo } from "./api";
import { ImageField } from "./MediaLibrary";
import { Btn, Field, Select, StatusBadge, TextArea, TextInput } from "./ui";
import { cn } from "@/lib/utils";

const RichTextEditor = dynamic(() => import("./RichTextEditor"), {
  ssr: false,
  loading: () => <div className="h-[460px] animate-pulse rounded-lg border border-slate-200 bg-slate-50" />,
});

const SITE = "https://findmycareer.org.uk";
const CATEGORIES = ["Study Abroad", "Student Visa", "Scholarships", "University Applications", "IELTS", "Innovator Founder Visa", "Business Planning", "Visa Endorsement"];

type Tab = "content" | "seo" | "preview" | "history";
type SaveState = "idle" | "dirty" | "saving" | "saved" | "error";
type Revision = { id: number; action: string; createdAt: string; userName: string | null };

const strip = (html: string) => html.replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();

export function PostEditor({
  postId,
  authors,
  onChanged,
  onDeleted,
  notify,
}: {
  postId: number;
  authors: Author[];
  onChanged: (p: AdminPost) => void;
  onDeleted: (id: number) => void;
  notify: (msg: string, tone?: "error" | "success") => void;
}) {
  const [post, setPost] = useState<AdminPost | null>(null);
  const [fields, setFields] = useState<PostFields | null>(null);
  const [tab, setTab] = useState<Tab>("content");
  const [save, setSave] = useState<SaveState>("idle");
  const [busy, setBusy] = useState(false);
  const [editorKey, setEditorKey] = useState(0);
  const [slugTouched, setSlugTouched] = useState(false);
  const [menu, setMenu] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pending = useRef<PostFields | null>(null);
  const inflight = useRef<Promise<void> | null>(null);

  const applyServer = useCallback(
    (p: AdminPost, resetEditor = false) => {
      setPost(p);
      onChanged(p);
      if (resetEditor) {
        setFields(p.fields);
        setEditorKey((k) => k + 1);
      }
    },
    [onChanged],
  );

  // Load document
  useEffect(() => {
    let cancelled = false;
    setPost(null);
    setFields(null);
    setSave("idle");
    setTab("content");
    api<{ post: AdminPost }>(`/api/admin/posts/${postId}`)
      .then(({ post: p }) => {
        if (cancelled) return;
        setPost(p);
        setFields(p.fields);
        setSlugTouched(Boolean(p.fields.slug) && !p.fields.slug.startsWith("untitled-"));
        setEditorKey((k) => k + 1);
      })
      .catch((e) => notify(e.message, "error"));
    return () => {
      cancelled = true;
    };
  }, [postId, notify]);

  const flush = useCallback(async () => {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
    if (inflight.current) await inflight.current;
    const data = pending.current;
    if (!data) return;
    pending.current = null;
    setSave("saving");
    inflight.current = api<{ post: AdminPost }>(`/api/admin/posts/${postId}`, { method: "PUT", body: data })
      .then(({ post: p }) => {
        setPost(p);
        onChanged(p);
        setSave(pending.current ? "dirty" : "saved");
      })
      .catch((e) => {
        pending.current = pending.current ?? data;
        setSave("error");
        notify(`Not saved: ${e.message}`, "error");
      })
      .finally(() => {
        inflight.current = null;
      });
    await inflight.current;
  }, [postId, onChanged, notify]);

  // Save on unmount / tab close
  useEffect(() => {
    const beforeUnload = (e: BeforeUnloadEvent) => {
      if (pending.current) {
        e.preventDefault();
        flush();
      }
    };
    window.addEventListener("beforeunload", beforeUnload);
    return () => {
      window.removeEventListener("beforeunload", beforeUnload);
      flush();
    };
  }, [flush]);

  // Ctrl/Cmd+S saves immediately
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        flush();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [flush]);

  const update = useCallback(
    (patch: Partial<PostFields>) => {
      setFields((prev) => {
        if (!prev) return prev;
        const next = { ...prev, ...patch };
        pending.current = next;
        return next;
      });
      setSave("dirty");
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => flush(), 1200);
    },
    [flush],
  );

  const runAction = async (action: "publish" | "unpublish" | "discard", confirmText?: string) => {
    if (confirmText && !confirm(confirmText)) return;
    setMenu(false);
    setBusy(true);
    try {
      await flush();
      const { post: p } = await api<{ post: AdminPost }>(`/api/admin/posts/${postId}/action`, { method: "POST", body: { action } });
      applyServer(p, action !== "publish");
      if (action === "publish") setFields(p.fields);
      notify(action === "publish" ? "Published — the live page has been refreshed" : action === "unpublish" ? "Unpublished" : "Changes discarded", "success");
    } catch (e) {
      notify((e as Error).message, "error");
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setMenu(false);
    if (!confirm("Delete this post permanently? This cannot be undone.")) return;
    try {
      if (timer.current) clearTimeout(timer.current);
      pending.current = null;
      await api(`/api/admin/posts/${postId}`, { method: "DELETE" });
      onDeleted(postId);
      notify("Post deleted", "success");
    } catch (e) {
      notify((e as Error).message, "error");
    }
  };

  if (!post || !fields) return <div className="grid h-full place-items-center text-sm text-slate-500">Loading document…</div>;

  const canPublish = post.status === "draft" || post.hasDraft || save === "dirty";
  const authorOptions = authors.map((a) => (
    <option key={a.id} value={a.id}>
      {a.name}
      {a.jobTitle ? ` — ${a.jobTitle}` : ""}
    </option>
  ));

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* Document header */}
      <div className="flex h-12 shrink-0 items-center gap-3 border-b border-slate-200 px-4">
        <h2 className="min-w-0 flex-1 truncate text-sm font-semibold text-slate-900">{fields.title || "Untitled"}</h2>
        <nav className="flex gap-1" aria-label="Document views">
          {(["content", "seo", "preview", "history"] as Tab[]).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={cn("rounded px-2.5 py-1 text-xs font-semibold capitalize", tab === t ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100")}
            >
              {t === "seo" ? "SEO" : t}
            </button>
          ))}
        </nav>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto bg-slate-50/60">
        <div className="mx-auto max-w-3xl space-y-6 p-6">
          {tab === "content" && (
            <>
              <Field label="Title" htmlFor="f-title" counter={{ value: fields.title.length, ideal: [30, 70] }}>
                <TextInput
                  id="f-title"
                  value={fields.title}
                  className="text-lg font-semibold"
                  placeholder="e.g. How to Study in the UK from Sri Lanka"
                  onChange={(e) => {
                    const title = e.target.value;
                    update(!slugTouched && post.status === "draft" ? { title, slug: slugify(title) } : { title });
                  }}
                />
              </Field>

              <Field
                label="Slug"
                htmlFor="f-slug"
                hint={
                  <>
                    URL: {SITE}/blog/<b>{fields.slug || "…"}</b>
                    {post.status === "published" && " — changing a published slug breaks existing links."}
                  </>
                }
              >
                <div className="flex gap-2">
                  <TextInput
                    id="f-slug"
                    value={fields.slug.startsWith("untitled-") ? "" : fields.slug}
                    onChange={(e) => {
                      setSlugTouched(true);
                      update({ slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-") });
                    }}
                  />
                  <Btn
                    onClick={() => {
                      setSlugTouched(true);
                      update({ slug: slugify(fields.title) });
                    }}
                  >
                    Generate
                  </Btn>
                </div>
              </Field>

              <Field label="Excerpt" htmlFor="f-excerpt" hint="Short editorial summary shown on the blog list and at the top of the article." counter={{ value: fields.excerpt.length, ideal: [80, 220] }}>
                <TextArea id="f-excerpt" rows={3} value={fields.excerpt} onChange={(e) => update({ excerpt: e.target.value })} />
              </Field>

              <div className="grid gap-6 sm:grid-cols-3">
                <Field label="Category" htmlFor="f-category">
                  <TextInput id="f-category" list="cms-categories" value={fields.category} onChange={(e) => update({ category: e.target.value })} />
                  <datalist id="cms-categories">
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c} />
                    ))}
                  </datalist>
                </Field>
                <Field label="Author" htmlFor="f-author">
                  <Select id="f-author" value={fields.authorId ?? ""} onChange={(e) => update({ authorId: e.target.value ? Number(e.target.value) : null })}>
                    <option value="">Find My Career (organisation)</option>
                    {authorOptions}
                  </Select>
                </Field>
                <Field label="Expert reviewer" htmlFor="f-reviewer">
                  <Select id="f-reviewer" value={fields.reviewerId ?? ""} onChange={(e) => update({ reviewerId: e.target.value ? Number(e.target.value) : null })}>
                    <option value="">None</option>
                    {authorOptions}
                  </Select>
                </Field>
              </div>

              <Field label="Cover image" hint="Licensed or original image. Shown on the blog list, article header and social shares (ideal 1200×630+).">
                <ImageField
                  value={fields.coverImage}
                  alt={fields.coverImageAlt}
                  notify={notify}
                  altLabel="Cover image alt text (required)"
                  onChange={(url, alt) => update({ coverImage: url, coverImageAlt: alt ?? fields.coverImageAlt })}
                  onAltChange={(alt) => update({ coverImageAlt: alt })}
                />
              </Field>

              <Field label="Body">
                <RichTextEditor key={editorKey} value={fields.content} onChange={(content) => update({ content })} notify={notify} />
              </Field>
            </>
          )}

          {tab === "seo" && <SeoTab fields={fields} update={update} />}
          {tab === "preview" && <Preview fields={fields} authors={authors} />}
          {tab === "history" && (
            <History
              postId={postId}
              notify={notify}
              onRestored={(p) => {
                applyServer(p, true);
                setTab("content");
              }}
            />
          )}
        </div>
      </div>

      {/* Document footer — status + actions, like Sanity's publish bar */}
      <footer className="flex h-14 shrink-0 items-center gap-3 border-t border-slate-200 bg-white px-4">
        <StatusBadge status={post.status} hasDraft={post.hasDraft || (post.status === "published" && save === "dirty")} />
        <span className="hidden truncate text-xs text-slate-500 sm:inline">
          {save === "saving"
            ? "Saving…"
            : save === "dirty"
              ? "Unsaved changes"
              : save === "error"
                ? "Save failed — retrying on next edit"
                : post.status === "published" && post.publishedAt
                  ? `Published ${timeAgo(post.modifiedAt ?? post.publishedAt)}${post.hasDraft ? ` · draft edited ${timeAgo(post.draftUpdatedAt)}` : ""}`
                  : `Draft · edited ${timeAgo(post.draftUpdatedAt ?? post.createdAt)}`}
        </span>
        <div className="ml-auto flex items-center gap-2">
          {post.status === "published" && (
            <a href={`/blog/${post.fields.slug}`} target="_blank" rel="noreferrer" className="hidden text-xs font-medium text-blue-600 hover:underline sm:inline">
              View live ↗
            </a>
          )}
          <div className="relative">
            <Btn tone="ghost" onClick={() => setMenu((m) => !m)} aria-haspopup="menu" aria-expanded={menu} aria-label="More actions">
              •••
            </Btn>
            {menu && (
              <div role="menu" className="absolute bottom-11 right-0 w-48 overflow-hidden rounded-md border border-slate-200 bg-white py-1 shadow-lg">
                {post.hasDraft && (
                  <MenuItem onClick={() => runAction("discard", "Discard all unpublished changes?")}>Discard changes</MenuItem>
                )}
                {post.status === "published" && <MenuItem onClick={() => runAction("unpublish", "Unpublish this post? It will disappear from the website.")}>Unpublish</MenuItem>}
                <MenuItem danger onClick={remove}>
                  Delete
                </MenuItem>
              </div>
            )}
          </div>
          <Btn tone="success" disabled={!canPublish || busy || save === "saving"} onClick={() => runAction("publish")}>
            {busy ? "Working…" : post.status === "published" && !post.hasDraft && save !== "dirty" ? "Published" : "Publish"}
          </Btn>
        </div>
      </footer>
    </div>
  );
}

function MenuItem({ children, onClick, danger }: { children: React.ReactNode; onClick: () => void; danger?: boolean }) {
  return (
    <button role="menuitem" onClick={onClick} className={cn("block w-full px-3 py-2 text-left text-sm hover:bg-slate-50", danger ? "text-red-600" : "text-slate-700")}>
      {children}
    </button>
  );
}

function SeoTab({ fields, update }: { fields: PostFields; update: (p: Partial<PostFields>) => void }) {
  const title = fields.metaTitle || fields.title;
  const description = fields.metaDescription || fields.excerpt;
  const text = strip(fields.content);
  const words = text ? text.split(" ").length : 0;
  const kw = fields.primaryKeyword.trim().toLowerCase();
  const firstPara = strip((fields.content.match(/<p[^>]*>[\s\S]*?<\/p>/i) ?? [""])[0]).toLowerCase();
  const h2 = (fields.content.match(/<h2[\s>]/gi) ?? []).length;
  const internalLinks = (fields.content.match(/href="(\/|https:\/\/(www\.)?findmycareer\.org\.uk)/gi) ?? []).length;
  const imgs = fields.content.match(/<img[^>]*>/gi) ?? [];
  const imgsNoAlt = imgs.filter((t) => !/alt="[^"]+"/i.test(t)).length;

  const checks = useMemo(
    () => [
      { ok: title.length >= 30 && title.length <= 65, label: `SEO title length ${title.length} (aim 30–65)` },
      { ok: description.length >= 70 && description.length <= 160, label: `Meta description length ${description.length} (aim 70–160)` },
      { ok: Boolean(kw), label: "Primary keyword set" },
      { ok: !kw || title.toLowerCase().includes(kw), label: "Keyword appears in the SEO title" },
      { ok: !kw || description.toLowerCase().includes(kw), label: "Keyword appears in the meta description" },
      { ok: !kw || firstPara.includes(kw), label: "Keyword appears in the first paragraph" },
      { ok: words >= 600, label: `${words} words (helpful guides are usually 600+)` },
      { ok: h2 >= 2, label: `${h2} H2 section headings (aim 2+)` },
      { ok: internalLinks >= 2, label: `${internalLinks} internal links (aim 2+ to destination/service pages)` },
      { ok: imgsNoAlt === 0, label: imgsNoAlt ? `${imgsNoAlt} image(s) missing alt text` : "All body images have alt text" },
      { ok: Boolean(fields.coverImage && fields.coverImageAlt), label: "Cover image with alt text" },
      { ok: !fields.noindex, label: fields.noindex ? "Hidden from search (noindex)" : "Indexable" },
    ],
    [title, description, kw, firstPara, words, h2, internalLinks, imgsNoAlt, fields.coverImage, fields.coverImageAlt, fields.noindex],
  );

  const local = fields.publishedAt ? new Date(new Date(fields.publishedAt).getTime() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16) : "";

  return (
    <>
      <div className="rounded-lg border border-slate-200 bg-white p-4">
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Google preview</p>
        <p className="truncate text-xs text-slate-600">findmycareer.org.uk › blog › {fields.slug || "…"}</p>
        <p className="truncate text-lg leading-snug text-[#1a0dab]">{title || "Post title"}</p>
        <p className="line-clamp-2 text-sm text-slate-700">{description || "Meta description…"}</p>
        <p className="mt-2 text-[11px] text-slate-400">Search engines may rewrite titles and snippets.</p>
      </div>

      <Field label="SEO title" htmlFor="f-mt" hint="Leave empty to use the post title." counter={{ value: fields.metaTitle.length, ideal: [30, 65] }}>
        <TextInput id="f-mt" value={fields.metaTitle} placeholder={fields.title} onChange={(e) => update({ metaTitle: e.target.value })} />
      </Field>
      <Field label="Meta description" htmlFor="f-md" hint="Accurate summary that earns the click. Leave empty to use the excerpt." counter={{ value: fields.metaDescription.length, ideal: [70, 160], max: 320 }}>
        <TextArea id="f-md" rows={3} value={fields.metaDescription} placeholder={fields.excerpt} onChange={(e) => update({ metaDescription: e.target.value })} />
      </Field>
      <div className="grid gap-6 sm:grid-cols-2">
        <Field label="Primary keyword" htmlFor="f-kw" hint="One principal search intent, e.g. “study in UK from Sri Lanka”.">
          <TextInput id="f-kw" value={fields.primaryKeyword} onChange={(e) => update({ primaryKeyword: e.target.value })} />
        </Field>
        <Field label="Keywords" htmlFor="f-kws" hint="Comma separated. Shown under the article and added to the page's keyword metadata.">
          <TextInput id="f-kws" value={fields.keywords} placeholder="Study in UK, Student Visa, Study Abroad Consultants" onChange={(e) => update({ keywords: e.target.value })} />
        </Field>
        <Field label="Publish date" htmlFor="f-date" hint="Leave empty to use the first publish time. Future dates schedule the post.">
          <TextInput id="f-date" type="datetime-local" value={local} onChange={(e) => update({ publishedAt: e.target.value ? new Date(e.target.value).toISOString() : null })} />
        </Field>
      </div>
      <label className="flex items-start gap-3 rounded-lg border border-slate-200 bg-white p-4 text-sm">
        <input type="checkbox" className="mt-0.5 h-4 w-4" checked={fields.noindex} onChange={(e) => update({ noindex: e.target.checked })} />
        <span>
          <span className="font-semibold text-slate-800">Hide from search engines (noindex)</span>
          <span className="block text-xs text-slate-500">The post stays on the website but is excluded from Google and the sitemap.</span>
        </span>
      </label>

      <div className="rounded-lg border border-slate-200 bg-white p-4">
        <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Content checklist</p>
        <ul className="space-y-1.5 text-sm">
          {checks.map((c) => (
            <li key={c.label} className="flex items-start gap-2">
              <span className={c.ok ? "text-emerald-600" : "text-amber-500"}>{c.ok ? "✔" : "●"}</span>
              <span className={c.ok ? "text-slate-700" : "text-slate-900"}>{c.label}</span>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-slate-500">
          Guidance only. Never publish unverified visa rules, fees, success rates or guarantees; cite official sources and add an expert reviewer for regulated advice.
        </p>
      </div>
    </>
  );
}

function Preview({ fields, authors }: { fields: PostFields; authors: Author[] }) {
  const author = authors.find((a) => a.id === fields.authorId);
  return (
    <article className="rounded-xl border border-slate-200 bg-[#0A1628] p-6 text-white sm:p-10">
      <p className="mb-3 text-xs font-bold uppercase tracking-widest text-amber-400">{fields.category || "Category"}</p>
      <h1 className="mb-4 text-3xl font-black leading-tight">{fields.title || "Untitled"}</h1>
      <p className="mb-6 text-sm text-slate-400">{author?.name || "Find My Career Experts"}</p>
      {fields.coverImage && <img src={fields.coverImage} alt={fields.coverImageAlt} className="mb-8 max-h-96 w-full rounded-2xl object-cover" />}
      <p className="mb-8 border-b border-white/10 pb-8 text-lg text-slate-200">{fields.excerpt}</p>
      <div className="blog-content preview-dark" dangerouslySetInnerHTML={{ __html: fields.content }} />
    </article>
  );
}

function History({ postId, notify, onRestored }: { postId: number; notify: (m: string, t?: "error" | "success") => void; onRestored: (p: AdminPost) => void }) {
  const [revs, setRevs] = useState<Revision[] | null>(null);
  useEffect(() => {
    api<{ revisions: Revision[] }>(`/api/admin/posts/${postId}/action`)
      .then((d) => setRevs(d.revisions))
      .catch((e) => notify(e.message, "error"));
  }, [postId, notify]);

  const restore = async (r: Revision) => {
    if (!confirm("Load this version into the editor? Nothing goes live until you publish.")) return;
    try {
      const { post } = await api<{ post: AdminPost }>(`/api/admin/posts/${postId}/action`, { method: "POST", body: { action: "restore", revisionId: r.id } });
      onRestored(post);
      notify("Revision loaded as a draft", "success");
    } catch (e) {
      notify((e as Error).message, "error");
    }
  };

  if (!revs) return <p className="text-sm text-slate-500">Loading history…</p>;
  if (!revs.length) return <p className="text-sm text-slate-500">No published versions yet. A snapshot is stored every time you publish.</p>;
  return (
    <ul className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white">
      {revs.map((r) => (
        <li key={r.id} className="flex items-center gap-3 px-4 py-3 text-sm">
          <span className="font-medium capitalize text-slate-800">{r.action}</span>
          <span className="text-slate-500">
            {new Date(r.createdAt).toLocaleString("en-GB")} {r.userName ? `· ${r.userName}` : "· API"}
          </span>
          <Btn size="sm" className="ml-auto" onClick={() => restore(r)}>
            Restore
          </Btn>
        </li>
      ))}
    </ul>
  );
}
