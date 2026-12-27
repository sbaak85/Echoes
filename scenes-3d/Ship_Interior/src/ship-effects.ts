// What moves around and inside the ship: the starfield, the streaks along the hull, the sky and the bow flame
// of the landing, and the sparks, fires and explosions. All of it is drawn by the 2D game's own modules on
// canvases; main.js lays those over the pictures. Only the places are the 3D scene's own
// (public/effects/ship_interior.effects3d.json, metres).
import scene from "../../../public/maps/ship_interior.scene.json";
import effectsSource from "../../../public/effects/ship_interior.effects.json";
import places from "../../../public/effects/ship_interior.effects3d.json";
import entrySource from "../../../public/effects/chapter02_atmosphere_entry.json";
import { createSceneStarfield, type SceneBackdropConfig } from "../../../app/scene-starfield";
import { createHullStreams, type HullStreamLane } from "../../../app/scene-hull-streams";
import { ATMOSPHERE_ENTRY_BASE_PARAMS, createAtmosphereBackdrop, createBowFlame, resolveAtmosphereEntryState, type AtmosphereEntryParams } from "../../../app/atmosphere-entry";
import { ShipFireEffect, isBoomConditionMet, normalizeShipEffectsData, type ShipBoom, type ShipFireFrameEnv } from "../../../app/ship-fire";
import { resolveChapter02Backdrop, resolveChapter02HullStreams } from "../../../app/chapter02-white-rift";

export type Spot = { x: number; y: number; z: number };
export type View = { u: number; v: number; halfU: number; halfV: number; width: number; height: number };
export type StoryView = {
  flags: Record<string, boolean | undefined>;
  /** Seconds into the landing; null before it. */
  entryTime: number | null;
  fire: Omit<ShipFireFrameEnv, "player"> | null;
  /** Where the player stands, or null while nothing may be set off. */
  player: Spot | null;
};

// The picture plane, metres: the same directions as in main.js.
const EL = (40 * Math.PI) / 180, H = Math.SQRT1_2;
export const toPlane = (p: Spot) => {
  const X = p.x + 0.15, Y = p.y - 0.35, Z = p.z;
  return { u: (X - Z) * H, v: Y * Math.cos(EL) - (X + Z) * H * Math.sin(EL), s: Y * Math.sin(EL) + (X + Z) * H * Math.cos(EL) };
};
// 2D map pixels to the plane: fitted over the furniture both versions share (error below .7 m).
const MAP = { k: 0.0131029, u: -15.92256, v: 15.41623 };
// The fire effect counts in the 1600 units of its editor; they keep their size in metres.
const UNIT = (MAP.k * scene.world.width) / 1600, MIDDLE = 800;
const toUnits = (p: Spot) => { const q = toPlane(p); return { x: q.u / UNIT + MIDDLE, y: MIDDLE - q.v / UNIT }; };

const canvasOf = () => { const c = document.createElement("canvas"); c.width = c.height = 4; return c; };
const DRAWS = new Set(["drawImage", "fillRect", "fill", "stroke", "strokeRect", "clearRect", "fillText"]);
/** One context for the effect, two canvases behind it: light that is added, and smoke, soot and scraps that cover. */
function splitContext(add: CanvasRenderingContext2D, over: CanvasRenderingContext2D) {
  const both = [add, over];
  return new Proxy(add, {
    get(_, key: string) {
      const value = (add as never)[key];
      if (typeof value !== "function") return value;
      const target = DRAWS.has(key) ? [add.globalCompositeOperation === "lighter" ? add : over] : both;
      return (...args: unknown[]) => { let result;
        if (key === "scale") args = args.map((v) => (v as number) * 0.55);   // scraps of metal, smaller than on the map
        // The flash of an explosion fills the 2D map; here it has to fill the view.
        if (key === "fillRect" && (args[2] as number) >= 1500) args = [-4000, -4000, 9600, 9600];
        for (const c of target) result = ((c as never)[key] as (...a: unknown[]) => unknown)(...args); return result; };
    },
    // Finer lines than on the 2D map: the ship's pictures have more detail.
    set(_, key: string, value) { if (key === "lineWidth") value *= 0.6; for (const c of both) (c as never as Record<string, unknown>)[key] = value; return true; },
  });
}

export function createShipEffects() {
  const backdrop = scene.backdrop as SceneBackdropConfig, lanes = scene.hullStreams as HullStreamLane[];
  const data = normalizeShipEffectsData(effectsSource);
  const spots = new Map<string, Spot>(), radius = new Map<string, number>();
  for (const e of [...data.emitters, ...data.booms]) {
    const p = (places.emitters as Record<string, Spot>)[e.id] ?? (places.booms as Record<string, Spot & { radius: number }>)[e.id];
    // Added in the 2D editor only: shown at the 2D place on the floor until it gets a place of its own.
    const q = p ?? (() => {
      const u = MAP.k * e.x * scene.world.width / 1600 + MAP.u, v = MAP.v - MAP.k * e.y * scene.world.width / 1600;
      const sum = -(v + 0.33 * Math.cos(EL)) / Math.sin(EL) / H, diff = u / H; return { x: (sum + diff) / 2 - 0.15, y: 0.02, z: (sum - diff) / 2 };
    })();
    spots.set(e.id, q); Object.assign(e, toUnits(q));
    if ("radius" in q) radius.set(e.id, (q as { radius: number }).radius);
  }
  let fire = new ShipFireEffect(1600, data);
  const sky = canvasOf(), front = canvasOf(), add = canvasOf(), over = canvasOf();
  const skyC = sky.getContext("2d")!, frontC = front.getContext("2d")!, addC = add.getContext("2d")!, overC = over.getContext("2d")!, fireC = splitContext(addC, overC);
  const starfield = createSceneStarfield(), streams = createHullStreams(), entryBackdrop = createAtmosphereBackdrop(), bowFlame = createBowFlame();
  const entry: AtmosphereEntryParams = { ...ATMOSPHERE_ENTRY_BASE_PARAMS, ...(entrySource as Partial<AtmosphereEntryParams>), flowAngle: backdrop.angle ?? 33 };
  let landing = 0, prewarmed = false, burning = false;
  const size = (c: HTMLCanvasElement, w: number, h: number) => { if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } };
  const mapSpace = (c: CanvasRenderingContext2D, v: View, k: number, u0: number, v0: number) => {
    const sx = c.canvas.width / (2 * v.halfU), sy = c.canvas.height / (2 * v.halfV);
    c.setTransform(k * sx, 0, 0, k * sy, (u0 - v.u + v.halfU) * sx, (v.v + v.halfV - v0) * sy);
  };
  const burst = new Map<string, number>(), lights: { x: number; y: number; z: number; power: number }[] = [], sources: { u: number; v: number; s: number; reach: number }[] = [];

  let alight = false;   // something is burning, sparking or still in the air
  function drawFire(time: number, story: StoryView, view: View, scale: number) {
    lights.length = sources.length = 0;
    if (!story.fire) { if (alight) { fire = new ShipFireEffect(1600, data); fire.onBoom = api.onBoom; fire.onLineIgnite = api.onLineIgnite; } alight = burning = false; return; }
    size(add, Math.round(view.width * scale), Math.round(view.height * scale)); size(over, add.width, add.height);
    for (const c of [addC, overC]) { c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = "source-over"; c.globalAlpha = 1; c.clearRect(0, 0, c.canvas.width, c.canvas.height); mapSpace(c, view, UNIT, -MIDDLE * UNIT, MIDDLE * UNIT); }
    // The circle an explosion waits in is measured on the floor: standing in it counts as standing on its middle.
    const p = story.player, boom = p && data.booms.find((b) => {
      const q = spots.get(b.id)!; return b.trigger === "area" && Math.hypot(p.x - q.x, p.z - q.z) <= (radius.get(b.id) ?? 0) && !story.fire!.isBoomDone(b.id) && story.fire!.isAreaConditionMet(b);
    });
    fire.frame(fireC, time, { ...story.fire, player: boom ? { x: boom.x, y: boom.y } : null });
    const inner = fire as unknown as { emitters: { id: string; type: string; heat: number; scale: number; seed: number }[]; boomGlows: { x: number; y: number; life: number; max: number; size: number }[]; exploded: Set<string> };
    for (const e of inner.emitters) {
      if (e.heat <= 0) continue;
      const q = spots.get(e.id)!; sources.push({ ...toPlane(q), reach: 1 });
      if (e.type === "fire") lights.push({ x: q.x, y: q.y + 0.45, z: q.z, power: e.heat * e.scale * (0.82 + 0.18 * Math.sin(time * 0.011 + e.seed) * Math.sin(time * 0.0173 + e.seed * 2)) });
    }
    for (const b of data.booms) {
      if (!inner.exploded.has(b.id)) continue;
      const q = spots.get(b.id)!, glow = inner.boomGlows.find((g) => g.x === b.x && g.y === b.y);
      if (glow || time - (burst.get(b.id) ?? 0) < 6000) sources.push({ ...toPlane(q), reach: glow ? 6 : 2.5 }); else sources.push({ ...toPlane(q), reach: 0.6 });
      if (glow) burst.set(b.id, time);
      if (glow) lights.push({ x: q.x, y: q.y + 0.8, z: q.z, power: 9 * glow.size * (1 - glow.life / glow.max) ** 2 });
    }
    alight = burning = sources.length > 0;
  }

  const api = {
    data, sky, front, add, over, lights, sources,
    onBoom: null as ((boom: ShipBoom) => void) | null,
    onLineIgnite: null as ((lineId: string) => void) | null,
    /** 0..1: how far the ship is into the air. */
    get landing() { return landing; },
    get burning() { return burning; },
    triggerLine(lineId: string, done: (id: string) => boolean) { fire.triggerLine(lineId, done); },
    testBoom(id: string) { fire.testBoom(id); },
    /** Everything put out again (another moment of the story). */
    reset() { fire = new ShipFireEffect(1600, data); fire.onBoom = api.onBoom; fire.onLineIgnite = api.onLineIgnite; bowFlame.reset(); },
    blockers() {
      return fire.activeBlockers().flatMap((b) => { const p = (places.blockers as Record<string, { x: number; z: number; radius: number }>)[b.id]; return p ? [{ id: b.id, x: p.x, y: 0.02, z: p.z, r: p.radius }] : []; });
    },
    conditionMet: isBoomConditionMet,
    frame(time: number, dt: number, view: View, story: StoryView) {
      fire.onBoom = api.onBoom; fire.onLineIgnite = api.onLineIgnite;
      // Half the pixels are plenty for stars and fire, and the canvases are sent to the graphics card every frame.
      const scale = Math.min(1, Math.sqrt(900000 / (view.width * view.height)));
      const w = Math.round(view.width * scale), h = Math.round(view.height * scale);
      size(sky, w, h); size(front, Math.round(w / 2), Math.round(h / 2));
      skyC.setTransform(scale, 0, 0, scale, 0, 0); skyC.globalCompositeOperation = "source-over"; skyC.globalAlpha = 1;
      const now = resolveChapter02Backdrop(backdrop, story.flags, 2, "ship_interior");
      const state = story.entryTime === null ? null : resolveAtmosphereEntryState(entry, story.entryTime);
      landing = story.entryTime === null ? 0 : Math.min(1, story.entryTime / 6);
      if (state) entryBackdrop.draw(skyC, view.width, view.height, scale, dt, entry, state, (c) => starfield.draw(c, view.width, view.height, time, { ...now, speed: state.speed }));
      else { starfield.draw(skyC, view.width, view.height, time, now); if (!prewarmed) prewarmed = entryBackdrop.prewarm(entry, 3); }
      const moving = state ? lanes.map((l) => ({ ...l, speed: (l.speed ?? 1) * (state.speed / Math.max(0.01, backdrop.speed ?? 1)) * entry.hullBoost })) : resolveChapter02HullStreams(lanes, backdrop, story.flags, 2, "ship_interior");
      mapSpace(skyC, view, MAP.k, MAP.u, MAP.v);
      streams.draw(skyC, moving, "back", time, backdrop.mode);
      if (state && entry.flameEnabled) bowFlame.draw(skyC, dt, time, entry, state.flameIntensity);
      frontC.setTransform(1, 0, 0, 1, 0, 0); frontC.clearRect(0, 0, front.width, front.height); mapSpace(frontC, view, MAP.k, MAP.u, MAP.v);
      streams.draw(frontC, moving, "front", time, backdrop.mode);
      drawFire(time, story, view, scale);
      return state;
    },
  };
  return api;
}
export type ShipEffects = ReturnType<typeof createShipEffects>;
