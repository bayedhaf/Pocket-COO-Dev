import { z } from "zod";
import type { Messages } from "@/server/i18n";
import type { InlineKeyboard } from "@/server/telegram/types";

/**
 * Button payloads, "<scope>:<action>:<arg>". Telegram limits callback_data to 64 bytes;
 * ids are cuids (~25 chars) so every payload fits.
 *   d  = owner draft (c confirm, e edit, x cancel)
 *   o  = owner decision on a customer order (a approve, r reject)
 *   oc = customer's own order card (s send, x cancel)
 *   st = stock update (c confirm, x cancel) with a nonce
 *   ob = onboarding (cur <code>, lang <code>)
 *   del = delete my data (y yes, n no) with a nonce
 */
export const callbackSchema = z
  .string()
  .max(64)
  .regex(/^(d|o|oc|st|ob|del):([a-z]{1,4}):([A-Za-z0-9_-]{1,40})$/)
  .transform((value) => {
    const [scope, action, arg] = value.split(":");
    return { scope, action, arg };
  });

export type CallbackData = z.infer<typeof callbackSchema>;

export function parseCallback(data: string | undefined): CallbackData | null {
  const parsed = callbackSchema.safeParse(data ?? "");
  return parsed.success ? parsed.data : null;
}

const cb = (text: string, data: string) => ({ text, callback_data: data });

export function draftKeyboard(t: Messages, id: string): InlineKeyboard {
  return [
    [
      cb(t.buttons.confirm, `d:c:${id}`),
      cb(t.buttons.edit, `d:e:${id}`),
      cb(t.buttons.cancel, `d:x:${id}`),
    ],
  ];
}

export function stockKeyboard(t: Messages, nonce: string): InlineKeyboard {
  return [[cb(t.buttons.confirm, `st:c:${nonce}`), cb(t.buttons.cancel, `st:x:${nonce}`)]];
}

export function customerOrderKeyboard(t: Messages, id: string): InlineKeyboard {
  return [[cb(t.buttons.sendOrder, `oc:s:${id}`), cb(t.buttons.cancel, `oc:x:${id}`)]];
}

export function ownerOrderKeyboard(t: Messages, id: string): InlineKeyboard {
  return [[cb(t.buttons.approve, `o:a:${id}`), cb(t.buttons.reject, `o:r:${id}`)]];
}

export function deleteKeyboard(t: Messages, nonce: string): InlineKeyboard {
  return [
    [cb(t.buttons.deleteEverything, `del:y:${nonce}`)],
    [cb(t.buttons.keep, `del:n:${nonce}`)],
  ];
}

export function choiceKeyboard(
  prefix: "ob:cur" | "ob:lang",
  options: Array<[string, string]>,
): InlineKeyboard {
  return options.map(([value, label]) => [cb(label, `${prefix}:${value}`)]);
}

export function urlKeyboard(text: string, url: string): InlineKeyboard {
  return [[{ text, url }]];
}
