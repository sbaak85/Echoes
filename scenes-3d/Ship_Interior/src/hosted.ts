// The ship as the map of the 2D game (chapter menu, 3D tab). The game itself, app/movement-lab.tsx, plays the
// chapter: its screens, items, quests and saves. Here is only what the scene has to know of it: who is on board,
// what burns, how the picture shakes. hosted.js hands it over every frame.
import { createShipEffects, type View } from "./ship-effects";
import type { ShipFireFrameEnv } from "../../../app/ship-fire";

export type HostStory = {
  flags: Record<string, boolean | undefined>;
  alert: boolean;
  /** Seconds into the landing; null before it. */
  entryTime: number | null;
  /** The game's own frame of its fire effect; player null while nothing may be set off. */
  fire: ShipFireFrameEnv | null;
  /** In map pixels, moving the picture right and down. */
  shake: { x: number; y: number };
  /** By npc id: on stage, and the teleport point he has been moved to. */
  npcs: Record<string, { present: boolean; spot: string | null; opacity?: number }>;
};

export function hosted(page: { feet: () => { x: number; y: number; z: number }; arrived: (ids: string[]) => void }) {
  const effects = createShipEffects();
  let story: HostStory = { flags: {}, alert: false, entryTime: null, fire: null, shake: { x: 0, y: 0 }, npcs: {} };
  return {
    effects, active: true, hosted: true, quiet: false, drops: [] as never[],
    /** The game holds the player still: a screen is open or someone speaks. */
    busy: false,
    get story() { return story; }, set story(next: HostStory) { story = next; },
    // What can be used is the game's decision; it sends him there itself.
    offer: () => false, touch() {}, pickup() {},
    use: (ids: string[]) => page.arrived(ids),
    blockers: () => effects.blockers(),
    present: (id: string) => story.npcs[id]?.present ?? false,
    spot: (id: string) => story.npcs[id]?.spot ?? null,
    opacity: (id: string) => story.npcs[id]?.opacity ?? 1,
    get alert() { return story.alert; },
    frame(time: number, dt: number, view: View) {
      effects.frame(time, dt, view, { flags: story.flags, entryTime: story.entryTime, fire: story.fire, player: story.fire?.player ? page.feet() : null });
      return { x: -story.shake.x, y: -story.shake.y };   // main.js moves the camera
    },
  };
}
