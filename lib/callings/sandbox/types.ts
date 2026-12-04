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

export type SandboxBaseline = {
  callings: SandboxCalling[];
  members: SandboxMember[];
  unknownTitleCount: number;
};

export type SavedWorkspace = { document: SandboxWorkspace | null; version: number };
