/** Raised when the AI call failed after retries (network, 5xx, timeout, bad output). */
export class AiUnavailableError extends Error {
  constructor(
    message: string,
    readonly cause?: unknown,
  ) {
    super(message);
    this.name = "AiUnavailableError";
  }
}

/** Raised when the shop has used up today's AI call budget. */
export class AiBudgetExceededError extends Error {
  constructor() {
    super("Daily AI call cap reached");
    this.name = "AiBudgetExceededError";
  }
}
