/**
 * Runs the AI evals against the real Gemini API and prints accuracy per intent.
 *
 *   pnpm evals                      # all cases
 *   pnpm evals --filter sale        # cases whose id contains "sale"
 *   pnpm evals --concurrency 2 --delay 2000   # paid tiers can go faster
 *
 * Defaults (1 at a time, 4.5 s apart) stay under free-tier requests-per-minute limits.
 *
 * Needs GEMINI_API_KEY and GEMINI_MODEL (reads .env). Each case costs one API call.
 * Voice cases use transcripts (the extraction step); receipt cases render the receipt
 * text to a PNG and send it through readReceipt, like a photo from Telegram.
 */
import "dotenv/config";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";
import { GeminiProvider } from "../src/server/ai/gemini";
import type { ExtractContext } from "../src/server/ai/schemas";
import {
  evalFileSchema,
  failedCase,
  formatSummary,
  scoreExtraction,
  scoreReceipt,
  summarize,
  type CaseScore,
  type EvalCase,
  type ReceiptCase,
} from "../evals/score";

function arg(name: string): string | undefined {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

function escapeXml(text: string): string {
  return text.replace(/[<>&"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

/** Renders receipt lines as a white paper-like PNG. */
async function receiptImage(c: ReceiptCase): Promise<Buffer> {
  const lineHeight = 30;
  const height = 60 + c.lines.length * lineHeight;
  const text = c.lines
    .map(
      (line, i) =>
        `<text x="24" y="${50 + i * lineHeight}" xml:space="preserve">${escapeXml(line)}</text>`,
    )
    .join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="560" height="${height}">
    <rect width="100%" height="100%" fill="#fdfdf8"/>
    <g font-family="Courier New, monospace" font-size="20" fill="#222">${text}</g></svg>`;
  return sharp(Buffer.from(svg)).png().toBuffer();
}

async function main() {
  const apiKey = process.env.GEMINI_API_KEY;
  const model = process.env.GEMINI_MODEL;
  if (!apiKey || apiKey === "REPLACE_ME" || !model) {
    console.error("Set GEMINI_API_KEY and GEMINI_MODEL in .env to run evals.");
    process.exit(1);
  }
  const file = evalFileSchema.parse(JSON.parse(readFileSync("evals/cases.json", "utf8")));
  const filter = arg("filter");
  const concurrency = Number(arg("concurrency") ?? 1);
  const delayMs = Number(arg("delay") ?? 4500);
  const pause = () => new Promise((resolve) => setTimeout(resolve, delayMs));
  const cases = file.cases.filter((c) => !filter || c.id.includes(filter));

  const ai = new GeminiProvider({
    apiKey,
    model,
    fastModel: process.env.GEMINI_MODEL_FAST || undefined,
    timeoutMs: Number(process.env.AI_TIMEOUT_MS ?? 30_000),
  });
  const context = (role: "OWNER" | "CUSTOMER"): ExtractContext => ({
    today: file.today,
    weekday: file.weekday,
    currency: file.currency,
    language: "en",
    role,
    knownCustomers: file.knownCustomers,
    knownProducts: file.knownProducts,
  });

  async function runCase(c: EvalCase): Promise<{ score: CaseScore; output: unknown }> {
    try {
      if (c.kind === "receipt") {
        const output = await ai.readReceipt(await receiptImage(c), "image/png", context("OWNER"));
        return { score: scoreReceipt(c, output), output };
      }
      const output = await ai.extractEntry(c.input, context(c.role));
      return { score: scoreExtraction(c, output), output };
    } catch (error) {
      return {
        score: failedCase(c, error instanceof Error ? error.message : String(error)),
        output: null,
      };
    }
  }

  const results: Array<{ score: CaseScore; output: unknown }> = new Array(cases.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.max(1, concurrency) }, async () => {
      while (next < cases.length) {
        const index = next++;
        if (index > 0) await pause();
        results[index] = await runCase(cases[index]);
        const { score } = results[index];
        console.log(
          `${score.fieldsOk ? "PASS" : "FAIL"} ${score.id}${score.fieldsOk ? "" : `  (${score.failures.join("; ")})`}`,
        );
      }
    }),
  );

  const scores = results.map((r) => r.score);
  console.log(`\nModel: ${model}  Cases: ${scores.length}\n`);
  console.log(formatSummary(summarize(scores)));

  mkdirSync("evals/results", { recursive: true });
  const out = join("evals/results", `${new Date().toISOString().replace(/[:.]/g, "-")}.json`);
  writeFileSync(out, JSON.stringify({ model, results }, null, 2));
  console.log(`\nFull results: ${out}`);
}

void main();
