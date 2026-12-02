import type { ExtractContext } from "../schemas";
import { extractInstruction } from "./extract";

/** System instruction for a voice note: transcribe, then extract, in one call. */
export function voiceInstruction(context: ExtractContext): string {
  return `
The input is a voice note from the sender. First write an accurate transcript of what was said
in "transcript" (in the language spoken, no commentary). Then fill "extraction" exactly as described
below, treating the transcript as the <user_message>.

${extractInstruction(context)}
`.trim();
}

export const VOICE_REQUEST = "Transcribe this voice note and extract the entry.";
