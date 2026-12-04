import { z } from "zod";

// How a bishopric member left the calling sandbox, remembered on their account (the user's standing
// rule: every page reopens as it was left). The VIEW only — never a scenario, which lives in the
// workspace document (users.settings has a 4 KB ceiling).
//
// `eligibleOnly` is the prototype's inverse "show everyone" switch (D4): on by default, so a
// gendered or adult-only calling offers only the people its rules allow.

export const callingSandboxViewSchema = z.object({
  eligibleOnly: z.boolean().default(true),
});
export type CallingSandboxView = z.infer<typeof callingSandboxViewSchema>;

export const DEFAULT_CALLING_SANDBOX_VIEW: CallingSandboxView = { eligibleOnly: true };

// Falls back rather than throwing: a preference nobody can parse must not take the page down.
export function parseCallingSandboxView(value: unknown): CallingSandboxView {
  const parsed = callingSandboxViewSchema.safeParse(value);
  return parsed.success ? parsed.data : DEFAULT_CALLING_SANDBOX_VIEW;
}
