import "./monsters/ui/styles.css";
import type { MonsterGame } from "./monsters/MonsterGame";
import { installStaleReload } from "./utils/staleReload";

installStaleReload();

const canvas = document.querySelector<HTMLCanvasElement>("#game-canvas");

if (!canvas) {
  throw new Error("Missing #game-canvas element.");
}

let disposed = false;
let game: MonsterGame | undefined;

if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    disposed = true;
    game?.dispose();
  });
}

const params = new URLSearchParams(window.location.search);
if (params.get("vfxLab") === "1") {
  const { startVfxLab } = await import("./monsters/VfxLab");
  await startVfxLab(canvas);
} else {
  const { MonsterGame: GameCtor } = await import("./monsters/MonsterGame");
  if (!disposed) {
    game = new GameCtor(canvas);
    (window as Window & { __INSTITUTE_WILDS__?: MonsterGame }).__INSTITUTE_WILDS__ = game;
    void game.start();
  }
}
