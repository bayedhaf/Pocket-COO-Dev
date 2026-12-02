import { randomBytes } from "node:crypto";
import { replyKeepsFacts } from "@/server/ai/reply-guard";
import type { Extraction } from "@/server/ai/schemas";
import { createLoginLink } from "@/server/auth/login-token";
import { dateFromKey, isRecentPastDate, weekRange } from "@/server/dates";
import { checkStock, stockDeltas } from "@/server/ledger/ledger";
import {
  attachDraftCard,
  cancelDraftGroup,
  createEntryDraft,
  findCustomerByName,
  knownCustomerNames,
  loadCatalog,
  loadDraftView,
  openDebtsFor,
} from "@/server/ledger/service";
import { formatMoney } from "@/server/money";
import {
  openDebtSummary,
  renderDebts,
  renderStock,
  renderWeekly,
  weeklyData,
  weeklyFacts,
} from "@/server/reports";
import { appendTranscript } from "@/server/system/updates";
import { MAX_DOWNLOAD_BYTES, type TelegramMessage } from "@/server/telegram/types";
import { extractContext, reply, runAi, saveState, type BotContext } from "./context";
import { deleteKeyboard, draftKeyboard, stockKeyboard, urlKeyboard } from "./keyboards";
import {
  matchProduct,
  planOwnerEntry,
  planStock,
  type CatalogProduct,
  type EntryPlan,
  type PlanProblem,
} from "./plan";
import { renderDraftCard, renderStockCard } from "./render";

/** Below this the bot asks instead of guessing. */
export const CONFIDENCE_THRESHOLD = 0.6;
const RECORD_INTENTS = new Set(["RECORD_SALE", "RECORD_EXPENSE", "RECORD_PAYMENT", "UPDATE_STOCK"]);

type Source = "TEXT" | "VOICE" | "PHOTO";

export function parseCommand(text: string): { command: string; arg: string } | null {
  const match = /^\/([a-z]+)(?:@\w+)?(?:\s+(.*))?$/i.exec(text.trim());
  return match ? { command: match[1].toLowerCase(), arg: (match[2] ?? "").trim() } : null;
}

export async function handleOwnerMessage(
  ctx: BotContext,
  message: TelegramMessage,
  updateId: number,
) {
  if (message.text !== undefined) {
    const command = parseCommand(message.text);
    if (command) return handleOwnerCommand(ctx, command.command);
    return handleOwnerText(ctx, message.text, "TEXT");
  }
  if (message.voice) {
    if ((message.voice.file_size ?? 0) > MAX_DOWNLOAD_BYTES) return reply(ctx, ctx.t.fileTooLarge);
    const file = await ctx.deps.tg.downloadFile(message.voice.file_id);
    const known = await knownNames(ctx);
    const result = await runAi(ctx, () =>
      ctx.ai.transcribeVoice(
        file.data,
        message.voice?.mime_type ?? "audio/ogg",
        extractContext(ctx, known),
      ),
    );
    if (!result) return;
    await appendTranscript(updateId, result.transcript);
    await reply(ctx, ctx.t.voiceHeard(result.transcript));
    return handleExtraction(ctx, result.extraction, result.transcript, "VOICE");
  }
  if (message.photo && message.photo.length > 0) {
    return handleReceiptPhoto(ctx, message);
  }
  return reply(ctx, ctx.t.unsupportedMessage);
}

async function knownNames(ctx: BotContext) {
  const [customers, catalog] = await Promise.all([knownCustomerNames(ctx.db), loadCatalog(ctx.db)]);
  return { customers, products: catalog.map((p) => p.name) };
}

async function handleOwnerCommand(ctx: BotContext, command: string) {
  switch (command) {
    case "start":
    case "help":
      return reply(ctx, ctx.t.help);
    case "cancel":
      await saveState(ctx, {});
      return reply(ctx, ctx.t.stateCleared);
    case "login": {
      const url = await createLoginLink(ctx.db, ctx.deps.appUrl, ctx.deps.now());
      // Telegram only accepts public http(s) URLs in buttons; a local http://localhost
      // link (development) goes in the message text instead.
      return url.startsWith("https://")
        ? reply(ctx, ctx.t.loginLink, urlKeyboard(ctx.t.buttons.openDashboard, url))
        : reply(
            ctx,
            `${ctx.t.loginLink}

${url}`,
          );
    }
    case "customerlink": {
      if (!ctx.deps.botUsername) return reply(ctx, ctx.t.help);
      const url = `https://t.me/${ctx.deps.botUsername}?start=shop_${ctx.shop.publicCode}`;
      return reply(ctx, ctx.t.customerLink(url));
    }
    case "deletemydata": {
      const nonce = randomBytes(6).toString("hex");
      await saveState(ctx, { ...ctx.state, pendingDelete: { nonce } });
      return reply(ctx, ctx.t.deleteWarning, deleteKeyboard(ctx.t, nonce));
    }
    default:
      return reply(ctx, ctx.t.help);
  }
}

/** Text from the owner (or a transcript). Handles clarification answers and edits. */
export async function handleOwnerText(ctx: BotContext, text: string, source: "TEXT" | "VOICE") {
  let input = text.trim().slice(0, 2000);
  if (ctx.state.clarify) {
    // The previous message was missing something; read both together.
    input = `${ctx.state.clarify.text}\n${input}`.slice(-2000);
    await saveState(ctx, { ...ctx.state, clarify: undefined });
  }
  const known = await knownNames(ctx);
  const extraction = await runAi(ctx, () => ctx.ai.extractEntry(input, extractContext(ctx, known)));
  if (!extraction) return;
  return handleExtraction(ctx, extraction, input, source);
}

async function askClarification(
  ctx: BotContext,
  question: string,
  originalText: string,
  source: Source,
) {
  if (source !== "PHOTO") {
    await saveState(ctx, { ...ctx.state, clarify: { text: originalText, source } });
  }
  return reply(ctx, question);
}

function problemQuestion(ctx: BotContext, problem: PlanProblem): string {
  const m = ctx.t.missing;
  switch (problem.kind) {
    case "amount":
      return m.amount;
    case "customer":
      return m.customer;
    case "items":
      return m.items;
    case "price":
      return m.price(problem.item);
    case "dueDate":
      return m.dueDate;
    case "badDueDate":
      return m.badDueDate;
    case "paidTooMuch":
      return m.paidTooMuch;
    case "unknownProduct":
      return ctx.t.unknownProduct(problem.name);
  }
}

export async function handleExtraction(
  ctx: BotContext,
  extraction: Extraction,
  originalText: string,
  source: Source,
): Promise<unknown> {
  const isRecord = RECORD_INTENTS.has(extraction.intent);
  if (isRecord && extraction.confidence < CONFIDENCE_THRESHOLD) {
    return askClarification(
      ctx,
      extraction.clarifyingQuestion ?? ctx.t.notUnderstood,
      originalText,
      source,
    );
  }

  switch (extraction.intent) {
    case "RECORD_SALE":
    case "RECORD_EXPENSE":
    case "RECORD_PAYMENT": {
      const catalog = await loadCatalog(ctx.db);
      const result = planOwnerEntry(extraction, catalog, {
        currency: ctx.currency,
        today: ctx.today,
      });
      if (!result.ok) {
        const question =
          result.problem.kind === "unknownProduct"
            ? problemQuestion(ctx, result.problem)
            : (extraction.clarifyingQuestion ?? problemQuestion(ctx, result.problem));
        return askClarification(ctx, question, originalText, source);
      }
      return draftEntry(ctx, result.plan, catalog, source === "PHOTO" ? "PHOTO" : source);
    }
    case "UPDATE_STOCK": {
      const catalog = await loadCatalog(ctx.db);
      const result = planStock(extraction, catalog);
      if (!result.ok) return askClarification(ctx, ctx.t.missing.items, originalText, source);
      const nonce = randomBytes(6).toString("hex");
      await saveState(ctx, { ...ctx.state, pendingStock: { nonce, ops: result.plan } });
      return reply(ctx, renderStockCard(result.plan, ctx.t), stockKeyboard(ctx.t, nonce));
    }
    case "QUERY_DEBTS":
      return reply(ctx, renderDebts(await openDebtSummary(ctx.db, ctx.today), ctx.t, ctx.currency));
    case "QUERY_WEEK":
      return answerWeek(ctx);
    case "QUERY_STOCK":
      return answerStock(ctx, extraction);
    case "ASK_PRICE":
      return answerPrices(ctx, extraction);
    case "HELP":
      return reply(ctx, ctx.t.help);
    case "PLACE_ORDER":
    case "UNKNOWN":
      return reply(ctx, ctx.t.notUnderstood);
  }
}

/** Validates against current debts/stock, saves the draft and shows the card. */
async function draftEntry(
  ctx: BotContext,
  plan: EntryPlan,
  catalog: CatalogProduct[],
  source: Source,
) {
  const money = (m: number) => formatMoney(m, ctx.currency);
  if (plan.type === "PAYMENT" && plan.customerName) {
    const customer = await findCustomerByName(ctx.db, plan.customerName);
    const debts = customer ? await openDebtsFor(ctx.db, customer.id) : [];
    const owed = debts.reduce((sum, d) => sum + d.balanceMinor, 0);
    if (owed === 0) return reply(ctx, ctx.t.paymentNoDebt(customer?.name ?? plan.customerName));
    if (plan.amountMinor > owed)
      return reply(ctx, ctx.t.paymentTooLarge(customer?.name ?? plan.customerName, money(owed)));
  }
  if (plan.type === "SALE") {
    const stock = checkStock(
      new Map(catalog.map((p) => [p.id, p.stockQty])),
      stockDeltas({ type: "SALE", amountMinor: plan.amountMinor, lines: plan.lines }),
    );
    if (!stock.ok) {
      const product = catalog.find((p) => p.id === stock.productId);
      return reply(ctx, ctx.t.stockWouldGoNegative(product?.name ?? "", String(stock.available)));
    }
  }

  const { mainId, ids } = await createEntryDraft(ctx.db, plan, {
    source,
    occurredAt: ctx.deps.now(),
  });
  const view = await loadDraftView(ctx.db, mainId, ids);
  if (!view) return;
  const messageId = await reply(
    ctx,
    renderDraftCard(view, ctx.t, ctx.currency),
    draftKeyboard(ctx.t, mainId),
  );
  if (messageId !== null) await attachDraftCard(ctx.db, ids, ctx.chatId, messageId);

  if (ctx.state.editing) {
    // This entry replaces the one the user chose to edit.
    const old = ctx.state.editing;
    await cancelDraftGroup(ctx.db, old.draftId, ctx.deps.now());
    await ctx.deps.tg.editMessage(BigInt(old.chatId), old.messageId, ctx.t.draftReplaced);
    await saveState(ctx, { ...ctx.state, editing: undefined });
  }
}

async function handleReceiptPhoto(ctx: BotContext, message: TelegramMessage) {
  const sizes = (message.photo ?? []).filter((p) => (p.file_size ?? 0) <= MAX_DOWNLOAD_BYTES);
  const best = sizes.sort((a, b) => b.width * b.height - a.width * a.height)[0];
  if (!best) return reply(ctx, ctx.t.fileTooLarge);
  const file = await ctx.deps.tg.downloadFile(best.file_id);
  const mimeType = file.filePath.endsWith(".png")
    ? "image/png"
    : file.filePath.endsWith(".webp")
      ? "image/webp"
      : "image/jpeg";
  const known = await knownNames(ctx);
  const receipt = await runAi(ctx, () =>
    ctx.ai.readReceipt(file.data, mimeType, extractContext(ctx, known)),
  );
  if (!receipt) return;
  if (!receipt.isReceipt || receipt.confidence < CONFIDENCE_THRESHOLD)
    return reply(ctx, ctx.t.notReceipt);

  const extraction: Extraction = {
    intent: "RECORD_EXPENSE",
    customerName: null,
    items: receipt.items,
    amount: receipt.total,
    amountPaidNow: null,
    onCredit: false,
    dueDate: null,
    description: receipt.merchant ? ctx.t.receiptFrom(receipt.merchant) : null,
    stockMode: null,
    confidence: receipt.confidence,
    missingFields: [],
    clarifyingQuestion: null,
  };
  const catalog = await loadCatalog(ctx.db);
  const result = planOwnerEntry(extraction, catalog, { currency: ctx.currency, today: ctx.today });
  if (!result.ok) return reply(ctx, ctx.t.notReceipt);
  // A receipt dated in the past year is recorded on that date; otherwise today.
  const receiptDate =
    receipt.date && isRecentPastDate(receipt.date, ctx.today) ? dateFromKey(receipt.date) : null;
  const { mainId, ids } = await createEntryDraft(ctx.db, result.plan, {
    source: "PHOTO",
    occurredAt: receiptDate ?? ctx.deps.now(),
  });
  const view = await loadDraftView(ctx.db, mainId, ids);
  if (!view) return;
  const messageId = await reply(
    ctx,
    renderDraftCard(view, ctx.t, ctx.currency),
    draftKeyboard(ctx.t, mainId),
  );
  if (messageId !== null) await attachDraftCard(ctx.db, ids, ctx.chatId, messageId);
}

async function answerWeek(ctx: BotContext) {
  const { start } = weekRange(ctx.today);
  const data = await weeklyData(ctx.db, { start, end: ctx.today }, ctx.today);
  const fallback = renderWeekly(data, ctx.t, ctx.currency);
  const facts = weeklyFacts(data, ctx.currency);
  let text = fallback;
  try {
    const written = await ctx.ai.writeReply({
      language: ctx.shop.language,
      topic: "weekly_summary",
      facts,
      fallback,
    });
    // The AI may only rephrase; if it dropped or changed any number, use the template.
    if (replyKeepsFacts(written, facts)) text = written;
  } catch {
    text = fallback;
  }
  return reply(ctx, text);
}

async function answerStock(ctx: BotContext, extraction: Extraction) {
  const catalog = await ctx.db.product.findMany({ orderBy: { name: "asc" } });
  const wanted = extraction.items
    .map((item) => matchProduct(item.name, catalog))
    .filter((p): p is (typeof catalog)[number] => p !== null);
  return reply(ctx, renderStock(wanted.length > 0 ? wanted : catalog, ctx.t));
}

export async function answerPrices(ctx: BotContext, extraction: Extraction) {
  const catalog = await ctx.db.product.findMany({
    where: { priceMinor: { not: null } },
    orderBy: { name: "asc" },
  });
  const wanted = extraction.items
    .map((item) => matchProduct(item.name, catalog))
    .filter((p): p is (typeof catalog)[number] => p !== null);
  const list = wanted.length > 0 ? wanted : extraction.items.length > 0 ? [] : catalog;
  if (list.length === 0) return reply(ctx, ctx.t.priceUnknown);
  return reply(
    ctx,
    list
      .map((p) => ctx.t.priceLine(p.name, formatMoney(p.priceMinor ?? 0, ctx.currency)))
      .join("\n"),
  );
}
