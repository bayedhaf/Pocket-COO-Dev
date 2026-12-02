"use client";

import { useActionState } from "react";
import { joinWaitlistAction, type WaitlistState } from "@/app/(marketing)/actions";
import type { Messages } from "@/server/i18n";

type Copy = Messages["site"]["waitlist"];
const initial: WaitlistState = { status: "idle" };

const inputClass =
  "h-12 w-full rounded-full border border-white/20 bg-white/10 px-5 text-base text-white placeholder:text-white/60 outline-none transition-colors duration-200 focus-visible:border-primary aria-[invalid=true]:border-red-300";

/** Waitlist form for the dark call-to-action panel: pill inputs, inline errors. */
export function WaitlistForm({ copy }: { copy: Copy }) {
  const [state, action, pending] = useActionState(joinWaitlistAction, initial);
  const errors = state.errors ?? {};
  const message = (key: string | undefined) =>
    key ? (copy.errors[key as keyof Copy["errors"]] ?? copy.error) : undefined;

  if (state.status === "success" || state.status === "already_joined") {
    return (
      <p
        role="status"
        className="animate-pop rounded-2xl border border-emerald-300/40 bg-emerald-300/10 p-4 text-emerald-50"
      >
        {state.status === "success" ? copy.success : copy.alreadyJoined}
      </p>
    );
  }

  const banner =
    state.status === "invalid"
      ? copy.fixErrors
      : state.status === "rate_limited"
        ? copy.rateLimited
        : state.status === "error"
          ? copy.error
          : null;

  const field = (
    name: "contact" | "country" | "language",
    label: string,
    props: React.ComponentProps<"input">,
  ) => (
    <div className="grid gap-1.5">
      <label htmlFor={`waitlist-${name}`} className="text-sm font-medium text-white">
        {label}
      </label>
      <input
        id={`waitlist-${name}`}
        name={name}
        required
        aria-invalid={Boolean(errors[name])}
        aria-describedby={errors[name] ? `waitlist-${name}-error` : undefined}
        className={inputClass}
        {...props}
      />
      {errors[name] && (
        <p id={`waitlist-${name}-error`} className="text-sm text-red-200">
          {message(errors[name])}
        </p>
      )}
    </div>
  );

  return (
    <form action={action} className="grid gap-4" noValidate>
      {field("contact", copy.contact, {
        autoComplete: "email",
        maxLength: 120,
        inputMode: "email",
      })}
      <div className="grid gap-4 sm:grid-cols-2">
        {field("country", copy.country, { autoComplete: "country-name", maxLength: 60 })}
        {field("language", copy.language, { maxLength: 40 })}
      </div>
      {/* Honeypot for bots: hidden from people and assistive technology. */}
      <div aria-hidden="true" className="hidden">
        <label htmlFor="waitlist-website">Website</label>
        <input id="waitlist-website" name="website" tabIndex={-1} autoComplete="off" />
      </div>
      <div aria-live="polite">{banner && <p className="text-sm text-red-200">{banner}</p>}</div>
      <button
        type="submit"
        disabled={pending}
        className="shine inline-flex h-12 items-center justify-center rounded-full bg-primary px-6 text-base font-semibold text-primary-foreground disabled:opacity-60 sm:w-fit"
      >
        {pending ? copy.pending : copy.submit}
      </button>
      <p className="text-xs text-white/75">{copy.privacyNote}</p>
    </form>
  );
}
