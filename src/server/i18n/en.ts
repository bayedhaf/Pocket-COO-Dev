/**
 * English copy. Replies are short and friendly. Amounts and dates arrive already
 * formatted by code, so translations never do maths.
 */
const help = [
  "Here's what I can do:",
  "• Sales: “Sold 3 bags of cement to Abebe, he pays Friday”",
  "• Expenses: “Paid 800 for transport”",
  "• Payments: “Abebe paid 2,000”",
  "• Stock: “Received 20 bags of cement” or “Cement stock is 40”",
  "• Questions: “Who owes me?”, “How was this week?”, “How much cement is left?”",
  "• Voice notes and receipt photos work too 🎙️📷",
  "",
  "Every entry is a draft until you tap Confirm.",
  "Commands: /help, /login (dashboard), /cancel, /customerlink, /deletemydata",
].join("\n");

export const en = {
  help,
  welcome: "👋 Hi! I'm Pocket COO, your business assistant.\n\nWhat's your business name?",
  askBusinessNameAgain: "Please send your business name as text.",
  askCurrency: (shop: string) => `Nice to meet you, ${shop}! Which currency do you use?`,
  askLanguage: "Which language should I reply in?",
  onboardingDone: (shop: string) => `All set for ${shop}! ✅\n\n${help}`,

  labels: {
    sale: "Sale",
    expense: "Expense",
    payment: "Payment received",
    order: "Order",
    customer: "Customer",
    total: "Total",
    paidNow: "Paid now",
    owes: "owes",
    due: "due",
    stockSet: "Set stock",
    stockAdd: "Add to stock",
    note: "Note",
    from: "From",
  },
  buttons: {
    confirm: "✅ Confirm",
    edit: "✏️ Edit",
    cancel: "❌ Cancel",
    approve: "✅ Approve",
    reject: "❌ Reject",
    sendOrder: "📨 Send order",
    deleteEverything: "🗑️ Yes, delete everything",
    keep: "Keep my data",
    openDashboard: "Open dashboard",
  },

  draftHeader: "📝 Please check this entry:",
  draftFooter: "Tap Confirm to save it.",
  recorded: (summary: string) => `✅ Recorded: ${summary}`,
  cancelled: "❌ Cancelled. Nothing was saved.",
  editPrompt: "✏️ Send the corrected entry (text or voice) and I'll replace this draft.",
  draftReplaced: "✏️ Replaced by a new draft below.",
  alreadyHandled: "This entry was already handled.",
  nothingToCancel: "Nothing to cancel.",
  stateCleared: "OK, starting fresh.",

  notUnderstood:
    "Sorry, I didn't get that. Try something like “Sold 3 bags of cement to Abebe, he pays Friday”, or send /help.",
  missing: {
    amount: "How much was it in total?",
    customer: "Who is the customer?",
    items: "What was sold, and how many?",
    price: (item: string) => `What's the price of ${item}?`,
    dueDate: "When will they pay? (e.g. “Friday” or “15 December”)",
    badDueDate: "When will they pay? Please give a date within the next year.",
    paidTooMuch: "The amount paid now is more than the total. What was paid?",
  },
  aiUnavailable: "I'm having trouble thinking right now 😅 Please try again in a minute.",
  aiCapReached:
    "You've reached today's AI limit for your shop. Buttons and /commands still work; try again tomorrow.",
  rateLimited: "You're sending messages very fast. Please wait a minute.",
  fileTooLarge: "That file is too large for me (max 20 MB).",
  voiceHeard: (transcript: string) => `🎙️ I heard: “${transcript}”`,
  notReceipt: "That doesn't look like a receipt. Please send a clear photo of the receipt.",
  receiptFrom: (merchant: string) => `Receipt from ${merchant}`,
  unsupportedMessage: "I can read text, voice notes and photos.",

  paymentNoDebt: (customer: string) => `${customer} has no open debt, so there's nothing to pay.`,
  paymentTooLarge: (customer: string, balance: string) =>
    `${customer} only owes ${balance}. Please check the amount.`,
  unknownProduct: (name: string) =>
    `I don't know “${name}” yet. Add it first, e.g. “Received 10 ${name}”.`,
  stockWouldGoNegative: (product: string, left: string) =>
    `Only ${left} ${product} in stock. Update stock first, or check the quantity.`,

  debtsNone: "Nobody owes you money right now 🎉",
  debtsHeader: "💰 Who owes you:",
  debtLine: (customer: string, balance: string, due: string | null, overdue: boolean) =>
    `• ${customer}: ${balance}${due ? ` (${overdue ? "overdue since" : "due"} ${due})` : ""}`,
  debtsTotal: (total: string) => `Total owed: ${total}`,

  weekHeader: (from: string, to: string) => `📊 ${from} – ${to}`,
  weekLines: (sales: string, expenses: string, profit: string, count: number) =>
    [`Sales: ${sales} (${count} sales)`, `Expenses: ${expenses}`, `Profit: ${profit}`].join("\n"),
  bestSellers: "Best sellers:",
  bestSellerLine: (product: string, qty: number) => `• ${product}: ${qty}`,
  lowStockHeader: "⚠️ Low stock:",
  lowStockLine: (product: string, qty: number, reorder: number) =>
    `• ${product}: ${qty} left (reorder at ${reorder})`,
  stockLine: (product: string, qty: number, unit: string | null) =>
    `• ${product}: ${qty}${unit ? ` ${unit}` : ""}`,
  stockHeader: "📦 Stock:",
  stockEmpty: "No products yet. Tell me when stock arrives, e.g. “Received 20 bags of cement”.",
  priceLine: (product: string, price: string) => `• ${product}: ${price}`,
  priceUnknown: "Sorry, that item isn't in the price list.",
  weeklyReportTitle: (shop: string) => `🗓️ Weekly report for ${shop}`,

  // Customer mode
  customerWelcome: (shop: string) =>
    `👋 Welcome to ${shop}! Ask me for prices or send an order, e.g. “2 bags of cement”.`,
  customerHelp:
    "You can ask for prices (“How much is cement?”) or order (“I want 2 bags of cement”).",
  customerNotAllowed: "Sorry, I can only help with prices and orders here.",
  orderSent: "📨 Order sent! The shop will confirm soon.",
  orderApprovedToCustomer: (shop: string) => `✅ ${shop} accepted your order.`,
  orderRejectedToCustomer: (shop: string) => `Sorry, ${shop} couldn't accept your order this time.`,
  ownerNewOrder: (customer: string) => `🛒 New order from ${customer}:`,
  orderApproved: "✅ Order approved and recorded as a sale.",
  orderRejected: "Order rejected. The customer was told.",
  customerLink: (url: string) =>
    `Share this link with customers so they can ask prices and order:\n${url}`,
  invalidShopLink: "That shop link isn't valid.",

  // Dashboard login
  loginLink: "Here's your dashboard login link. It works once and expires in 15 minutes.",

  // Delete my data
  deleteWarning:
    "⚠️ This permanently deletes your shop and ALL its data: sales, debts, customers, stock and messages. This cannot be undone.",
  deleteDone: "Your shop and all its data have been deleted. Send /start to begin again.",
  deleteKept: "OK, nothing was deleted.",

  // Reminders
  reminderToCustomer: (shop: string, balance: string, due: string) =>
    `Hello! A friendly reminder from ${shop}: your balance of ${balance} was due ${due}. Thank you! 🙏`,
  reminderToOwner: (customer: string, balance: string, due: string) =>
    `⏰ Reminder: ${customer} owes ${balance} (due ${due}). You can forward this message:`,
  reminderForwardText: (shop: string, balance: string, due: string) =>
    `Hello, a friendly reminder from ${shop}: your balance of ${balance} was due ${due}. Thank you!`,
};

export type Messages = typeof en;
