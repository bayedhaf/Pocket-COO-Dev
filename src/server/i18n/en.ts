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
  somethingWentWrong: "Sorry, something went wrong on my side. Please try again.",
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

  // Public website. [BRACKETED] text is a placeholder for facts we don't have yet.
  site: {
    meta: {
      title: "Pocket COO: run your business from a chat message",
      description:
        "An AI business manager inside Telegram. Record sales, expenses and debts by text, voice note or receipt photo, confirm each entry, and get reminders and weekly reports.",
    },
    nav: {
      howItWorks: "How it works",
      pricing: "Pricing",
      faq: "FAQ",
      login: "Log in",
      skip: "Skip to content",
    },
    hero: {
      eyebrow: "Your AI business manager in Telegram",
      headline: "Run your business from a chat message",
      /** Part of the headline shown in gradient text. */
      highlight: "chat message",
      body: "Tell Pocket COO about sales, expenses and payments by text, voice note or receipt photo. It keeps your books, reminds customers who owe you and sends you a weekly report.",
      primary: "Open in Telegram",
      secondary: "See how it works",
    },
    mockup: {
      label: "Example conversation with Pocket COO",
      botName: "Pocket COO",
      user: "Sold 3 bags of cement to Abebe, he pays Friday",
      reply: "Recorded: 3 bags of cement, Abebe owes 4,500, due Friday. Correct?",
      ownerConfirm: "Confirm",
      done: "Done. I will remind Abebe on Friday.",
    },
    everywhere: {
      title: "Built for owners everywhere",
      items: [
        {
          title: "Your language",
          body: "Replies come in the language you choose. English today, with [MORE LANGUAGES] on the way.",
        },
        {
          title: "Your currency",
          body: "Amounts are kept exactly, never rounded, in your currency. Supported now: ETB, USD and KES.",
        },
        {
          title: "Your country's rules",
          body: "[COUNTRY RULES: what Pocket COO supports for local tax, receipt or record-keeping rules]",
        },
        {
          title: "However you get paid",
          body: "Record a payment in one message, whatever way your customer paid. [PAYMENT METHODS]",
        },
      ],
    },
    how: {
      title: "How it works",
      steps: [
        {
          title: "Message it",
          body: "Send a text, voice note or receipt photo, the way you'd tell a colleague.",
        },
        {
          title: "Confirm it",
          body: "Pocket COO shows a draft with the total it worked out. Nothing is saved until you tap Confirm.",
        },
        {
          title: "It does the rest",
          body: "Stock and debts update, customers get polite reminders, and a report arrives every Monday.",
        },
      ],
    },
    features: {
      title: "Everything a small shop needs to keep track",
      items: [
        {
          title: "Sales, expenses and payments",
          body: "Cash or credit, part payments, receipts from suppliers.",
        },
        {
          title: "Debts and reminders",
          body: "See who owes you and send friendly reminders when payments are due.",
        },
        {
          title: "Stock tracking",
          body: "Stock goes down with each sale and up with each delivery. Low-stock alerts included.",
        },
        {
          title: "Voice notes and receipts",
          body: "Speak your entry or snap a receipt; you check the draft before it counts.",
        },
        {
          title: "Weekly report",
          body: "Sales, expenses, profit, best sellers and who owes you, every Monday.",
        },
        {
          title: "Dashboard and CSV export",
          body: "A web dashboard for the details, with filters and spreadsheet export.",
        },
        {
          title: "Customer orders",
          body: "Customers can ask prices and send orders through your shop link; you approve them.",
        },
      ],
    },
    trust:
      "Every entry is confirmed by you. The AI only reads your messages; plain code does all the maths.",
    pricing: {
      title: "Pricing",
      planName: "[PLAN NAME]",
      price: "[PRICING TEXT]",
      note: "There is no online checkout yet. Payments are arranged manually inside the bot and dashboard.",
      includes: "Includes",
      list: [
        "Bot in Telegram",
        "Voice notes and receipt photos",
        "Debt reminders",
        "Weekly report",
        "Web dashboard",
      ],
      waitlist: "Join the waitlist",
    },
    faq: {
      title: "Frequently asked questions",
      items: [
        {
          q: "Do I need to install an app?",
          a: "No. Pocket COO works inside Telegram, and the dashboard opens in any browser.",
        },
        {
          q: "What if the AI gets something wrong?",
          a: "Every entry is shown as a draft first. Tap Edit or Cancel; only Confirm saves it.",
        },
        {
          q: "Does the AI do my calculations?",
          a: "No. The AI only reads what you said. Totals, balances and stock are calculated by regular code.",
        },
        {
          q: "Can my customers use it?",
          a: "Yes. Share your shop link and customers can ask prices and send orders, which you approve.",
        },
        {
          q: "Can I delete my data?",
          a: "Yes. Send /deletemydata to the bot or use Settings in the dashboard to delete your shop and everything in it.",
        },
        { q: "How much does it cost?", a: "[PRICING TEXT]" },
      ],
    },
    waitlist: {
      title: "Join the waitlist",
      body: "Leave your email or phone number and we'll let you know when Pocket COO is ready for you.",
      contact: "Email or phone number",
      country: "Country",
      language: "Preferred language",
      submit: "Join the waitlist",
      pending: "Joining…",
      success: "Thanks! You're on the list. We'll be in touch.",
      alreadyJoined: "You're already on the list. Thanks!",
      rateLimited: "Too many sign-ups from your network. Please try again later.",
      error: "Something went wrong. Please try again.",
      fixErrors: "Please check the highlighted fields.",
      errors: {
        contact_required: "Enter your email or phone number.",
        contact_invalid: "Enter a valid email address or phone number.",
        country_required: "Enter your country.",
        language_required: "Enter your preferred language.",
        spam: "Something went wrong. Please try again.",
      },
      privacyNote: "We only use this to contact you about Pocket COO.",
    },
    footer: {
      privacy: "Privacy policy",
      terms: "Terms",
      contact: "Contact: [CONTACT EMAIL]",
      rights: "Pocket COO",
      ceo: "CEO: Eng. Bayisa Balcha",
    },
    legal: {
      updated: "Last updated: [DATE]",
      privacyTitle: "Privacy policy",
      privacyBody: "[PRIVACY TEXT]",
      termsTitle: "Terms of service",
      termsBody: "[TERMS TEXT]",
    },
    notFound: {
      title: "Page not found",
      body: "The page you're looking for doesn't exist or has moved.",
      home: "Back to the home page",
    },
  },
};

export type Messages = typeof en;
