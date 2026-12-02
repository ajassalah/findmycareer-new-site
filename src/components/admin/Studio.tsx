import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/router";
import type { AdminPost } from "@/lib/cms/posts";
import type { Author } from "@/lib/cms/authors";
import type { CmsUser } from "@/lib/cms/auth";
import { api, slugify, timeAgo } from "./api";
import { PostEditor } from "./PostEditor";
import { ImageField, MediaLibrary } from "./MediaLibrary";
import { Btn, EmptyState, Field, Pane, Select, StatusBadge, TextArea, TextInput, Toast } from "./ui";
import { cn } from "@/lib/utils";

type Notify = (msg: string, tone?: "error" | "success") => void;

const TOOLS = [
  { id: "", label: "Dashboard", icon: "◧" },
  { id: "posts", label: "Posts", icon: "✎" },
  { id: "authors", label: "Authors", icon: "☺" },
  { id: "media", label: "Media", icon: "▣" },
  { id: "users", label: "Users", icon: "⚿", adminOnly: true },
] as const;

export function Studio({ user }: { user: CmsUser }) {
  const router = useRouter();
  const slug = (router.query.slug as string[] | undefined) ?? [];
  const [tool, docId] = [slug[0] ?? "", slug[1]];
  const [toast, setToast] = useState<{ msg: string; tone?: "error" | "success" } | null>(null);
  const [userMenu, setUserMenu] = useState(false);

  const notify: Notify = useCallback((msg, tone) => setToast({ msg, tone }), []);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), toast.tone === "error" ? 7000 : 3500);
    return () => clearTimeout(t);
  }, [toast]);

  const go = useCallback((path: string) => router.push(`/admin${path ? `/${path}` : ""}`, undefined, { shallow: true }), [router]);

  const logout = async () => {
    await api("/api/admin/logout", { method: "POST" }).catch(() => undefined);
    window.location.href = "/admin/login";
  };

  return (
    <div className="flex h-screen flex-col bg-slate-100 text-slate-900" style={{ fontFamily: "inherit" }}>
      <header className="flex h-12 shrink-0 items-center gap-1 border-b border-slate-800 bg-slate-900 px-3 text-slate-200">
        <Link href="/admin" shallow className="mr-3 flex items-center gap-2 text-sm font-bold text-white">
          <span className="grid h-7 w-7 place-items-center rounded bg-amber-400 text-xs font-black text-slate-900">FM</span>
          <span className="hidden sm:inline">Find My Career Studio</span>
        </Link>
        <nav className="flex items-center gap-0.5 overflow-x-auto" aria-label="Studio tools">
          {TOOLS.filter((t) => !("adminOnly" in t) || user.role === "admin").map((t) => (
            <button
              key={t.id}
              onClick={() => go(t.id)}
              className={cn("flex items-center gap-1.5 rounded px-2.5 py-1.5 text-sm", tool === t.id ? "bg-slate-700 text-white" : "hover:bg-slate-800")}
            >
              <span aria-hidden>{t.icon}</span>
              {t.label}
            </button>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <a href="/" target="_blank" rel="noreferrer" className="hidden rounded px-2.5 py-1.5 text-sm hover:bg-slate-800 sm:inline">
            View site ↗
          </a>
          <div className="relative">
            <button onClick={() => setUserMenu((v) => !v)} className="grid h-8 w-8 place-items-center rounded-full bg-blue-600 text-xs font-bold text-white" aria-label="Account menu">
              {user.name.slice(0, 2).toUpperCase()}
            </button>
            {userMenu && (
              <div className="absolute right-0 top-10 z-40 w-56 overflow-hidden rounded-md border border-slate-200 bg-white py-1 text-sm text-slate-700 shadow-xl">
                <div className="border-b border-slate-100 px-3 py-2">
                  <p className="font-semibold text-slate-900">{user.name}</p>
                  <p className="truncate text-xs text-slate-500">
                    {user.email} · {user.role}
                  </p>
                </div>
                <button
                  className="block w-full px-3 py-2 text-left hover:bg-slate-50"
                  onClick={() => {
                    setUserMenu(false);
                    go("account");
                  }}
                >
                  Change password
                </button>
                <button className="block w-full px-3 py-2 text-left text-red-600 hover:bg-slate-50" onClick={logout}>
                  Sign out
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        {tool === "" && <Dashboard go={go} notify={notify} />}
        {tool === "posts" && <PostsTool docId={docId} go={go} notify={notify} />}
        {tool === "authors" && <AuthorsTool docId={docId} go={go} notify={notify} />}
        {tool === "media" && (
          <div className="min-w-0 flex-1 bg-white">
            <MediaLibrary notify={notify} />
          </div>
        )}
        {tool === "users" && user.role === "admin" && <UsersTool me={user} notify={notify} />}
        {tool === "account" && <AccountTool notify={notify} />}
      </div>

      {toast && <Toast message={toast.msg} tone={toast.tone} onClose={() => setToast(null)} />}
    </div>
  );
}

// ─── Dashboard ───
function Dashboard({ go, notify }: { go: (p: string) => void; notify: Notify }) {
  const [posts, setPosts] = useState<AdminPost[] | null>(null);
  useEffect(() => {
    api<{ posts: AdminPost[] }>("/api/admin/posts")
      .then((d) => setPosts(d.posts))
      .catch((e) => notify(e.message, "error"));
  }, [notify]);
  const published = posts?.filter((p) => p.status === "published").length ?? 0;
  const drafts = posts?.filter((p) => p.status === "draft").length ?? 0;
  const changed = posts?.filter((p) => p.hasDraft).length ?? 0;
  return (
    <div className="min-w-0 flex-1 overflow-y-auto p-6">
      <div className="mx-auto max-w-5xl space-y-6">
        <h1 className="text-xl font-bold">Welcome back</h1>
        <div className="grid gap-4 sm:grid-cols-3">
          {[
            ["Published posts", published],
            ["Drafts", drafts],
            ["Unpublished changes", changed],
          ].map(([label, n]) => (
            <div key={label} className="rounded-lg border border-slate-200 bg-white p-5">
              <p className="text-3xl font-black tabular-nums">{posts ? n : "–"}</p>
              <p className="text-sm text-slate-500">{label}</p>
            </div>
          ))}
        </div>
        <div className="rounded-lg border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
            <h2 className="text-sm font-semibold">Recently edited</h2>
            <Btn size="sm" onClick={() => go("posts")}>
              All posts
            </Btn>
          </div>
          <ul className="divide-y divide-slate-100">
            {(posts ?? []).slice(0, 8).map((p) => (
              <li key={p.id}>
                <button onClick={() => go(`posts/${p.id}`)} className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm hover:bg-slate-50">
                  <span className="min-w-0 flex-1 truncate font-medium">{p.fields.title || "Untitled"}</span>
                  <StatusBadge status={p.status} hasDraft={p.hasDraft} />
                  <span className="w-24 text-right text-xs text-slate-500">{timeAgo(p.draftUpdatedAt ?? p.modifiedAt ?? p.createdAt)}</span>
                </button>
              </li>
            ))}
            {posts?.length === 0 && <li className="px-4 py-6 text-sm text-slate-500">No posts yet.</li>}
          </ul>
        </div>
        <div className="grid gap-4 text-sm sm:grid-cols-3">
          <a className="rounded-lg border border-slate-200 bg-white p-4 hover:border-blue-400" href="/blog" target="_blank" rel="noreferrer">
            <b>Blog</b>
            <p className="text-slate-500">Open the live blog ↗</p>
          </a>
          <a className="rounded-lg border border-slate-200 bg-white p-4 hover:border-blue-400" href="/sitemap.xml" target="_blank" rel="noreferrer">
            <b>Sitemap</b>
            <p className="text-slate-500">Published posts appear automatically ↗</p>
          </a>
          <a className="rounded-lg border border-slate-200 bg-white p-4 hover:border-blue-400" href="https://search.google.com/search-console" target="_blank" rel="noreferrer">
            <b>Search Console</b>
            <p className="text-slate-500">Monitor indexing and queries ↗</p>
          </a>
        </div>
      </div>
    </div>
  );
}

// ─── Posts (list pane + document pane) ───
function PostsTool({ docId, go, notify }: { docId?: string; go: (p: string) => void; notify: Notify }) {
  const [posts, setPosts] = useState<AdminPost[] | null>(null);
  const [authors, setAuthors] = useState<Author[]>([]);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<"all" | "published" | "draft" | "changed">("all");
  const id = docId ? Number(docId) : null;

  useEffect(() => {
    const t = setTimeout(() => {
      api<{ posts: AdminPost[] }>(`/api/admin/posts${q ? `?q=${encodeURIComponent(q)}` : ""}`)
        .then((d) => setPosts(d.posts))
        .catch((e) => notify(e.message, "error"));
    }, 250);
    return () => clearTimeout(t);
  }, [q, notify]);

  useEffect(() => {
    api<{ authors: Author[] }>("/api/admin/authors")
      .then((d) => setAuthors(d.authors))
      .catch(() => undefined);
  }, []);

  const create = async () => {
    try {
      const { post } = await api<{ post: AdminPost }>("/api/admin/posts", { method: "POST", body: {} });
      setPosts((prev) => [post, ...(prev ?? [])]);
      go(`posts/${post.id}`);
    } catch (e) {
      notify((e as Error).message, "error");
    }
  };

  const onChanged = useCallback((p: AdminPost) => setPosts((prev) => prev?.map((x) => (x.id === p.id ? p : x)) ?? prev), []);
  const onDeleted = useCallback(
    (deleted: number) => {
      setPosts((prev) => prev?.filter((x) => x.id !== deleted) ?? prev);
      go("posts");
    },
    [go],
  );

  const visible = (posts ?? []).filter((p) =>
    filter === "all" ? true : filter === "changed" ? p.hasDraft : p.status === filter,
  );

  return (
    <>
      <Pane
        title="Posts"
        className={cn("w-full shrink-0 md:w-80", id && "hidden md:flex")}
        actions={
          <Btn tone="primary" size="sm" onClick={create} aria-label="Create new post">
            + New
          </Btn>
        }
      >
        <div className="space-y-2 border-b border-slate-200 p-3">
          <TextInput placeholder="Search posts…" value={q} onChange={(e) => setQ(e.target.value)} />
          <div className="flex gap-1">
            {(["all", "published", "draft", "changed"] as const).map((f) => (
              <button key={f} onClick={() => setFilter(f)} className={cn("rounded px-2 py-1 text-xs font-medium capitalize", filter === f ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100")}>
                {f}
              </button>
            ))}
          </div>
        </div>
        {posts === null ? (
          <EmptyState>Loading…</EmptyState>
        ) : visible.length === 0 ? (
          <EmptyState>No posts here yet.</EmptyState>
        ) : (
          <ul>
            {visible.map((p) => (
              <li key={p.id}>
                <button
                  onClick={() => go(`posts/${p.id}`)}
                  className={cn("flex w-full gap-3 border-b border-slate-100 px-3 py-2.5 text-left hover:bg-slate-50", id === p.id && "bg-blue-50 hover:bg-blue-50")}
                >
                  <span className="h-10 w-14 shrink-0 overflow-hidden rounded bg-slate-200">
                    {p.fields.coverImage && <img src={p.fields.coverImage} alt="" className="h-full w-full object-cover" loading="lazy" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-slate-900">{p.fields.title || "Untitled"}</span>
                    <span className="mt-0.5 flex items-center gap-2">
                      <StatusBadge status={p.status} hasDraft={p.hasDraft} />
                      <span className="truncate text-[11px] text-slate-500">{p.fields.category}</span>
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </Pane>
      <div className={cn("min-w-0 flex-1 bg-white", !id && "hidden md:block")}>
        {id ? (
          <>
            <button className="border-b border-slate-200 px-4 py-2 text-sm text-blue-600 md:hidden" onClick={() => go("posts")}>
              ← All posts
            </button>
            <PostEditor key={id} postId={id} authors={authors} onChanged={onChanged} onDeleted={onDeleted} notify={notify} />
          </>
        ) : (
          <EmptyState>
            <div>
              <p className="mb-3">Select a post to edit, or create a new one.</p>
              <Btn tone="primary" onClick={create}>
                + New post
              </Btn>
            </div>
          </EmptyState>
        )}
      </div>
    </>
  );
}

// ─── Authors ───
const emptyAuthor = { name: "", slug: "", jobTitle: "", credentials: "", bio: "", avatarUrl: "", profileUrl: "" };

function AuthorsTool({ docId, go, notify }: { docId?: string; go: (p: string) => void; notify: Notify }) {
  const [authors, setAuthors] = useState<Author[] | null>(null);
  const load = useCallback(() => {
    api<{ authors: Author[] }>("/api/admin/authors")
      .then((d) => setAuthors(d.authors))
      .catch((e) => notify(e.message, "error"));
  }, [notify]);
  useEffect(load, [load]);

  const current = useMemo(() => (docId === "new" ? null : authors?.find((a) => a.id === Number(docId)) ?? null), [authors, docId]);

  return (
    <>
      <Pane
        title="Authors & reviewers"
        className={cn("w-full shrink-0 md:w-80", docId && "hidden md:flex")}
        actions={
          <Btn tone="primary" size="sm" onClick={() => go("authors/new")}>
            + New
          </Btn>
        }
      >
        {authors === null ? (
          <EmptyState>Loading…</EmptyState>
        ) : authors.length === 0 ? (
          <EmptyState>Add real consultant profiles to show expertise (E-E-A-T) on articles.</EmptyState>
        ) : (
          <ul>
            {authors.map((a) => (
              <li key={a.id}>
                <button onClick={() => go(`authors/${a.id}`)} className={cn("flex w-full items-center gap-3 border-b border-slate-100 px-3 py-2.5 text-left hover:bg-slate-50", current?.id === a.id && "bg-blue-50")}>
                  <span className="grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-full bg-slate-200 text-xs font-bold">
                    {a.avatarUrl ? <img src={a.avatarUrl} alt="" className="h-full w-full object-cover" /> : a.name.slice(0, 2).toUpperCase()}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium">{a.name}</span>
                    <span className="block truncate text-xs text-slate-500">
                      {a.jobTitle || "—"} · {a.postCount} post{a.postCount === 1 ? "" : "s"}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </Pane>
      <div className={cn("min-w-0 flex-1 overflow-y-auto bg-slate-50/60", !docId && "hidden md:block")}>
        {docId && (docId === "new" || current) ? (
          <AuthorForm
            key={docId}
            initial={current ?? { id: 0, postCount: 0, ...emptyAuthor }}
            notify={notify}
            onSaved={(a) => {
              load();
              go(`authors/${a.id}`);
            }}
            onDeleted={() => {
              load();
              go("authors");
            }}
          />
        ) : (
          <EmptyState>Select an author or create one.</EmptyState>
        )}
      </div>
    </>
  );
}

function AuthorForm({ initial, notify, onSaved, onDeleted }: { initial: Author; notify: Notify; onSaved: (a: Author) => void; onDeleted: () => void }) {
  const [a, setA] = useState(initial);
  const [saving, setSaving] = useState(false);
  const isNew = !initial.id;
  const set = (patch: Partial<Author>) => setA((prev) => ({ ...prev, ...patch }));

  const save = async () => {
    setSaving(true);
    try {
      const body = { ...a, slug: a.slug || slugify(a.name) };
      const { author } = await api<{ author: Author }>(isNew ? "/api/admin/authors" : `/api/admin/authors/${a.id}`, { method: isNew ? "POST" : "PUT", body });
      notify("Author saved", "success");
      onSaved(author);
    } catch (e) {
      notify((e as Error).message, "error");
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!confirm(`Delete ${a.name}? Their posts will show the organisation as author.`)) return;
    try {
      await api(`/api/admin/authors/${a.id}`, { method: "DELETE" });
      onDeleted();
    } catch (e) {
      notify((e as Error).message, "error");
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-5 p-6">
      <h2 className="text-lg font-bold">{isNew ? "New author" : a.name}</h2>
      <p className="rounded-md bg-blue-50 p-3 text-xs text-blue-900">Only add real people with their consent. Credentials appear on articles and in structured data.</p>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Name" htmlFor="a-name">
          <TextInput id="a-name" value={a.name} onChange={(e) => set({ name: e.target.value, ...(isNew ? { slug: slugify(e.target.value) } : {}) })} />
        </Field>
        <Field label="Slug" htmlFor="a-slug">
          <TextInput id="a-slug" value={a.slug} onChange={(e) => set({ slug: e.target.value.toLowerCase() })} />
        </Field>
        <Field label="Job title" htmlFor="a-job">
          <TextInput id="a-job" placeholder="e.g. Senior Education Consultant" value={a.jobTitle} onChange={(e) => set({ jobTitle: e.target.value })} />
        </Field>
        <Field label="Credentials" htmlFor="a-cred">
          <TextInput id="a-cred" placeholder="e.g. BCCEC-certified, MSc Education" value={a.credentials} onChange={(e) => set({ credentials: e.target.value })} />
        </Field>
      </div>
      <Field label="Bio" htmlFor="a-bio">
        <TextArea id="a-bio" rows={4} value={a.bio} onChange={(e) => set({ bio: e.target.value })} />
      </Field>
      <Field label="Profile URL" htmlFor="a-url" hint="LinkedIn or team page (https://…)">
        <TextInput id="a-url" value={a.profileUrl} onChange={(e) => set({ profileUrl: e.target.value })} />
      </Field>
      <Field label="Photo">
        <ImageField value={a.avatarUrl} notify={notify} onChange={(url) => set({ avatarUrl: url })} />
      </Field>
      <div className="flex gap-2">
        <Btn tone="primary" disabled={saving || !a.name} onClick={save}>
          {saving ? "Saving…" : "Save author"}
        </Btn>
        {!isNew && (
          <Btn tone="danger" onClick={remove}>
            Delete
          </Btn>
        )}
      </div>
    </div>
  );
}

// ─── Users (admin only) ───
type UserRow = { id: number; email: string; name: string; role: "admin" | "editor"; lastLoginAt: string | null };

function UsersTool({ me, notify }: { me: CmsUser; notify: Notify }) {
  const [users, setUsers] = useState<UserRow[] | null>(null);
  const [form, setForm] = useState({ name: "", email: "", role: "editor", password: "" });
  const load = useCallback(() => {
    api<{ users: UserRow[] }>("/api/admin/users")
      .then((d) => setUsers(d.users))
      .catch((e) => notify(e.message, "error"));
  }, [notify]);
  useEffect(load, [load]);

  const add = async () => {
    try {
      await api("/api/admin/users", { method: "POST", body: form });
      setForm({ name: "", email: "", role: "editor", password: "" });
      notify("User added", "success");
      load();
    } catch (e) {
      notify((e as Error).message, "error");
    }
  };
  const patch = async (u: UserRow, body: Record<string, string>, msg: string) => {
    try {
      await api(`/api/admin/users/${u.id}`, { method: "PUT", body });
      notify(msg, "success");
      load();
    } catch (e) {
      notify((e as Error).message, "error");
    }
  };
  const remove = async (u: UserRow) => {
    if (!confirm(`Remove ${u.email}?`)) return;
    try {
      await api(`/api/admin/users/${u.id}`, { method: "DELETE" });
      load();
    } catch (e) {
      notify((e as Error).message, "error");
    }
  };

  return (
    <div className="min-w-0 flex-1 overflow-y-auto p-6">
      <div className="mx-auto max-w-4xl space-y-6">
        <h1 className="text-xl font-bold">Studio users</h1>
        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-2">Name</th>
                <th className="px-4 py-2">Role</th>
                <th className="px-4 py-2">Last sign-in</th>
                <th className="px-4 py-2" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(users ?? []).map((u) => (
                <tr key={u.id}>
                  <td className="px-4 py-2">
                    <p className="font-medium">{u.name}</p>
                    <p className="text-xs text-slate-500">{u.email}</p>
                  </td>
                  <td className="px-4 py-2">
                    <Select value={u.role} disabled={u.id === me.id} onChange={(e) => patch(u, { role: e.target.value }, "Role updated")} className="w-28">
                      <option value="editor">Editor</option>
                      <option value="admin">Admin</option>
                    </Select>
                  </td>
                  <td className="px-4 py-2 text-xs text-slate-500">{u.lastLoginAt ? timeAgo(u.lastLoginAt) : "Never"}</td>
                  <td className="space-x-1 px-4 py-2 text-right">
                    <Btn
                      size="sm"
                      onClick={() => {
                        const pw = prompt(`New password for ${u.email} (min 12 characters)`);
                        if (pw) patch(u, { password: pw }, "Password reset");
                      }}
                    >
                      Reset password
                    </Btn>
                    {u.id !== me.id && (
                      <Btn size="sm" tone="danger" onClick={() => remove(u)}>
                        Remove
                      </Btn>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="space-y-4 rounded-lg border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-semibold">Add user</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextInput placeholder="Name" aria-label="Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            <TextInput placeholder="Email" aria-label="Email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            <Select aria-label="Role" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
              <option value="editor">Editor — write & publish content</option>
              <option value="admin">Admin — also manage users</option>
            </Select>
            <TextInput
              placeholder="Temporary password (min 12)"
              aria-label="Temporary password"
              type="password"
              autoComplete="new-password"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
            />
          </div>
          <Btn tone="primary" disabled={!form.name || !form.email || form.password.length < 12} onClick={add}>
            Add user
          </Btn>
        </div>
      </div>
    </div>
  );
}

function AccountTool({ notify }: { notify: Notify }) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirmPw, setConfirmPw] = useState("");
  const submit = async () => {
    if (next !== confirmPw) return notify("New passwords do not match", "error");
    try {
      await api("/api/admin/account", { method: "PUT", body: { currentPassword: current, newPassword: next } });
      setCurrent("");
      setNext("");
      setConfirmPw("");
      notify("Password changed. Other sessions were signed out.", "success");
    } catch (e) {
      notify((e as Error).message, "error");
    }
  };
  return (
    <div className="min-w-0 flex-1 overflow-y-auto p-6">
      <div className="mx-auto max-w-md space-y-4 rounded-lg border border-slate-200 bg-white p-6">
        <h1 className="text-lg font-bold">Change password</h1>
        <Field label="Current password" htmlFor="pw-cur">
          <TextInput id="pw-cur" type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} />
        </Field>
        <Field label="New password" htmlFor="pw-new" hint="At least 12 characters. A passphrase works well.">
          <TextInput id="pw-new" type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} />
        </Field>
        <Field label="Confirm new password" htmlFor="pw-conf">
          <TextInput id="pw-conf" type="password" autoComplete="new-password" value={confirmPw} onChange={(e) => setConfirmPw(e.target.value)} />
        </Field>
        <Btn tone="primary" disabled={!current || next.length < 12} onClick={submit}>
          Update password
        </Btn>
      </div>
    </div>
  );
}
