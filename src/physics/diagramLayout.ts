export interface LabelCandidate {
  id: string;
  anchorX: number;
  anchorY: number;
  x: number;
  y: number;
  width: number;
  height: number;
  priority?: number;
}

export interface LayoutObstacle {
  x: number; // left
  y: number; // top
  width: number;
  height: number;
}

export interface ResolvedLabel {
  id: string;
  anchorX: number;
  anchorY: number;
  x: number; // center x
  y: number; // center y
  width: number;
  height: number;
  needsLeader: boolean;
}

export interface ViewportBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

const DEFAULT_BOUNDS: ViewportBounds = {
  minX: 12,
  maxX: 708,
  minY: 12,
  maxY: 388,
};

export function computeLabelBoxDimensions(
  label: string,
  subLabel?: string
): { width: number; height: number } {
  const maxChars = Math.max(label.length, subLabel ? subLabel.length : 0);
  const width = Math.max(54, Math.min(148, Math.ceil(maxChars * 6.7 + 18)));
  const height = subLabel ? 28 : 20;
  return { width, height };
}

export function rectsOverlap(
  ax: number,
  ay: number,
  aw: number,
  ah: number,
  bx: number,
  by: number,
  bw: number,
  bh: number,
  padding = 4
): boolean {
  return (
    Math.abs(ax - bx) * 2 < aw + bw + padding * 2 &&
    Math.abs(ay - by) * 2 < ah + bh + padding * 2
  );
}

function clampBoxCenter(
  cx: number,
  cy: number,
  w: number,
  h: number,
  bounds: ViewportBounds
): { x: number; y: number } {
  const halfW = w / 2;
  const halfH = h / 2;
  return {
    x: Math.max(bounds.minX + halfW, Math.min(bounds.maxX - halfW, cx)),
    y: Math.max(bounds.minY + halfH, Math.min(bounds.maxY - halfH, cy)),
  };
}

/**
 * Deterministic 2D label de-overlapping solver.
 * Separates colliding vector labels and keeps them clear of static canvas obstacles (HUD, blocks, axes).
 */
export function resolveLabelCollisions(
  candidates: LabelCandidate[],
  obstacles: LayoutObstacle[] = [],
  bounds: ViewportBounds = DEFAULT_BOUNDS
): ResolvedLabel[] {
  const nodes = candidates.map((c) => {
    const clamped = clampBoxCenter(c.x, c.y, c.width, c.height, bounds);
    return {
      ...c,
      x: clamped.x,
      y: clamped.y,
      priority: c.priority ?? 1,
    };
  });

  const iterations = 32;
  for (let iter = 0; iter < iterations; iter++) {
    // 1. Pairwise label-to-label repulsion
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const a = nodes[i];
        const b = nodes[j];
        const pad = 6;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const minSepX = (a.width + b.width) / 2 + pad;
        const minSepY = (a.height + b.height) / 2 + pad;

        if (Math.abs(dx) < minSepX && Math.abs(dy) < minSepY) {
          const overlapX = minSepX - Math.abs(dx);
          const overlapY = minSepY - Math.abs(dy);

          // Push apart along the axis with smaller penetration (tie-break vertically)
          if (overlapY <= overlapX) {
            const signY = dy === 0 ? (i % 2 === 0 ? -1 : 1) : Math.sign(dy);
            const push = overlapY * 0.55 + 0.5;
            a.y -= signY * push;
            b.y += signY * push;
          } else {
            const signX = dx === 0 ? (i % 2 === 0 ? -1 : 1) : Math.sign(dx);
            const push = overlapX * 0.55 + 0.5;
            a.x -= signX * push;
            b.x += signX * push;
          }
        }
      }
    }

    // 2. Push labels away from fixed canvas obstacles (HUD boxes, blocks, ground labels)
    for (const node of nodes) {
      for (const obs of obstacles) {
        const obsCx = obs.x + obs.width / 2;
        const obsCy = obs.y + obs.height / 2;
        const pad = 5;
        const dx = node.x - obsCx;
        const dy = node.y - obsCy;
        const minSepX = (node.width + obs.width) / 2 + pad;
        const minSepY = (node.height + obs.height) / 2 + pad;

        if (Math.abs(dx) < minSepX && Math.abs(dy) < minSepY) {
          const candidates = [
            clampBoxCenter(node.x, obsCy - minSepY - 1, node.width, node.height, bounds),
            clampBoxCenter(node.x, obsCy + minSepY + 1, node.width, node.height, bounds),
            clampBoxCenter(obsCx - minSepX - 1, node.y, node.width, node.height, bounds),
            clampBoxCenter(obsCx + minSepX + 1, node.y, node.width, node.height, bounds),
          ];
          const valid = candidates.filter(
            (pt) => !rectsOverlap(pt.x, pt.y, node.width, node.height, obsCx, obsCy, obs.width, obs.height, 2)
          );
          const pool = valid.length > 0 ? valid : candidates;
          pool.sort(
            (p1, p2) =>
              Math.hypot(p1.x - node.x, p1.y - node.y) - Math.hypot(p2.x - node.x, p2.y - node.y)
          );
          node.x = pool[0].x;
          node.y = pool[0].y;
        }
      }

      // 3. Re-clamp within viewport bounds
      const clamped = clampBoxCenter(node.x, node.y, node.width, node.height, bounds);
      node.x = clamped.x;
      node.y = clamped.y;
    }
  }

  return nodes.map((n) => {
    const distFromAnchor = Math.hypot(n.x - n.anchorX, n.y - n.anchorY);
    return {
      id: n.id,
      anchorX: n.anchorX,
      anchorY: n.anchorY,
      x: n.x,
      y: n.y,
      width: n.width,
      height: n.height,
      needsLeader: distFromAnchor > 26,
    };
  });
}
