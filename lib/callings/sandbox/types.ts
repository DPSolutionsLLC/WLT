// THE CALLING SANDBOX'S SHAPES (ITER-060, plans/calling-sandbox.md).
//
// A CALLING here is a SEAT: LCR has titles held by many people (Primary Teacher × 6), and the
// engine needs one occupant per calling, so each seat has its own stable id (P5) — a standard
// single-seat title is its own id, every other held seat is `title|memberId`.
//
// A MEMBER may hold several seats (`callingIds`), which the prototype could not express: real people
// hold two callings. The engine tracks occupancy as seat → person and never moves a seat no event
// names (lib/callings/sandbox/engine.ts).
//
// The WORKSPACE is the one saved document per bishopric member (P2). Undo/redo is not saved.

export type SandboxGender = "male" | "female";
export type SandboxCallingGender = SandboxGender | "any";

export type SandboxCalling = {
  id: string;
  title: string;
  org: string;
  gender: SandboxCallingGender;
  adultOnly: boolean;
  reportsTo: string | null;
  custom: boolean;
  enteredInLcr: boolean;
};

export type SandboxMember = {
  id: string;
  name: string;
  firstName: string;
  gender: SandboxGender | null;
  adult: boolean;
  callingIds: string[];
  tenureMonths: Record<string, number>;
};

export type SandboxEvent =
  | { id: string; type: "assign"; callingId: string; personId: string; fromCallingId: string | null }
  | { id: string; type: "toggle"; poolKind: "calling" | "member"; key: string };

export type SandboxPlannedStart = { callingId: string; personId: string };

export type SandboxReceivedFrom = {
  receivedId: string;
  userId: string | null;
  name: string;
  sentAt: string;
};

export type SandboxScenario = {
  id: string;
  label: string;
  parentId: string | null;
  roots: string[];
  personRoots: string[];
  plannedStarts: SandboxPlannedStart[];
  history: SandboxEvent[];
  receivedFrom: SandboxReceivedFrom | null;
};

export type SandboxWorkspace = {
  schemaVersion: 1;
  started: boolean;
  live: SandboxScenario;
  branches: SandboxScenario[];
  customCallings: SandboxCalling[];
  finalized: boolean;
};

// Somebody on the ward list who is no longer active. Kept by NAME ONLY, so a saved move naming
// them still reads as them; they are never offered, picked or proposed (D2).
export type SandboxFormerMember = { id: string; name: string; firstName: string };

export type SandboxBaseline = {
  callings: SandboxCalling[];
  members: SandboxMember[];
  formerMembers: SandboxFormerMember[];
  unknownTitleCount: number;
};

// Another serving bishopric member a scenario can be sent to (cs4).
export type SandboxRecipient = { id: string; name: string };

export type SavedWorkspace ={ document: SandboxWorkspace | null; version: number };

// A pool row: an open seat or a person without a calling. `open` still needs a decision; `accepted`
// is "ok for now". A ripple the engine made carries the sentence saying why (`reason`).
export type SandboxPoolEntry = { status: "open" | "accepted"; reason: string | null };

// D2: a move or starting point naming somebody or a seat no longer on the ward list. It stays in the
// scenario and is not applied. `eventId` is null for a starting point (a root or person root).
export type SandboxSkipped = {
  eventId: string | null;
  key: string;
  reason: "person_gone" | "calling_gone";
};

export type SandboxReplay = {
  occupancy: Record<string, string | null>;
  holdings: Record<string, string[]>;
  vacantPool: Record<string, SandboxPoolEntry>;
  memberPool: Record<string, SandboxPoolEntry>;
  skipped: SandboxSkipped[];
};

export type SandboxCandidate = {
  personId: string;
  name: string;
  draftSeatIds: string[];
  tenureMonths: number | null;
};
