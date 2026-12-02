import type { CSSProperties } from "react";
import type { Messages } from "@/server/i18n";

/**
 * Hero chat demo. Pure CSS: each message "pops" in on a fixed delay (1.0s, 2.2s,
 * 3.6s, 4.4s), so it ships no JavaScript. Under reduced motion the animations are off
 * and the finished conversation shows at once. The whole demo is one image for
 * assistive technology (its text is decorative).
 */
const DELAYS = [1000, 2200, 3600, 4400];

export function ChatDemo({
  copy,
  buttons,
}: {
  copy: Messages["site"]["mockup"];
  buttons: Messages["buttons"];
}) {
  const step = (i: number) => ({ "--d": `${DELAYS[i]}ms` }) as CSSProperties;
  const owner =
    "ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-primary px-3.5 py-2 text-primary-foreground";
  const bot = "w-fit max-w-[88%] rounded-2xl rounded-bl-md border bg-card px-3.5 py-2";
  return (
    <figure role="img" aria-label={copy.label} className="mx-auto w-full max-w-sm animate-float">
      <div
        aria-hidden="true"
        className="rounded-[28px] border border-border-strong bg-card/80 p-3 shadow-2xl backdrop-blur"
      >
        <div className="mb-3 flex items-center gap-2.5 rounded-2xl bg-background/70 px-3 py-2">
          <span className="flex size-8 items-center justify-center rounded-full bg-gradient-to-br from-primary to-violet text-xs font-bold text-primary-foreground">
            PC
          </span>
          <span className="text-sm font-medium">{copy.botName}</span>
        </div>
        <div className="flex min-h-[17rem] flex-col gap-2 text-sm" data-chat-demo="">
          <p className={`${owner} chat-pop`} style={step(0)}>
            {copy.user}
          </p>
          <div className={`${bot} chat-pop`} style={step(1)}>
            <p>{copy.reply}</p>
            <div className="mt-2 grid grid-cols-3 gap-1 text-xs">
              {[buttons.confirm, buttons.edit, buttons.cancel].map((label) => (
                <span key={label} className="rounded-full bg-muted px-1 py-1.5 text-center">
                  {label}
                </span>
              ))}
            </div>
          </div>
          <p className={`${owner} chat-pop`} style={step(2)}>
            {copy.ownerConfirm}
          </p>
          <p className={`${bot} chat-pop`} style={step(3)}>
            {copy.done}
          </p>
        </div>
      </div>
    </figure>
  );
}
