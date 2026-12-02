import type { Messages } from "@/server/i18n";

/** Static picture of a conversation, built in HTML/CSS (no image). */
export function ChatMockup({
  copy,
  buttons,
}: {
  copy: Messages["site"]["mockup"];
  buttons: Messages["buttons"];
}) {
  return (
    <figure
      aria-label={copy.label}
      className="mx-auto w-full max-w-sm rounded-3xl border bg-[#e6ebee] p-3 shadow-xl dark:bg-zinc-900"
    >
      <div className="mb-3 flex items-center gap-2 rounded-2xl bg-background/80 px-3 py-2">
        <span
          aria-hidden="true"
          className="flex size-8 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground"
        >
          PC
        </span>
        <span className="text-sm font-medium">{copy.botName}</span>
      </div>
      <div className="space-y-2 text-sm">
        <p className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-sm bg-[#d9fdd3] px-3 py-2 text-zinc-900">
          {copy.user}
        </p>
        <div className="max-w-[90%] rounded-2xl rounded-bl-sm bg-background px-3 py-2">
          <p>{copy.reply}</p>
          <div className="mt-2 grid grid-cols-3 gap-1 text-xs" aria-hidden="true">
            {[buttons.confirm, buttons.edit, buttons.cancel].map((label) => (
              <span key={label} className="rounded-md bg-muted px-1 py-1.5 text-center">
                {label}
              </span>
            ))}
          </div>
        </div>
        <p className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-sm bg-[#d9fdd3] px-3 py-2 text-zinc-900">
          {copy.ownerConfirm}
        </p>
        <p className="max-w-[90%] rounded-2xl rounded-bl-sm bg-background px-3 py-2">{copy.done}</p>
      </div>
    </figure>
  );
}
