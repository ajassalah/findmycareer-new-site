import { useState } from "react";
import type { FormEvent } from "react";
import type { GetServerSideProps } from "next";
import { getSessionUser } from "@/lib/cms/auth";
import { isDbConfigured } from "@/lib/cms/db";

type Props = { next: string; dbReady: boolean };

const safeNext = (value: unknown) => (typeof value === "string" && value.startsWith("/admin") && !value.startsWith("//") ? value : "/admin");

export const getServerSideProps: GetServerSideProps<Props> = async ({ req, res, query }) => {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Robots-Tag", "noindex, nofollow");
  const next = safeNext(query.next);
  if (!isDbConfigured()) return { props: { next, dbReady: false } };
  try {
    if (await getSessionUser(req)) return { redirect: { destination: next, permanent: false } };
  } catch {
    return { props: { next, dbReady: false } };
  }
  return { props: { next, dbReady: true } };
};

export default function LoginPage({ next, dbReady }: Props) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-fmc-studio": "1" },
        body: JSON.stringify({ email, password }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error || "Sign-in failed");
      window.location.href = next;
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  return (
    <main className="grid min-h-screen place-items-center bg-slate-900 px-4">
      <form onSubmit={submit} className="w-full max-w-sm space-y-5 rounded-xl bg-white p-8 shadow-2xl">
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded bg-amber-400 text-sm font-black text-slate-900">FM</span>
          <div>
            <h1 className="text-lg font-bold text-slate-900">Find My Career Studio</h1>
            <p className="text-xs text-slate-500">Sign in to manage website content</p>
          </div>
        </div>
        {!dbReady && (
          <p className="rounded-md bg-amber-50 p-3 text-sm text-amber-900">
            The CMS database is not reachable. Check <code>DATABASE_URL</code> and that MySQL is running.
          </p>
        )}
        <div className="space-y-1.5">
          <label htmlFor="email" className="text-sm font-semibold text-slate-800">
            Email
          </label>
          <input
            id="email"
            type="email"
            autoComplete="username"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="password" className="text-sm font-semibold text-slate-800">
            Password
          </label>
          <input
            id="password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          />
        </div>
        {error && (
          <p role="alert" className="text-sm text-red-600">
            {error}
          </p>
        )}
        <button disabled={busy} className="w-full rounded-md bg-blue-600 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60">
          {busy ? "Signing in…" : "Sign in"}
        </button>
      </form>
    </main>
  );
}
