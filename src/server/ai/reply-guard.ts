/**
 * The AI may rephrase computed numbers but never change them. A written reply is only
 * used when every numeric fact (amounts, counts) appears in it verbatim.
 */
export function replyKeepsFacts(reply: string, facts: Record<string, string>): boolean {
  if (!reply.trim() || reply.length > 1500) return false;
  return Object.values(facts)
    .filter((value) => /\d/.test(value))
    .every((value) => {
      // Lists like "Cement (4), Rebar (2)": each numeric part must survive.
      const parts = value.split(", ").filter((p) => /\d/.test(p));
      return parts.every((part) => reply.includes(part.replace(/^.*\((\d+)\)$/, "$1")));
    });
}
