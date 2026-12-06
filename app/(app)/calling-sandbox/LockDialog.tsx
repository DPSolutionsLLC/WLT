"use client";

import { Lock } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";

// A finalized scenario is locked: anything that would change it opens this window first (the
// prototype's lock dialog, its words kept). Unlock is an ordinary action with an undo step.

export function LockDialog({ isOpen, onClose, onUnlock }: { isOpen: boolean; onClose: () => void; onUnlock: () => void }) {
  return (
    <Modal isOpen={isOpen} onClose={onClose} title="This scenario is locked">
      <div className="flex flex-col gap-3">
        <Lock aria-hidden="true" size={20} className="text-pine" />
        <p className="text-sm text-muted">
          It&apos;s finalized — unlock it to make more changes, then finalize again when you&apos;re done.
        </p>
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={onUnlock}>Unlock</Button>
        </div>
      </div>
    </Modal>
  );
}
