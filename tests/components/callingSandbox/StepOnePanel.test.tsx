import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { StepOnePanel } from "@/app/(app)/calling-sandbox/StepOnePanel";
import type { SandboxWorkspace } from "@/lib/callings/sandbox/types";
import { freshWorkspace, SandboxHarness } from "@/tests/components/callingSandbox/sandboxHarness";

// ITER-060 cs3: Step 1 of the calling sandbox, driven by the real reducers. Made-up names only.

afterEach(cleanup);

function renderStepOne(initial: SandboxWorkspace, onOpenCount = vi.fn()) {
  render(
    <SandboxHarness
      initial={initial}
      panel={(props) => <StepOnePanel {...props} onOpenCount={onOpenCount} />}
    />,
  );
  return { onOpenCount };
}

function searchCallings(text: string) {
  fireEvent.change(screen.getByLabelText("Search callings..."), { target: { value: text } });
}

describe("StepOnePanel", () => {
  it("pairs a picked calling with a member as an Already decided chip", () => {
    renderStepOne(freshWorkspace());

    searchCallings("Relief Society President");
    fireEvent.click(screen.getByRole("button", { name: /^Relief Society President\s*Relief Society\s*Vacant/ }));
    fireEvent.click(screen.getByRole("button", { name: "Tie a person to Relief Society President now" }));

    expect(screen.getByText("Who for Relief Society President?")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /^Fay Example/ }));

    const decided = screen.getByRole("heading", { name: "Already decided" }).closest("section");
    expect(decided).not.toBeNull();
    expect(within(decided as HTMLElement).getByRole("button", { name: "Remove Fay Example to Relief Society President" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Tie a person to Relief Society President now" })).toBeNull();
    expect(screen.getByText("1 selected")).toBeTruthy();
  });

  it("offers only eligible members for a gendered calling", () => {
    renderStepOne(freshWorkspace({ roots: ["Relief Society President"] }));
    fireEvent.click(screen.getByRole("button", { name: "Tie a person to Relief Society President now" }));
    expect(screen.queryByRole("button", { name: /^Dane Example/ })).toBeNull();
    expect(screen.getByRole("button", { name: /^Fay Example/ })).toBeTruthy();
  });

  it("matches the footer count and the button label to the selection", () => {
    renderStepOne(freshWorkspace());
    expect(screen.getByText("0 selected")).toBeTruthy();
    expect((screen.getByRole("button", { name: "Start sandbox" }) as HTMLButtonElement).disabled).toBe(true);

    searchCallings("Relief Society");
    fireEvent.click(screen.getByRole("button", { name: /^Relief Society President\s*Relief Society/ }));
    expect(screen.getByText("1 selected")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Start sandbox" })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /^Relief Society Secretary\s*Relief Society/ }));
    expect(screen.getByText("2 selected")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Start sandbox with 2 starting points" })).toBeTruthy();
  });

  it("does not offer a calling that is already decided", () => {
    renderStepOne(
      freshWorkspace({ plannedStarts: [{ callingId: "Relief Society President", personId: "m-fay" }] }),
    );
    searchCallings("Relief Society");
    expect(screen.getByRole("button", { name: /^Relief Society Secretary\s*Relief Society/ })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Relief Society President\s*Relief Society/ })).toBeNull();
  });

  it("never removes an existing person root with Not sure yet", () => {
    renderStepOne(freshWorkspace({ personRoots: ["m-fay"] }));
    fireEvent.click(screen.getByRole("button", { name: "Pick a calling for Fay Example now" }));
    fireEvent.click(screen.getByRole("button", { name: "Not sure yet — add without a calling" }));

    expect(screen.getByRole("button", { name: "Remove Fay Example" })).toBeTruthy();
    expect(screen.getByText("1 selected")).toBeTruthy();
  });

  it("shows a saved-scenario count on a chip and opens it", () => {
    const branch = {
      ...freshWorkspace().live,
      id: "branch-a",
      label: "Fay to Relief Society President",
      history: [
        { id: "event-a", type: "assign" as const, callingId: "Relief Society President", personId: "m-fay", fromCallingId: null },
      ],
    };
    const { onOpenCount } = renderStepOne(freshWorkspace({ personRoots: ["m-fay"] }, { branches: [branch] }));

    fireEvent.click(screen.getByRole("button", { name: "Fay Example is in 1 saved scenario" }));
    expect(onOpenCount).toHaveBeenCalledWith({ kind: "person", id: "m-fay", label: "Fay Example" });
  });

  it("leaves out and counts a starting point no longer on the ward list (D2)", () => {
    renderStepOne(freshWorkspace({ personRoots: ["m-moved-away"], roots: ["Relief Society President"] }));
    expect(screen.getByText("1 starting point is no longer on the ward list and was left out.")).toBeTruthy();
    expect(screen.getByText("1 selected")).toBeTruthy();
  });
});
