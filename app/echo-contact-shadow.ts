import samples from "./echo-contact-shadow-assets.json" with { type: "json" };

type ShadowEllipse = { x: number; y: number; radiusX: number; radiusY: number; opacity: number };
type ContactEllipse = ShadowEllipse & { airborne: boolean };
type EchoShadowPose = { ambient: ShadowEllipse; contacts: ContactEllipse[] };

function smoothstep(fraction: number) {
  return fraction * fraction * (3 - 2 * fraction);
}

function makePose(points: number[][], walking: boolean): EchoShadowPose {
  const planted = points.filter(point => point[3] >= 0);
  const weight = planted.reduce((sum, point) => sum + point[3], 0);
  const supportAverage = (value: (point: number[]) => number) => planted.reduce((sum, point) =>
    sum + value(point) * (weight ? point[3] : 1), 0) / (weight || planted.length);
  const center = (axis: 0 | 1) => supportAverage(point => point[axis]);
  const x = center(0), y = center(1);
  // A foot entering the support set contributes its weight to the spread as
  // well as the center, so a long step cannot suddenly resize the whole shadow.
  const radiusX = walking
    ? 1.8 * Math.sqrt(supportAverage(point => (point[0] - x) ** 2)) + 19
    : Math.max(...planted.map(point => Math.abs(point[0] - x))) * 1.36 + 15;
  const radiusY = walking
    ? 1.65 * Math.sqrt(supportAverage(point => (point[1] - y) ** 2)) + 11
    : Math.max(...planted.map(point => Math.abs(point[1] - y))) * 1.36 + 11;
  return {
    ambient: {
      x, y, radiusX: Math.max(64, radiusX), radiusY: Math.max(27, radiusY), opacity: 0.53,
    },
    contacts: points.map(([x, groundY, lift, support]) => {
      const airborne = support < 0;
      const strength = airborne
        ? 0.2 * (1 - smoothstep(Math.min(1, lift / 24)))
        : 0.48 + 0.52 * support;
      return {
        x, y: groundY + 1, airborne,
        radiusX: 12 + 4 * strength, radiusY: 4.5 + 2 * strength,
        opacity: 0.13 + 0.55 * strength,
      };
    }),
  };
}

// Samples use full 570×720 image coordinates: [x, groundY, lift, support].
// Negative support marks a lifted foot. Smooth the walking cycles across their
// seams. Planted contact coordinates are always taken from the displayed PNG.
const poses = new Map<string, EchoShadowPose>();
const neighbors = new Map<string, { previous: string; next: string }>();
const cycles = new Map<string, string[]>();
for (const [file, points] of Object.entries(samples)) {
  const walking = file.startsWith("characters/walk/");
  poses.set(file, makePose(points, walking));
  if (!walking) continue;
  const directory = file.slice(0, file.lastIndexOf("/"));
  const cycle = cycles.get(directory) ?? [];
  cycle.push(file);
  cycles.set(directory, cycle);
}

const ambientWindow = [1, 8, 28, 56, 70, 56, 28, 8, 1].map(n => n / 256);
const contactWindow = [1, 4, 6, 4, 1].map(n => n / 16);
for (const files of cycles.values()) {
  files.sort();
  const source = files.map(file => poses.get(file)!);
  for (const [index, file] of files.entries()) {
    const pose = source[index];
    const average = (window: number[], read: (frame: EchoShadowPose) => number) => {
      const offset = Math.floor(window.length / 2);
      return window.reduce((result, amount, i) =>
        result + amount * read(source[(index + i - offset + source.length) % source.length]), 0);
    };
    poses.set(file, {
      ambient: {
        ...pose.ambient,
        x: average(ambientWindow, frame => frame.ambient.x),
        y: average(ambientWindow, frame => frame.ambient.y),
        radiusX: average(ambientWindow, frame => frame.ambient.radiusX),
        radiusY: average(ambientWindow, frame => frame.ambient.radiusY),
      },
      contacts: pose.contacts.map((contact, index) => ({
        ...contact,
        opacity: average(contactWindow, frame => frame.contacts[index].opacity),
        radiusX: average(contactWindow, frame => frame.contacts[index].radiusX),
        radiusY: average(contactWindow, frame => frame.contacts[index].radiusY),
      })),
    });
    neighbors.set(file, {
      previous: files[(index + files.length - 1) % files.length], next: files[(index + 1) % files.length],
    });
  }
}

export function getEchoShadowPose(spriteFile: string, blend?: number): EchoShadowPose | undefined {
  const pose = poses.get(spriteFile);
  const frames = neighbors.get(spriteFile);
  if (!pose || !frames || blend === undefined) return pose;
  const previous = poses.get(frames.previous)!;
  const next = poses.get(frames.next)!;
  const phase = Math.max(0, Math.min(1, blend));
  // Center the soft motion on the displayed frame. Leading all the way toward
  // the next pose made the large shadow move before the weight visibly shifted.
  const [from, to] = phase < 0.5 ? [previous, pose] : [pose, next];
  const amount = phase < 0.5 ? phase + 0.5 : phase - 0.5;
  const mix = (a: number, b: number) => a + (b - a) * amount;
  const interpolate = (a: ShadowEllipse, b: ShadowEllipse): ShadowEllipse => ({
    x: mix(a.x, b.x),
    y: mix(a.y, b.y),
    radiusX: mix(a.radiusX, b.radiusX),
    radiusY: mix(a.radiusY, b.radiusY),
    opacity: mix(a.opacity, b.opacity),
  });
  return {
    ambient: interpolate(from.ambient, to.ambient),
    contacts: pose.contacts.map((contact, index) => ({
      ...interpolate(from.contacts[index], to.contacts[index]),
      x: contact.airborne ? contact.x + (next.contacts[index].x - contact.x) * phase : contact.x,
      y: contact.airborne ? contact.y + (next.contacts[index].y - contact.y) * phase : contact.y,
      airborne: contact.airborne,
    })),
  };
}

/**
 * 一組走路影格的步伐：著地腳（support ≥ 0）在相鄰兩格之間往後退的平均位移。
 * stride＝每格在原圖上前進的像素；angle＝角色在畫面上前進的方向（著地腳位移的反方向）。
 * 沒有逐格腳底資料的影格回傳 undefined（遊戲改用固定速度）。
 */
const gaits = new Map<string, { stride: number; angle: number } | undefined>();
export function getWalkGait(frames: readonly string[]) {
  const key = frames.join("|");
  if (gaits.has(key)) return gaits.get(key);
  let dx = 0, dy = 0, count = 0;
  const data = frames.map(file => (samples as Record<string, number[][]>)[file]);
  if (frames.length > 1 && data.every(Boolean)) {
    for (const [index, current] of data.entries()) {
      const next = data[(index + 1) % data.length];
      for (const [foot, point] of current.entries()) {
        const following = next[foot];
        if (!following || point[3] < 0 || following[3] < 0) continue;
        dx += following[0] - point[0]; dy += following[1] - point[1]; count += 1;
      }
    }
  }
  const stride = count ? Math.hypot(dx, dy) / count : 0;
  const gait = stride > 0.1 ? { stride, angle: Math.atan2(-dy, -dx) } : undefined;
  gaits.set(key, gait);
  return gait;
}

function drawEllipse(context: CanvasRenderingContext2D, ellipse: ShadowEllipse) {
  const { x, y, radiusX, radiusY, opacity } = ellipse;
  context.save();
  context.translate(x, y);
  context.scale(radiusX, radiusY);
  const gradient = context.createRadialGradient(0, 0, 0, 0, 0, 1);
  gradient.addColorStop(0, `rgba(3, 9, 12, ${opacity})`);
  gradient.addColorStop(0.5, `rgba(3, 9, 12, ${opacity * 0.53})`);
  gradient.addColorStop(1, "rgba(3, 9, 12, 0)");
  context.fillStyle = gradient;
  context.beginPath();
  context.arc(0, 0, 1, 0, Math.PI * 2);
  context.fill();
  context.restore();
}

export function drawEchoContactShadow(
  context: CanvasRenderingContext2D, pose: EchoShadowPose, left: number, top: number, pixelScale: number,
) {
  context.save();
  context.translate(left, top);
  context.scale(pixelScale, pixelScale);
  drawEllipse(context, pose.ambient);
  for (const contact of pose.contacts) drawEllipse(context, contact);
  context.restore();
}
