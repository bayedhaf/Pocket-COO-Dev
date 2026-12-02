import { checkStock, stockDeltas } from "@/server/ledger/ledger";
import { createEntryDraft, loadCatalog, loadDraftView } from "@/server/ledger/service";
import type { TelegramMessage } from "@/server/telegram/types";
import { extractContext, reply, runAi, type BotContext } from "./context";
import { customerOrderKeyboard } from "./keyboards";
import { answerPrices, parseCommand } from "./owner";
import { planCustomerOrder } from "./plan";
import { renderDraftCard } from "./render";

/**
 * Customer mode: a customer may only ask prices and place orders. Orders are drafts
 * that the customer sends and the owner approves. Customers can never record sales,
 * expenses, payments or see other customers' data, whatever their message says.
 */
export async function handleCustomerMessage(ctx: BotContext, message: TelegramMessage) {
  let text: string | null = null;
  if (message.text !== undefined) {
    const command = parseCommand(message.text);
    if (command) {
      return reply(
        ctx,
        command.command === "start"
          ? ctx.t.customerWelcome(ctx.shop.name ?? "")
          : ctx.t.customerHelp,
      );
    }
    text = message.text.trim().slice(0, 1000);
  } else if (message.voice) {
    const file = await ctx.deps.tg.downloadFile(message.voice.file_id);
    const catalog = await loadCatalog(ctx.db);
    const result = await runAi(ctx, () =>
      ctx.ai.transcribeVoice(
        file.data,
        message.voice?.mime_type ?? "audio/ogg",
        extractContext(ctx, { customers: [], products: catalog.map((p) => p.name) }),
      ),
    );
    if (!result) return;
    return handleCustomerExtraction(ctx, result.extraction);
  } else {
    return reply(ctx, ctx.t.customerHelp);
  }

  const catalog = await loadCatalog(ctx.db);
  const extraction = await runAi(ctx, () =>
    ctx.ai.extractEntry(
      text,
      extractContext(ctx, { customers: [], products: catalog.map((p) => p.name) }),
    ),
  );
  if (!extraction) return;
  return handleCustomerExtraction(ctx, extraction);
}

async function handleCustomerExtraction(
  ctx: BotContext,
  extraction: Parameters<typeof answerPrices>[1],
) {
  switch (extraction.intent) {
    case "ASK_PRICE":
    case "QUERY_STOCK":
      return answerPrices(ctx, extraction);
    case "PLACE_ORDER":
    case "RECORD_SALE": {
      const catalog = await loadCatalog(ctx.db);
      const result = planCustomerOrder(extraction, catalog);
      if (!result.ok) {
        if (result.problem.kind === "unknownProduct") return reply(ctx, ctx.t.priceUnknown);
        return reply(ctx, ctx.t.customerHelp);
      }
      const stock = checkStock(
        new Map(catalog.map((p) => [p.id, p.stockQty])),
        stockDeltas({
          type: "SALE",
          amountMinor: result.plan.amountMinor,
          lines: result.plan.lines,
        }),
      );
      if (!stock.ok) return reply(ctx, ctx.t.priceUnknown);
      const { mainId } = await createEntryDraft(ctx.db, result.plan, {
        source: "CUSTOMER_ORDER",
        occurredAt: ctx.deps.now(),
        orderedByChatId: ctx.chatId,
      });
      const view = await loadDraftView(ctx.db, mainId);
      if (!view) return;
      return reply(
        ctx,
        renderDraftCard(view, ctx.t, ctx.currency),
        customerOrderKeyboard(ctx.t, mainId),
      );
    }
    case "HELP":
      return reply(ctx, ctx.t.customerHelp);
    default:
      return reply(ctx, ctx.t.customerNotAllowed);
  }
}
