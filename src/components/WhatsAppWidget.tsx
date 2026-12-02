import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { X, Send } from "lucide-react";
import { trackEvent } from "@/lib/analytics";

const WHATSAPP_NUMBER = "447454414404";
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function WhatsAppIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={className} fill="currentColor">
      <path d="M16.04 3C8.86 3 3.04 8.82 3.04 16c0 2.29.6 4.53 1.74 6.5L3 29l6.68-1.75A12.9 12.9 0 0 0 16.04 29C23.22 29 29 23.18 29 16S23.22 3 16.04 3Zm0 23.64c-1.97 0-3.9-.53-5.58-1.53l-.4-.24-3.96 1.04 1.06-3.86-.26-.4a10.6 10.6 0 0 1-1.63-5.65c0-5.87 4.78-10.64 10.66-10.64 5.87 0 10.6 4.77 10.6 10.64 0 5.87-4.73 10.64-10.5 10.64Zm5.84-7.97c-.32-.16-1.89-.93-2.18-1.04-.3-.1-.5-.16-.72.16-.21.32-.82 1.04-1 1.25-.19.21-.37.24-.69.08-.32-.16-1.35-.5-2.57-1.59-.95-.85-1.6-1.9-1.78-2.22-.19-.32-.02-.49.14-.65.14-.14.32-.37.48-.56.16-.18.21-.32.32-.53.1-.21.05-.4-.03-.56-.08-.16-.72-1.73-.98-2.37-.26-.62-.52-.54-.72-.55h-.61c-.21 0-.56.08-.85.4-.3.32-1.12 1.09-1.12 2.66 0 1.57 1.14 3.09 1.3 3.3.16.21 2.25 3.43 5.44 4.81.76.33 1.35.52 1.81.67.76.24 1.45.21 2 .13.61-.09 1.89-.77 2.16-1.52.27-.75.27-1.39.19-1.52-.08-.13-.29-.21-.61-.37Z" />
    </svg>
  );
}

/**
 * Floating WhatsApp button (bottom right). Asks for name, email and a title first, then opens a WhatsApp
 * chat with those details pre-filled. Nothing is stored or sent to our server; the details only go into
 * the WhatsApp message the visitor sends themselves.
 */
export function WhatsAppWidget() {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [title, setTitle] = useState("");
  const [error, setError] = useState("");
  const firstField = useRef<HTMLInputElement>(null);
  const id = useId();

  useEffect(() => {
    if (!open) return;
    firstField.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const n = name.trim();
    const em = email.trim();
    const t = title.trim();
    if (!n || !em || !t) return setError("Please fill in your name, email and title.");
    if (!EMAIL_RE.test(em)) return setError("Please enter a valid email address.");
    setError("");
    const text = `Hello Find My Career,\n\nName: ${n}\nEmail: ${em}\nTitle: ${t}`;
    trackEvent("whatsapp_click", { location: "floating_widget" });
    window.open(`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
    setOpen(false);
  };

  const inputClass =
    "w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/70 focus:border-[#25D366] focus:outline-none focus:ring-2 focus:ring-[#25D366]/30";

  return (
    <div className="fixed bottom-5 right-5 z-40 flex flex-col items-end gap-3 sm:bottom-6 sm:right-6" style={{ marginBottom: "env(safe-area-inset-bottom)" }}>
      {open && (
        <div
          id={`${id}-panel`}
          role="dialog"
          aria-modal="false"
          aria-labelledby={`${id}-heading`}
          className="w-[calc(100vw-2.5rem)] max-w-sm overflow-hidden rounded-2xl border border-border bg-card shadow-2xl"
        >
          <div className="flex items-center justify-between gap-3 bg-[#075E54] px-4 py-3 text-white">
            <div className="flex items-center gap-2.5">
              <WhatsAppIcon className="h-6 w-6" />
              <div>
                <p id={`${id}-heading`} className="text-sm font-bold leading-tight">
                  Chat with us on WhatsApp
                </p>
                <p className="text-xs text-white/80">Tell us a little about you first</p>
              </div>
            </div>
            <button type="button" onClick={() => setOpen(false)} className="rounded-full p-1.5 hover:bg-white/15" aria-label="Close WhatsApp chat form">
              <X className="h-4 w-4" />
            </button>
          </div>
          <form onSubmit={submit} noValidate className="space-y-3 p-4">
            <div>
              <label htmlFor={`${id}-name`} className="mb-1 block text-xs font-semibold text-foreground">
                Name
              </label>
              <input ref={firstField} id={`${id}-name`} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={100} required className={inputClass} placeholder="Your full name" />
            </div>
            <div>
              <label htmlFor={`${id}-email`} className="mb-1 block text-xs font-semibold text-foreground">
                Email
              </label>
              <input id={`${id}-email`} type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" maxLength={150} required className={inputClass} placeholder="you@example.com" />
            </div>
            <div>
              <label htmlFor={`${id}-title`} className="mb-1 block text-xs font-semibold text-foreground">
                Title
              </label>
              <input id={`${id}-title`} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={150} required className={inputClass} placeholder="e.g. Study in the UK" />
            </div>
            {error && (
              <p role="alert" className="text-xs font-medium text-red-500">
                {error}
              </p>
            )}
            <button type="submit" className="flex w-full items-center justify-center gap-2 rounded-full bg-[#25D366] px-4 py-2.5 text-sm font-bold text-white shadow-lg transition-transform hover:scale-[1.02] active:scale-95">
              <Send className="h-4 w-4" /> Continue to WhatsApp
            </button>
          </form>
        </div>
      )}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls={`${id}-panel`}
        aria-label={open ? "Close WhatsApp chat form" : "Chat with us on WhatsApp"}
        className="grid h-14 w-14 place-items-center rounded-full bg-[#25D366] text-white shadow-xl shadow-black/20 transition-transform hover:scale-110 active:scale-95"
      >
        {open ? <X className="h-6 w-6" /> : <WhatsAppIcon className="h-8 w-8" />}
      </button>
    </div>
  );
}
