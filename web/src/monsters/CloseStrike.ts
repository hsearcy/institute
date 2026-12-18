import { BITE_END, BITE_HIT } from "./Bite";
import { SCRATCH_END, SCRATCH_LEAD } from "./Scratch";
import { StrikeRecovery } from "./StrikeRecovery";

// Unlike Tackle, these reactions move only the defender's local pose.
export class CloseStrike extends StrikeRecovery {
  age = 0;
  pull = 0;
  constructor(readonly kind: "scratch" | "bite", readonly start: number, readonly end: number) {
    super();
  }

  override cancel() {
    this.age = this.end;
    super.cancel();
  }
}

export function closeStrikeFor(kind: string | undefined) {
  if (kind === "scratch") return new CloseStrike(kind, SCRATCH_LEAD, SCRATCH_END);
  if (kind === "bite") return new CloseStrike(kind, BITE_HIT, BITE_END);
  return undefined;
}
