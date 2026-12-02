import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, TextareaHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export function Btn({
  tone = "default",
  size = "md",
  className,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { tone?: "default" | "primary" | "danger" | "ghost" | "success"; size?: "sm" | "md" }) {
  return (
    <button
      type="button"
      {...rest}
      className={cn(
        "inline-flex items-center justify-center gap-1.5 rounded-md font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500",
        size === "sm" ? "px-2.5 py-1.5 text-xs" : "px-3.5 py-2 text-sm",
        tone === "primary" && "bg-blue-600 text-white hover:bg-blue-700",
        tone === "success" && "bg-emerald-600 text-white hover:bg-emerald-700",
        tone === "danger" && "bg-white text-red-600 border border-red-200 hover:bg-red-50",
        tone === "ghost" && "text-slate-600 hover:bg-slate-100",
        tone === "default" && "bg-white text-slate-800 border border-slate-300 hover:bg-slate-50",
        className,
      )}
    />
  );
}

export function Field({
  label,
  hint,
  counter,
  error,
  children,
  htmlFor,
}: {
  label: string;
  hint?: ReactNode;
  counter?: { value: number; ideal: [number, number]; max?: number };
  error?: string | null;
  children: ReactNode;
  htmlFor?: string;
}) {
  const c = counter;
  const counterTone = !c ? "" : c.value === 0 ? "text-slate-400" : c.value < c.ideal[0] || c.value > c.ideal[1] ? "text-amber-600" : "text-emerald-600";
  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={htmlFor} className="text-sm font-semibold text-slate-800">
          {label}
        </label>
        {c && (
          <span className={cn("text-xs tabular-nums", counterTone)}>
            {c.value}
            {c.max ? ` / ${c.max}` : ""} · ideal {c.ideal[0]}–{c.ideal[1]}
          </span>
        )}
      </div>
      {hint && <p className="text-xs text-slate-500">{hint}</p>}
      {children}
      {error && <p className="text-xs text-red-600">{error}</p>}
    </div>
  );
}

const inputCls =
  "w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 disabled:bg-slate-50";

export function TextInput(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={cn(inputCls, props.className)} />;
}

export function TextArea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={cn(inputCls, "leading-relaxed", props.className)} />;
}

export function Select(props: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={cn(inputCls, props.className)} />;
}

export function StatusBadge({ status, hasDraft }: { status: "draft" | "published"; hasDraft?: boolean }) {
  if (status === "published" && hasDraft)
    return <span className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-semibold bg-amber-100 text-amber-800">● Changed</span>;
  if (status === "published")
    return <span className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-semibold bg-emerald-100 text-emerald-800">● Published</span>;
  return <span className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-semibold bg-slate-200 text-slate-700">○ Draft</span>;
}

export function Pane({ title, actions, children, className }: { title: ReactNode; actions?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn("flex min-h-0 flex-col border-r border-slate-200 bg-white", className)}>
      <header className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-slate-200 px-4">
        <h2 className="truncate text-sm font-semibold text-slate-900">{title}</h2>
        <div className="flex items-center gap-1">{actions}</div>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
    </section>
  );
}

export function EmptyState({ children }: { children: ReactNode }) {
  return <div className="grid h-full place-items-center p-8 text-center text-sm text-slate-500">{children}</div>;
}

export function Toast({ message, tone = "info", onClose }: { message: string; tone?: "info" | "error" | "success"; onClose: () => void }) {
  return (
    <div
      role="status"
      className={cn(
        "fixed bottom-5 right-5 z-[60] flex max-w-md items-start gap-3 rounded-lg px-4 py-3 text-sm shadow-xl",
        tone === "error" ? "bg-red-600 text-white" : tone === "success" ? "bg-emerald-600 text-white" : "bg-slate-900 text-white",
      )}
    >
      <span className="flex-1">{message}</span>
      <button onClick={onClose} className="opacity-80 hover:opacity-100" aria-label="Dismiss">
        ✕
      </button>
    </div>
  );
}
