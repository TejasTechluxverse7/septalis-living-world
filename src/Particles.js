// Fixed-size pooled particle system (zero per-frame allocations)

export class ParticlePool {
  constructor(capacity = 450) {
    this.capacity = capacity;
    this.activeCount = 0;
    this.particles = new Array(capacity);
    for (let i = 0; i < capacity; i++) {
      this.particles[i] = {
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        life: 0,
        maxLife: 1,
        size: 2,
        endSize: 2,
        color: '#ffffff',
        alpha: 1,
        kind: 0 // 0 = circle, 1 = sparkle/diamond, 2 = wake ring
      };
    }
    this.cursor = 0;
  }

  emit(x, y, vx, vy, maxLife, size, endSize, color, alpha = 0.8, kind = 0) {
    // Find slot starting at cursor (ring buffer overwrite if full so it never allocates)
    let p = null;
    for (let i = 0; i < this.capacity; i++) {
      const idx = (this.cursor + i) % this.capacity;
      if (!this.particles[idx].active) {
        p = this.particles[idx];
        this.cursor = (idx + 1) % this.capacity;
        break;
      }
    }
    if (!p) {
      p = this.particles[this.cursor];
      this.cursor = (this.cursor + 1) % this.capacity;
    } else {
      this.activeCount++;
    }

    p.active = true;
    p.x = x;
    p.y = y;
    p.vx = vx;
    p.vy = vy;
    p.life = 0;
    p.maxLife = maxLife;
    p.size = size;
    p.endSize = endSize;
    p.color = color;
    p.alpha = alpha;
    p.kind = kind;
  }

  update(dt) {
    let count = 0;
    for (let i = 0; i < this.capacity; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      // Gentle air drag
      p.vx *= 0.985;
      p.vy *= 0.985;
      count++;
    }
    this.activeCount = count;
  }
}
