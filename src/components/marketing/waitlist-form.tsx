"use client";

import { useActionState } from "react";
import { joinWaitlistAction, type WaitlistState } from "@/app/(marketing)/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Messages } from "@/server/i18n";

type Copy = Messages["site"]["waitlist"];
const initial: WaitlistState = { status: "idle" };

export function WaitlistForm({ copy }: { copy: Copy }) {
  const [state, action, pending] = useActionState(joinWaitlistAction, initial);
  const errors = state.errors ?? {};
  const message = (key: string | undefined) =>
    key ? (copy.errors[key as keyof Copy["errors"]] ?? copy.error) : undefined;

  if (state.status === "success" || state.status === "already_joined") {
    return (
      <p
        role="status"
        className="rounded-lg border border-emerald-600/30 bg-emerald-50 p-4 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-100"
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
      <Label htmlFor={`waitlist-${name}`}>{label}</Label>
      <Input
        id={`waitlist-${name}`}
        name={name}
        required
        aria-invalid={Boolean(errors[name])}
        aria-describedby={errors[name] ? `waitlist-${name}-error` : undefined}
        className="h-10"
        {...props}
      />
      {errors[name] && (
        <p id={`waitlist-${name}-error`} className="text-sm text-destructive">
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
      <div aria-live="polite">{banner && <p className="text-sm text-destructive">{banner}</p>}</div>
      <Button type="submit" size="lg" className="h-10 w-full sm:w-auto" disabled={pending}>
        {pending ? copy.pending : copy.submit}
      </Button>
      <p className="text-xs text-muted-foreground">{copy.privacyNote}</p>
    </form>
  );
}
