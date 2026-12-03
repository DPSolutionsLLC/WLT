import { z } from "zod";
import { normalizePhone } from "@/lib/assignments/smsLink";
import { MAX_JOIN_LINK_PASTE_CHARACTERS } from "@/lib/zoom/joinLinkPaste";
import { REMOTE_LINK_POSITIONS, ZOOM_GENERAL_LINK_SHARE_METHODS } from "@/types/domain";

const NOT_A_LINK = "Paste the full link, starting with https://.";

export const remoteLinkPositionSchema = z.enum(REMOTE_LINK_POSITIONS, {
  error: "That is not one of the five remote-link positions.",
});

// The prefix check is not redundant: z.url() accepts "https:/x", which migration 094's CHECK
// (`url ~ '^https://'`) refuses with a 500 rather than a sentence.
export const setRemoteLinkSchema = z.object({
  url: z
    .string({ error: NOT_A_LINK })
    .trim()
    .min(1, NOT_A_LINK)
    .max(2000, "That link is too long. Links can be at most 2000 characters.")
    .pipe(z.url({ protocol: /^https$/, error: NOT_A_LINK }))
    .refine((value) => /^https:\/\/[^\s/?#]+/.test(value), NOT_A_LINK),
});

export type SetRemoteLinkInput = z.infer<typeof setRemoteLinkSchema>;

// ITER-053. The server always re-parses `text` itself (lib/zoom/joinLinkPaste.ts); `apply: false`
// is the preview and writes nothing.
export const joinLinkPasteSchema = z.object({
  text: z
    .string({ error: "Paste the links into the box." })
    .max(MAX_JOIN_LINK_PASTE_CHARACTERS, "That paste is too long. Add the links in smaller batches."),
  apply: z.boolean({ error: "Say whether to add the links or only preview them." }),
});

export const joinLinkIdSchema = z.uuid("That link is not one this page knows about.");

// THE INVITEE HAND-OUT AND EDIT (ITER-053, z2b). An empty optional field becomes NULL, never "" —
// an empty string passes every presence check and reads as a value somebody gave.

const PHONE_TOO_SHORT = "That phone number looks too short.";

function emptyToNull(value: unknown): unknown {
  if (typeof value !== "string") return value;
  const trimmed = value.trim();
  return trimmed.length === 0 ? null : trimmed;
}

export const inviteeDisplayName = z
  .string({ error: "Enter their name." })
  .trim()
  .min(1, "Enter their name.")
  .max(120, "That name is too long. Names can be at most 120 characters.");

export const inviteePhone = z.preprocess(
  emptyToNull,
  z
    .string()
    .max(40, "That phone number is too long.")
    .refine((value) => normalizePhone(value) !== null, PHONE_TOO_SHORT)
    .nullable(),
);

export const inviteeEmail = z.preprocess(
  (value) => {
    const cleaned = emptyToNull(value);
    return typeof cleaned === "string" ? cleaned.toLowerCase() : cleaned;
  },
  z
    .email("That email address doesn't look right.")
    .max(254, "That email address is too long.")
    .nullable(),
);

const inviteeNotes = z.preprocess(
  emptyToNull,
  z.string().max(1000, "Notes can be at most 1000 characters.").nullable(),
);

const inviteeMemberId = z.uuid("Pick the person again — that roster record isn't available.").nullable();

export const createInviteeSchema = z.object({
  memberId: inviteeMemberId,
  displayName: inviteeDisplayName,
  phone: inviteePhone,
  email: inviteeEmail,
  notes: inviteeNotes,
});

export type CreateInviteeInput = z.infer<typeof createInviteeSchema>;

export const updateInviteeSchema = z
  .object({
    memberId: inviteeMemberId.optional(),
    displayName: inviteeDisplayName.optional(),
    phone: inviteePhone.optional(),
    email: inviteeEmail.optional(),
    notes: inviteeNotes.optional(),
  })
  .refine((value) => Object.values(value).some((field) => field !== undefined), {
    error: "Change at least one thing before saving.",
  });

export type UpdateInviteeInput = z.infer<typeof updateInviteeSchema>;

export const inviteeIdSchema = z.uuid("That person is not one this page knows about.");

// THE WARD'S GENERAL LINK (ITER-071, migration 109). Zoom's registration page, stored exactly as
// pasted — never through normalizeZoomJoinUrl(), which rewrites pool join links (A6). The host is
// checked by parsing, because `includes("zoom.us")` would let `zoom.us.evil.com` through.

const NOT_A_ZOOM_REGISTRATION_LINK =
  "Paste the Zoom registration link — it starts with https:// and is on zoom.us.";

function isZoomHttpsUrl(value: string): boolean {
  if (!URL.canParse(value)) return false;
  const parsed = new URL(value);
  const host = parsed.hostname.toLowerCase();
  return parsed.protocol === "https:" && (host === "zoom.us" || host.endsWith(".zoom.us"));
}

export const generalLinkUrlSchema = z
  .string({ error: NOT_A_ZOOM_REGISTRATION_LINK })
  .trim()
  .min(1, NOT_A_ZOOM_REGISTRATION_LINK)
  .max(2000, "That link is too long. Links can be at most 2000 characters.")
  .refine((value) => /^https:\/\/[^\s]+$/.test(value) && isZoomHttpsUrl(value), NOT_A_ZOOM_REGISTRATION_LINK);

export const setGeneralLinkSchema = z.object({ url: generalLinkUrlSchema }).strict();

export type SetGeneralLinkInput = z.infer<typeof setGeneralLinkSchema>;

const generalLinkEventName = z
  .string({ error: "Enter the event's name." })
  .trim()
  .min(1, "Enter the event's name.")
  .max(120, "That event name is too long. It can be at most 120 characters.");

export const generalLinkRecipientSchema = z.discriminatedUnion(
  "kind",
  [
    z.object({ kind: z.literal("nobody") }).strict(),
    z.object({ kind: z.literal("person"), memberId: inviteeMemberId, displayName: inviteeDisplayName }).strict(),
    z.object({ kind: z.literal("event"), eventName: generalLinkEventName }).strict(),
  ],
  { error: "Say who the link was for." },
);

export type GeneralLinkRecipient = z.infer<typeof generalLinkRecipientSchema>;

export const generalLinkShareMethodSchema = z.enum(ZOOM_GENERAL_LINK_SHARE_METHODS, {
  error: "That is not one of the ways to send the link.",
});

export const generalLinkIdSchema = z.uuid("That link has been changed since you opened this window. Close it and start again.");

export const createGeneralLinkShareSchema = z
  .object({
    recipient: generalLinkRecipientSchema,
    method: generalLinkShareMethodSchema,
    generalLinkId: generalLinkIdSchema,
  })
  .strict();

export type CreateGeneralLinkShareInput = z.infer<typeof createGeneralLinkShareSchema>;

export const updateGeneralLinkShareSchema = z.union(
  [
    z.object({ addMethod: generalLinkShareMethodSchema }).strict(),
    z.object({ recipient: generalLinkRecipientSchema }).strict(),
  ],
  { error: "Send either a way it was sent or who it was for, not both." },
);

export type UpdateGeneralLinkShareInput = z.infer<typeof updateGeneralLinkShareSchema>;

export const generalLinkShareIdSchema = z.uuid("That share is not one this page knows about.");

export const emailGeneralLinkSchema = z
  .object({
    generalLinkId: generalLinkIdSchema,
    to: inviteeEmail.pipe(z.string({ error: "Enter an email address to send it to." })),
    recipient: generalLinkRecipientSchema,
    shareId: generalLinkShareIdSchema.optional(),
  })
  .strict();

export type EmailGeneralLinkInput = z.infer<typeof emailGeneralLinkSchema>;
