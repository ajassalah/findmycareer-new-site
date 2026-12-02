import { useState } from "react";
import type { FormEvent } from "react";
import { motion } from "framer-motion";
import { PageHero } from "@/components/PageHero";
import { DESTINATIONS } from "@/lib/data";
import { fadeUp, stagger, viewportOnce } from "@/lib/animations";
import { trackEvent } from "@/lib/analytics";
import { Send } from "lucide-react";


export default function Apply() {
  const [status, setStatus] = useState<"idle" | "sending" | "success" | "error">("idle");
  const [errorMessage, setErrorMessage] = useState("");

  // Previously this form only called preventDefault(), so applications were never delivered.
  // It now reuses the existing /api/contact email endpoint.
  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formElement = event.currentTarget;
    const f = new FormData(formElement);
    const value = (k: string) => String(f.get(k) ?? "").trim();
    setStatus("sending");
    setErrorMessage("");
    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: `${value("firstName")} ${value("lastName")}`.trim(),
          email: value("email"),
          phone: value("phone"),
          interestedIn: `Application — ${value("destination")}`,
          message: [value("program") && `Program of interest: ${value("program")}`, value("message")].filter(Boolean).join("\n\n"),
        }),
      });
      if (!response.ok) {
        const data = (await response.json().catch(() => null)) as { error?: string } | null;
        throw new Error(data?.error || "Application submission failed");
      }
      setStatus("success");
      // No personal data is sent to analytics.
      trackEvent("generate_lead", { form_id: "apply_now" });
      formElement.reset();
    } catch (error) {
      setStatus("error");
      setErrorMessage(error instanceof Error ? error.message : "Unable to send your application.");
    }
  };

  return (
    <>
      <PageHero
        eyebrow="Apply now"
        title={<>Start your application — <span className="text-accent">in minutes</span></>}
        subtitle="Tell us a bit about you. An advisor will reach out within 24 hours with a tailored plan."
      />
      <section className="py-20 bg-background">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.form
            initial="hidden"
            whileInView="show"
            viewport={viewportOnce}
            variants={stagger(0.08)}
            onSubmit={handleSubmit}
            className="rounded-3xl border border-border bg-card p-6 lg:p-10 shadow-[var(--shadow-elegant)] space-y-4"
          >
            <motion.div variants={fadeUp} className="grid sm:grid-cols-2 gap-4">
              <Field label="First name" name="firstName" placeholder="Dineth" required autoComplete="given-name" />
              <Field label="Last name" name="lastName" placeholder="Perera" autoComplete="family-name" />
            </motion.div>
            <motion.div variants={fadeUp} className="grid sm:grid-cols-2 gap-4">
              <Field label="Email" name="email" type="email" placeholder="you@email.com" required autoComplete="email" />
              <Field label="Phone" name="phone" type="tel" placeholder="+94 ..." autoComplete="tel" />
            </motion.div>
            <motion.div variants={fadeUp}>
              <label htmlFor="apply-destination" className="text-sm font-medium text-foreground">Preferred destination</label>
              <select id="apply-destination" name="destination" className="mt-1 w-full rounded-xl border border-input bg-background px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-accent">
                {DESTINATIONS.map((d) => <option key={d.name} value={d.name}>{d.flag} {d.name}</option>)}
              </select>
            </motion.div>
            <motion.div variants={fadeUp}>
              <label htmlFor="apply-program" className="text-sm font-medium text-foreground">Program of interest</label>
              <input id="apply-program" name="program" placeholder="e.g. MSc Computer Science" className="mt-1 w-full rounded-xl border border-input bg-background px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-accent" />
            </motion.div>
            <motion.div variants={fadeUp}>
              <label htmlFor="apply-message" className="text-sm font-medium text-foreground">Anything else?</label>
              <textarea id="apply-message" name="message" rows={4} placeholder="Goals, timelines, budget..." className="mt-1 w-full rounded-xl border border-input bg-background px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-accent" />
            </motion.div>
            <motion.button
              variants={fadeUp}
              type="submit"
              disabled={status === "sending"}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-accent text-accent-foreground font-semibold hover:scale-105 transition-transform disabled:opacity-60 disabled:hover:scale-100"
            >
              {status === "sending" ? "Sending…" : "Submit application"} <Send className="w-4 h-4" />
            </motion.button>
            <div aria-live="polite">
              {status === "success" && (
                <p className="text-sm font-medium text-emerald-600">Thank you — your application has been sent. An advisor will contact you soon.</p>
              )}
              {status === "error" && <p className="text-sm font-medium text-destructive">{errorMessage}</p>}
            </div>
          </motion.form>
        </div>
      </section>
    </>
  );
}

function Field({ label, name, ...rest }: { label: string; name: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  const id = `apply-${name}`;
  return (
    <div>
      <label htmlFor={id} className="text-sm font-medium text-foreground">{label}</label>
      <input id={id} name={name} {...rest} className="mt-1 w-full rounded-xl border border-input bg-background px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-accent" />
    </div>
  );
}
