import { z } from "zod";

// THE CALLING SANDBOX'S DOCUMENTS (ITER-060, plans/calling-sandbox.md P2–P4).
//
// Neither table has a write policy (migration 110), so these schemas are the whole check on what a
// bishopric member may store. Every object is .strict() and every list is bounded, so a document
// stays well under the 1 MB CHECK and cannot smuggle a field no reader knows about. Mirrors
// lib/callings/sandbox/types.ts exactly: the store assigns a parsed document to SandboxWorkspace and
// the route hands a SandboxWorkspace-typed parse to the store, so the type checker holds both ways.

export const MAX_SANDBOX_HISTORY = 2000;
export const MAX_SANDBOX_BRANCHES = 200;
export const MAX_SANDBOX_CUSTOM_CALLINGS = 200;
const MAX_SANDBOX_LIST = 500;

// A seat id is an LCR title, or `title|memberId` (P5), and LCR titles carry "/", "-" and more
// ("Trek Manager/Scheduler"), so any printable character is allowed. A title is at most 200
// characters, and the member-keyed form adds 37.
export const MAX_SANDBOX_ID_LENGTH = 260;

const sandboxIdSchema = z
  .string()
  .min(1)
  .max(MAX_SANDBOX_ID_LENGTH)
  .regex(/^[^\p{Cc}]+$/u, "That sandbox id has characters it cannot hold.");

const labelSchema = z.string().trim().min(1, "Give it a name.").max(200, "Names can be at most 200 characters.");

export const sandboxCallingSchema = z
  .object({
    id: sandboxIdSchema,
    title: labelSchema,
    org: labelSchema,
    gender: z.enum(["male", "female", "any"]),
    adultOnly: z.boolean(),
    reportsTo: sandboxIdSchema.nullable(),
    custom: z.boolean(),
    enteredInLcr: z.boolean(),
  })
  .strict();

const assignEventSchema = z
  .object({
    id: sandboxIdSchema,
    type: z.literal("assign"),
    callingId: sandboxIdSchema,
    personId: sandboxIdSchema,
    fromCallingId: sandboxIdSchema.nullable(),
  })
  .strict();

const toggleEventSchema = z
  .object({
    id: sandboxIdSchema,
    type: z.literal("toggle"),
    poolKind: z.enum(["calling", "member"]),
    key: sandboxIdSchema,
  })
  .strict();

export const sandboxEventSchema = z.discriminatedUnion("type", [assignEventSchema, toggleEventSchema]);

const receivedFromSchema = z
  .object({
    receivedId: z.uuid(),
    userId: z.uuid().nullable(),
    name: z.string().min(1).max(200),
    sentAt: z.iso.datetime({ offset: true }),
  })
  .strict();

export const sandboxScenarioSchema = z
  .object({
    id: sandboxIdSchema,
    label: labelSchema,
    parentId: sandboxIdSchema.nullable(),
    roots: z.array(sandboxIdSchema).max(MAX_SANDBOX_LIST),
    personRoots: z.array(sandboxIdSchema).max(MAX_SANDBOX_LIST),
    plannedStarts: z
      .array(z.object({ callingId: sandboxIdSchema, personId: sandboxIdSchema }).strict())
      .max(MAX_SANDBOX_LIST),
    history: z
      .array(sandboxEventSchema)
      .max(MAX_SANDBOX_HISTORY, `A scenario can hold at most ${MAX_SANDBOX_HISTORY} moves.`),
    receivedFrom: receivedFromSchema.nullable(),
  })
  .strict();

export const sandboxWorkspaceSchema = z
  .object({
    schemaVersion: z.literal(1),
    started: z.boolean(),
    live: sandboxScenarioSchema,
    branches: z
      .array(sandboxScenarioSchema)
      .max(MAX_SANDBOX_BRANCHES, `A sandbox can hold at most ${MAX_SANDBOX_BRANCHES} scenarios.`),
    customCallings: z
      .array(sandboxCallingSchema)
      .max(MAX_SANDBOX_CUSTOM_CALLINGS, `A sandbox can hold at most ${MAX_SANDBOX_CUSTOM_CALLINGS} custom callings.`),
    finalized: z.boolean(),
  })
  .strict();

// A baseVersion of 0 means "no saved document yet".
export const putWorkspaceSchema = z
  .object({
    baseVersion: z.number().int().min(0),
    document: sandboxWorkspaceSchema,
  })
  .strict();

export const NOT_A_SANDBOX_RECIPIENT = "Choose one of the other bishopric members.";

export const sendScenarioSchema = z
  .object({
    recipientUserId: z.uuid(NOT_A_SANDBOX_RECIPIENT),
    scenario: sandboxScenarioSchema,
    customCallings: z.array(sandboxCallingSchema).max(MAX_SANDBOX_CUSTOM_CALLINGS),
  })
  .strict();

// What calling_sandbox_received.scenario holds (cs4): the scenario AND the custom callings it names,
// because a received scenario replays against the receiver's sandbox, which has never seen the
// sender's custom callings. One column, so a sent copy is one jsonb value under one size CHECK.
export const receivedPayloadSchema = z
  .object({
    scenario: sandboxScenarioSchema,
    customCallings: z.array(sandboxCallingSchema).max(MAX_SANDBOX_CUSTOM_CALLINGS),
  })
  .strict();

export const receivedActionSchema = z
  .object({ action: z.enum(["added", "dismissed"]) })
  .strict();

export type PutWorkspaceInput = z.infer<typeof putWorkspaceSchema>;
export type SendScenarioInput = z.infer<typeof sendScenarioSchema>;
export type ReceivedActionInput = z.infer<typeof receivedActionSchema>;
