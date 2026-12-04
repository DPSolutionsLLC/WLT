// @vitest-environment node
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { SLOT_RULES_END, SLOT_RULES_START } from "@/tests/helpers/plannerSlotRules";

// THE PLANNER'S OWN CODE IS IMPORTED, AND EDITED ONLY FOR LISTED REASONS (ITER-045, plan Task 2).
// No component test can render it, so this reads the file the way explicitTimeZone.test.ts reads
// source, and pins each edit so a later copy of a fresh handoff cannot silently drop one.

const BODY = readFileSync(
  path.join(process.cwd(), "lib", "sacramentPlanner", "assets", "body.html"),
  "utf8",
);

const EXTRA_CSS = readFileSync(
  path.join(process.cwd(), "lib", "sacramentPlanner", "assets", "extra.css"),
  "utf8",
);

function functionBody(name: string): string {
  const start = BODY.indexOf(`function ${name}(`);
  expect(start, `${name}() is missing from body.html`).toBeGreaterThan(-1);
  return BODY.slice(start, BODY.indexOf("\n}", start));
}

describe("the Sacrament Planner's edited assets", () => {
  it("keeps placeholders, not names, in the bishopric and contacts defaults (E1)", () => {
    expect(BODY).toContain(
      'const DEFAULT_BISHOPRIC = [{name:"Bishop",role:"Bishop"},{name:"1st Counselor",role:"1st Counselor"},{name:"2nd Counselor",role:"2nd Counselor"}];',
    );
    expect(BODY).toMatch(/const DEFAULT_CONTACTS = \{musicCoordinator:"", execSecretary:"",/);
  });

  // Found walking scenario 093: the first render checks `me` against the PLACEHOLDER bishopric,
  // because the settings documents have not loaded yet, and cleared the signed-in name.
  it("lets the login decide who you are on every render, outside practice (E2)", () => {
    const renderActing = functionBody("renderActing");
    const loginLine = renderActing.indexOf("if (state.loginMe && !isTest()) state.me = state.loginMe;");
    const clearingLine = renderActing.indexOf("!members.some(m => m.name === state.me)) state.me = \"\"");
    expect(loginLine).toBeGreaterThan(-1);
    expect(loginLine).toBeLessThan(clearingLine);
  });

  it("hides the 'You are' menu and offers Practice mode in the header and the More sheet (E2)", () => {
    expect(BODY).toContain('<label class="acting" hidden>You are <select id="actingAs"></select></label>');
    expect(BODY).toContain('id="practiceMode"');
    expect(BODY).toContain('id="practiceMode2"');
    expect(BODY).not.toContain('<select id="actingAs2"');
  });

  it("prefixes every one of its storage keys with planner: (E3)", () => {
    const keys = [...BODY.matchAll(/localStorage\.\w+\("([^"]*)"/g)].map((match) => match[1]);
    expect(keys.length).toBe(14);
    expect(keys.filter((key) => !key.startsWith("planner:"))).toEqual([]);
  });

  // GROUP-04 (plans/sacrament-planner-refinements.md), edits G1–G5.
  it("remembers the folded panel and the Calls past view per device under planner: keys (D1)", () => {
    expect(BODY).toContain('localStorage.getItem("planner:bulkFold")');
    expect(BODY).toContain('localStorage.setItem("planner:bulkFold"');
    expect(BODY).toContain('localStorage.getItem("planner:callsPast")');
    expect(BODY).toContain('localStorage.setItem("planner:callsPast"');
  });

  it("reserves room for the selection panel on a phone (G1)", () => {
    expect(BODY).toContain('style.setProperty("--bulkh"');
    expect(EXTRA_CSS).toContain("var(--bulkh, 0px)");
  });

  it("places every ticked person with one write (G2)", () => {
    expect(BODY).toContain('id="bulkPlace"');
    expect(functionBody("placeOnSunday")).toContain("placeIntoSlots(");
    expect(functionBody("placeMany")).toContain("placeOnSunday(");
  });

  it("starts a Fast & Testimony Sunday with no empty speaker slots (G3)", () => {
    expect(functionBody("blankSunday0")).toContain("withoutEmptySpeakers(");
  });

  it("uses one placement rule for Pray About and Who's Next, warning when full (G4)", () => {
    expect(functionBody("placeConsider")).toContain("placeIntoSlots(");
    expect(functionBody("placeOnSunday")).toContain('"warn"');
  });

  it("refuses call actions on a Sunday that has locked (G5)", () => {
    expect(BODY).toContain("const callLocked = date => !callEditable(");
    expect(functionBody("refuseLocked")).toContain("callLocked(");
    const handlers = ["callacc", "calldec", "callmsg", "callundo", "swapopen", "swapto", "slotremove", "slotdrop", "declsave"];
    for (const handler of handlers) expect(BODY).toContain(`if (d.${handler}) { `);
    expect([...BODY.matchAll(/if \(refuseLocked\(d\.(\w+), t\)\) return;/g)].map((match) => match[1]).sort()).toEqual(
      [...handlers].sort(),
    );
  });

  // GROUP-06 (plans/sacrament-planner-refinements-2.md), edits H1–H4.
  it("keeps each reference's title and link together in a follow-up (H1)", () => {
    expect(functionBody("followMessage")).toContain("refGroups(");
    expect(functionBody("claudeFollow")).not.toContain("as bullets");
    expect(functionBody("claudeFollow")).toContain("its link alone on the line directly below");
  });

  it("gives the Messages buttons equal, wrapping widths on a phone, after the shared rule (H1)", () => {
    const shared = EXTRA_CSS.indexOf(".seg button{padding:10px 14px}");
    expect(shared).toBeGreaterThan(-1);
    expect(EXTRA_CSS.indexOf("#msgKind button{")).toBeGreaterThan(shared);
  });

  it("builds the names before anything is computed from them, and rebuilds them on a goes-by save (H2)", () => {
    const renderAll = functionBody("renderAll");
    const names = renderAll.indexOf("rebuildNames();");
    expect(names).toBeGreaterThan(-1);
    expect(names).toBeLessThan(renderAll.indexOf("C = computed();"));
    expect(BODY).toMatch(/if \(d\.gbysave !== undefined\)[^\n]*\n[^\n]*rebuildNames\(\);/);
  });

  it("reads a person's name through shownName and printedName alone (H2)", () => {
    expect(BODY).not.toContain("callName");
    expect(BODY).toMatch(/function honor\(name\)\{[^\n]*printedName\(name\)/);
    const displayed = BODY.split("\n").filter((line) => !line.includes("dim fullname"));
    expect(displayed.filter((line) => /esc\((p|c|d|h|sl)\.name\)\}</.test(line))).toEqual([]);
    expect(functionBody("renderDue")).toContain("nameHit(p.name, q)");
  });

  it("searches plain first + last, so a goes-by or a middle initial never hides a person (107-D1)", () => {
    const nameHit = BODY.split("\n").find((line) => line.startsWith("const nameHit = "));
    expect(nameHit).toContain('plainName(n || "", "")');
  });

  it("does not mark a program sent before this release as changed (H2)", () => {
    expect(functionBody("msgState")).toContain("msgSig(kind, s, legacyHonor)");
    expect(functionBody("markMsgSent")).not.toContain("legacyHonor");
  });

  it("places one person from their window through the batch writer, without touching the tick boxes (H3)", () => {
    expect(functionBody("personForm")).toContain("data-placeperson=");
    expect(BODY).toContain("await placeOnSunday([n, ...draft.with.filter(isPickable)], draft.kind,");
    expect(functionBody("placeOnSunday")).not.toContain("state.selected");
    expect(functionBody("placeOnSunday")).not.toContain("bulkTopic");
  });

  it("draws the person window from what has been chosen in it, and forgets it when it closes (H3)", () => {
    expect(functionBody("personForm")).toContain("draftFor(name)");
    expect(functionBody("renderDue")).toContain("state.personDraft.name !== state.open");
  });

  it("marks a refused placement so it stands out from the grey tip, on first draw and on redraw (107 review)", () => {
    expect(functionBody("personForm")).toContain('placehint${draft.note ? " refused" : ""}');
    expect(functionBody("renderPersonPlace")).toContain('hint.classList.toggle("refused", !!draft.note);');
    expect(EXTRA_CSS).toContain(".placehint.refused{");
  });

  it("reads the Sunday list, the fill line and the people window from the same slots (H4)", () => {
    for (const reader of ["sundayPeekHtml", "fillSunPeek", "fillWords", "openSlotPeople"]) {
      expect(functionBody(reader), reader).toContain("slotsNow(date)");
    }
    expect(BODY).toContain("const slotsNow = date => fuSource(date) || blankSunday(date);");
    expect(functionBody("openTab")).toContain("refreshFillLines()");
  });

  it("hides all four Sunday selects behind a button that opens the one list (H4)", () => {
    expect(BODY).toContain('<select id="bulkWhen" hidden></select><button type="button" class="btn whenbtn" data-whenpick="#bulkWhen"');
    for (const key of ["data-pwhen", "data-cwhen", "data-placedate"]) {
      expect(BODY, key).toMatch(new RegExp(`<select ${key}[^>]* hidden>.*whenButton\\(.*${key}\\]`));
    }
    expect(BODY).toContain('id="whenDlg"');
    expect(BODY).toContain('id="sunDlg"');
  });

  it("lets Escape close an open window before anything beneath it (H4)", () => {
    const guard = BODY.indexOf('if (e.key === "Escape" && document.querySelector("dialog[open]")) return;');
    expect(guard).toBeGreaterThan(-1);
    expect(guard).toBeLessThan(BODY.indexOf('if (e.key === "Escape" && $("personModal")'));
  });

  // ITER-064 (plans/sacrament-planner-missionaries.md), edit H5.
  it("prints a missionary as Elder or Sister and leaves the pre-release signature alone (H5)", () => {
    expect(BODY).toMatch(/function honor\(name\)\{ const p = personByName\(name\); if \(p && p\.missionary\) return missionaryPrinted\(p\);/);
    expect(functionBody("legacyHonor")).not.toContain("missionary");
    const fnameOf = BODY.split("\n").find((line) => line.startsWith("const fnameOf = "));
    expect(fnameOf).toContain("missionaryPrinted(");
  });

  it("knows every missionary for history but offers only active ones to pick (H5)", () => {
    expect(BODY).toContain("const personByName = n => everyone().find(");
    expect(functionBody("rebuildNames")).toContain("nameMap(everyone()");
    expect(functionBody("allPeople")).toContain("everyone().filter(p => !(p.missionary && !p.active))");
    expect(functionBody("savePlan")).toContain("isPickable(sl.name)");
    expect(functionBody("doSwap")).toContain("isPickable(name)");
  });

  it("finds a missionary by the word 'missionary' and by area (H5)", () => {
    const nameHit = BODY.split("\n").find((line) => line.startsWith("const nameHit = "));
    expect(nameHit).toContain("...missionaryTerms(n)");
    expect(BODY).toMatch(/const missionaryTerms = [^\n]*"missionary", m\.area/);
  });

  it("keeps the missionary phone when either contacts form saves (H5, A5)", () => {
    expect(BODY).toContain("const c = {...contacts(), musicCoordinator: v(\"[data-cmusic]\"),");
    expect(BODY).toMatch(/if \(f\.id === "msgContactForm"\) \{\n[^\n]*base = \{\.\.\.contacts\(\)\}/);
    expect(BODY).toContain("const c = {...contacts(), missionaryPhone:");
  });

  it("has a Missionaries section, and never offers Remove for a missionary (H5)", () => {
    expect(BODY).toContain('<form id="missionaryForm"');
    expect(BODY).toContain('<form id="missionaryPhoneForm"');
    expect(functionBody("renderPeople")).toContain("p.added && !p.missionary");
    expect(functionBody("renderMissionaries")).not.toContain("data-remove");
    expect(BODY).toMatch(/if \(d\.remove\) \{ if \(state\.added\[d\.remove\] && state\.added\[d\.remove\]\.missionary\)/);
  });

  it("keeps a returning missionary's stored area when the Area box is left empty (H5, defect 109-D1)", () => {
    expect(functionBody("addMissionary")).toContain("state.missionConfirm = {docId: clash.record.docId, area: area || undefined}");
    expect(BODY).toContain("area === undefined ? {active:true} : {active:true, area}");
  });

  it("seats companions together on Who's Next and offers the companion when picking one (H5)", () => {
    expect(functionBody("renderDue")).toContain("groupCompanions(sorted.map(x => x.p.name), missionaries())");
    expect(functionBody("personForm")).toContain("companionBoxes(name, draft)");
    expect(functionBody("companionBoxes")).toContain("data-pcompanion=");
    expect(functionBody("readPersonDraft")).toContain("[data-pcompanion]:checked");
    expect(functionBody("renderBulk")).toContain("renderBulkCompanion()");
  });

  it("refuses Do Not Ask for a missionary before anything is written (H5)", () => {
    const holdForm = BODY.slice(BODY.indexOf('if (f.id === "holdForm")'), BODY.indexOf('if (f.id === "bishForm")'));
    const refusal = holdForm.indexOf("if (isMissionary(name)) { toast(\"Do Not Ask isn't used for missionaries.");
    expect(refusal).toBeGreaterThan(-1);
    expect(refusal).toBeLessThan(holdForm.indexOf('collection("holds")'));
  });

  it("keeps the slot-rules markers exactly once each", () => {
    expect(BODY.split(SLOT_RULES_START).length - 1).toBe(1);
    expect(BODY.split(SLOT_RULES_END).length - 1).toBe(1);
  });

  // Decided reviewing scenario 093: the app's theme decides, set on this page by PlannerFrame.tsx.
  it("has no theme control of its own and ignores a stored theme", () => {
    expect(BODY).toContain('id="themeBtn" type="button" hidden>');
    expect(BODY).toContain('applyTheme("auto");');
    expect(BODY).not.toContain('localStorage.getItem("planner:theme")');
  });

  // One bad character in body.html blanks the whole Planner, and nothing else here would notice.
  it("has a script that parses", () => {
    const start = BODY.indexOf("<script>") + "<script>".length;
    const script = BODY.slice(start, BODY.lastIndexOf("</script>")).replace("__DATA__", () => "{}");
    expect(script.length).toBeGreaterThan(100_000);
    expect(() => new Function(script)).not.toThrow();
    expect(() => new Function(`${script}\n/ (d+/)/g`)).toThrow(SyntaxError);
  });

  it("still carries the placeholder the frame route fills", () => {
    expect(BODY).toContain("const DATA = __DATA__;");
  });
});
