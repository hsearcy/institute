import { BITE_END, BITE_HIT } from "./Bite";
import { PECK_END, PECK_JAB1 } from "./Peck";
import { POUNCE_END, POUNCE_HIT } from "./Pounce";
import { QUICK_DASH_END, QUICK_DASH_HIT } from "./QuickDash";
import { SCRATCH_END, SCRATCH_LEAD } from "./Scratch";
import { StrikeRecovery } from "./StrikeRecovery";
import { TAIL_WHIP_END, TAIL_WHIP_HIT } from "./TailWhip";
import { UPPERCUT_END, UPPERCUT_HIT } from "./Uppercut";

export type CloseStrikeKind =
  | "scratch"
  | "bite"
  | "quick_dash"
  | "peck"
  | "tail_whip"
  | "pounce"
  | "uppercut";

// Unlike world-displacing shoves (Tackle, Body Slam, Horn Ram), these reactions
// drive only the defender's local pose on the attacker's strike clock.
export class CloseStrike extends StrikeRecovery {
  age = 0;
  pull = 0;
  constructor(
    readonly kind: CloseStrikeKind,
    readonly start: number,
    readonly end: number,
    readonly flankSign: 1 | -1 = 1,
  ) {
    super();
  }

  override cancel() {
    this.age = this.end;
    super.cancel();
  }
}

export function closeStrikeFor(
  kind: string | undefined,
  flankSign: 1 | -1 = 1,
): CloseStrike | undefined {
  switch (kind) {
    case "scratch":
      return new CloseStrike(kind, SCRATCH_LEAD, SCRATCH_END, flankSign);
    case "bite":
      return new CloseStrike(kind, BITE_HIT, BITE_END, flankSign);
    case "quick_dash":
      return new CloseStrike(kind, QUICK_DASH_HIT, QUICK_DASH_END, flankSign);
    case "peck":
      return new CloseStrike(kind, PECK_JAB1, PECK_END, flankSign);
    case "tail_whip":
      return new CloseStrike(kind, TAIL_WHIP_HIT, TAIL_WHIP_END, flankSign);
    case "pounce":
      return new CloseStrike(kind, POUNCE_HIT, POUNCE_END, flankSign);
    case "uppercut":
      return new CloseStrike(kind, UPPERCUT_HIT, UPPERCUT_END, flankSign);
    default:
      return undefined;
  }
}
