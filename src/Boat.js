// Sea route graph (BFS multi-hop navigation) and autonomous Boats carrying passengers

import { SEA_ROUTES } from './data.js';

export class SeaNetwork {
  constructor(islandsById) {
    this.islandsById = islandsById;
    this.adj = new Map();
    for (const id of islandsById.keys()) {
      this.adj.set(id, []);
    }
    for (const r of SEA_ROUTES) {
      this.adj.get(r.a).push({ to: r.b, route: r, reverse: false });
      this.adj.get(r.b).push({ to: r.a, route: r, reverse: true });
    }
  }

  // Returns an ordered array of world waypoints [{ x, y, islandId }] from fromId to toId
  findPath(fromId, toId) {
    if (fromId === toId) return null;
    const queue = [[fromId]];
    const visited = new Set([fromId]);

    while (queue.length > 0) {
      const path = queue.shift();
      const curr = path[path.length - 1];
      if (curr === toId) {
        return this._buildWaypoints(path);
      }
      const neighbors = this.adj.get(curr) || [];
      for (const edge of neighbors) {
        if (!visited.has(edge.to)) {
          visited.add(edge.to);
          queue.push([...path, edge.to]);
        }
      }
    }
    return null;
  }

  _buildWaypoints(islandIds) {
    const pts = [];
    for (let i = 0; i < islandIds.length - 1; i++) {
      const aId = islandIds[i];
      const bId = islandIds[i + 1];
      const edge = this.adj.get(aId).find((e) => e.to === bId);
      const r = edge.route;
      const islA = this.islandsById.get(aId);
      const islB = this.islandsById.get(bId);
      const dockA = islA.docks.find((d) => d.id === (edge.reverse ? r.dockB : r.dockA)) || islA.docks[0];
      const dockB = islB.docks.find((d) => d.id === (edge.reverse ? r.dockA : r.dockB)) || islB.docks[0];

      if (i === 0) {
        pts.push({ x: dockA.moorX, y: dockA.moorY, islandId: aId, dock: dockA });
      }
      const mids = edge.reverse ? [...r.waypoints].reverse() : r.waypoints;
      for (const [wx, wy] of mids) {
        pts.push({ x: wx, y: wy, islandId: null });
      }
      pts.push({ x: dockB.moorX, y: dockB.moorY, islandId: bId, dock: dockB });
    }
    return pts;
  }
}

let nextBoatId = 1;

export class Boat {
  constructor({ fromId, toId, path, kind = 'merchant', speed = 95 }) {
    this.id = nextBoatId++;
    this.fromId = fromId;
    this.toId = toId;
    this.path = path;
    this.kind = kind; // 'merchant' | 'passenger' | 'abyssal'
    this.speed = speed;
    this.waypointIdx = 1;
    this.x = path[0].x;
    this.y = path[0].y;
    const next = path[1] || path[0];
    this.angle = Math.atan2(next.y - this.y, next.x - this.x);
    this.passengers = [];
    this.state = 'Sailing'; // 'Sailing' | 'Arrived'
    this.wakeCooldown = 0;
    this.bobPhase = Math.random() * Math.PI * 2;
  }

  board(character) {
    this.passengers.push(character);
  }

  update(dt, world) {
    if (this.state === 'Arrived') return;

    const vb = world.viewBounds;
    const onScreen = !vb || (this.x >= vb.l && this.x <= vb.r && this.y >= vb.t && this.y <= vb.b);
    if (onScreen) this.bobPhase += dt * 3.2;

    const target = this.path[this.waypointIdx];
    if (!target) {
      this.state = 'Arrived';
      return;
    }

    const dx = target.x - this.x;
    const dy = target.y - this.y;
    const dist = Math.hypot(dx, dy);

    if (dist < 14) {
      if (this.waypointIdx < this.path.length - 1) {
        this.waypointIdx++;
      } else {
        this.x = target.x;
        this.y = target.y;
        this.state = 'Arrived';
        return;
      }
    } else {
      const desiredAngle = Math.atan2(dy, dx);
      if (onScreen) {
        let diff = desiredAngle - this.angle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.angle += diff * Math.min(1, dt * 6);
      } else {
        // Off-screen boat simulated cheaply as point moving along route polyline
        this.angle = desiredAngle;
      }

      const moveDist = Math.min(dist, this.speed * dt);
      this.x += (dx / dist) * moveDist;
      this.y += (dy / dist) * moveDist;
    }

    // Keep passengers aligned with boat deck
    for (let i = 0; i < this.passengers.length; i++) {
      const p = this.passengers[i];
      const offset = (i - (this.passengers.length - 1) * 0.5) * 7;
      p.x = this.x - Math.sin(this.angle) * offset;
      p.y = this.y + Math.cos(this.angle) * offset;
    }

    // Emit boat wake particles ONLY when boat is inside viewport
    if (onScreen) {
      this.wakeCooldown -= dt;
      if (this.wakeCooldown <= 0) {
        this.wakeCooldown = 0.14;
        const sternX = this.x - Math.cos(this.angle) * 18;
        const sternY = this.y - Math.sin(this.angle) * 18;
        const col = this.kind === 'abyssal' ? '#f97316' : '#e0f2fe';
        world.particles.emit(
          sternX + (Math.random() - 0.5) * 4,
          sternY + (Math.random() - 0.5) * 4,
          -Math.cos(this.angle) * 8,
          -Math.sin(this.angle) * 8,
          1.1,
          3,
          9,
          col,
          0.45,
          2
        );
      }
    }
  }
}
