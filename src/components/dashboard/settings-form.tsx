"use client";

import { useActionState } from "react";
import { deleteShopAction, updateSettingsAction, type FormState } from "@/app/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const initial: FormState = { ok: true, message: "" };
const selectClass =
  "h-8 w-full rounded-lg border border-input bg-background px-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

export interface SettingsValues {
  name: string;
  currency: string;
  language: string;
  remindersEnabled: boolean;
  reminderMaxSends: number;
  reminderIntervalDays: number;
  aiDailyCallCap: number | null;
}

function FieldError({ id, message }: { id: string; message?: string }) {
  return message ? (
    <p id={id} className="text-xs text-destructive">
      {message}
    </p>
  ) : null;
}

export function SettingsForm({
  values,
  currencies,
  languages,
  defaultAiCap,
}: {
  values: SettingsValues;
  currencies: string[];
  languages: Array<[string, string]>;
  defaultAiCap: number;
}) {
  const [state, action, pending] = useActionState(updateSettingsAction, initial);
  const err = state.errors ?? {};
  return (
    <form action={action} className="grid max-w-xl gap-5">
      <div className="grid gap-1.5">
        <Label htmlFor="name">Business name</Label>
        <Input
          id="name"
          name="name"
          defaultValue={values.name}
          required
          maxLength={80}
          aria-invalid={Boolean(err.name)}
          aria-describedby="name-error"
        />
        <FieldError id="name-error" message={err.name} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="grid gap-1.5">
          <Label htmlFor="currency">Currency</Label>
          <select
            id="currency"
            name="currency"
            defaultValue={values.currency}
            className={selectClass}
          >
            {currencies.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="language">Language</Label>
          <select
            id="language"
            name="language"
            defaultValue={values.language}
            className={selectClass}
          >
            {languages.map(([code, label]) => (
              <option key={code} value={code}>
                {label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <fieldset className="grid gap-4 rounded-lg border p-4">
        <legend className="px-1 text-sm font-medium">Debt reminders</legend>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            name="remindersEnabled"
            defaultChecked={values.remindersEnabled}
            className="size-4 accent-primary"
          />
          Send reminders when debts are due
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-1.5">
            <Label htmlFor="reminderMaxSends">Max reminders per debt</Label>
            <Input
              id="reminderMaxSends"
              name="reminderMaxSends"
              type="number"
              min={0}
              max={10}
              defaultValue={values.reminderMaxSends}
              aria-invalid={Boolean(err.reminderMaxSends)}
              aria-describedby="max-error"
            />
            <FieldError id="max-error" message={err.reminderMaxSends} />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="reminderIntervalDays">Days between reminders</Label>
            <Input
              id="reminderIntervalDays"
              name="reminderIntervalDays"
              type="number"
              min={1}
              max={30}
              defaultValue={values.reminderIntervalDays}
              aria-invalid={Boolean(err.reminderIntervalDays)}
              aria-describedby="interval-error"
            />
            <FieldError id="interval-error" message={err.reminderIntervalDays} />
          </div>
        </div>
      </fieldset>

      <div className="grid gap-1.5">
        <Label htmlFor="aiDailyCallCap">Daily AI limit (messages the AI may read per day)</Label>
        <Input
          id="aiDailyCallCap"
          name="aiDailyCallCap"
          type="number"
          min={1}
          max={5000}
          defaultValue={values.aiDailyCallCap ?? ""}
          placeholder={`Default: ${defaultAiCap}`}
          aria-invalid={Boolean(err.aiDailyCallCap)}
          aria-describedby="cap-help cap-error"
        />
        <p id="cap-help" className="text-xs text-muted-foreground">
          Caps your Gemini spending. Leave blank for the default.
        </p>
        <FieldError id="cap-error" message={err.aiDailyCallCap} />
      </div>

      <div className="flex items-center gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save settings"}
        </Button>
        <p
          role="status"
          className={state.ok ? "text-sm text-muted-foreground" : "text-sm text-destructive"}
        >
          {state.message}
        </p>
      </div>
    </form>
  );
}

export function DeleteShopForm() {
  const [state, action, pending] = useActionState(deleteShopAction, initial);
  return (
    <form action={action} className="grid max-w-xl gap-3">
      <p className="text-sm">
        Permanently deletes your shop and all its data: sales, expenses, debts, customers, stock and
        messages. This cannot be undone.
      </p>
      <div className="grid gap-1.5">
        <Label htmlFor="confirm">Type DELETE to confirm</Label>
        <Input
          id="confirm"
          name="confirm"
          autoComplete="off"
          aria-invalid={Boolean(state.errors?.confirm)}
          aria-describedby="confirm-error"
        />
        <FieldError id="confirm-error" message={state.errors?.confirm} />
      </div>
      <div>
        <Button type="submit" variant="destructive" disabled={pending}>
          {pending ? "Deleting…" : "Delete my data"}
        </Button>
      </div>
    </form>
  );
}
