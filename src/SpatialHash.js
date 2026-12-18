// Zero-allocation grid spatial hash for fast neighbor queries (cell size ~60 units)

export class SpatialHash {
  constructor(width, height, cellSize = 60) {
    this.cellSize = cellSize;
    this.cols = Math.ceil(width / cellSize);
    this.rows = Math.ceil(height / cellSize);
    this.buckets = new Array(this.cols * this.rows);
    for (let i = 0; i < this.buckets.length; i++) {
      this.buckets[i] = [];
    }
    this._activeBuckets = [];
  }

  clear() {
    for (let i = 0; i < this._activeBuckets.length; i++) {
      this._activeBuckets[i].length = 0;
    }
    this._activeBuckets.length = 0;
  }

  insert(entity) {
    const cx = Math.max(0, Math.min(this.cols - 1, (entity.x / this.cellSize) | 0));
    const cy = Math.max(0, Math.min(this.rows - 1, (entity.y / this.cellSize) | 0));
    const idx = cy * this.cols + cx;
    const bucket = this.buckets[idx];
    if (bucket.length === 0) {
      this._activeBuckets.push(bucket);
    }
    bucket.push(entity);
  }

  query(x, y, radius, out) {
    out.length = 0;
    const minCx = Math.max(0, ((x - radius) / this.cellSize) | 0);
    const maxCx = Math.min(this.cols - 1, ((x + radius) / this.cellSize) | 0);
    const minCy = Math.max(0, ((y - radius) / this.cellSize) | 0);
    const maxCy = Math.min(this.rows - 1, ((y + radius) / this.cellSize) | 0);

    for (let cy = minCy; cy <= maxCy; cy++) {
      const rowOffset = cy * this.cols;
      for (let cx = minCx; cx <= maxCx; cx++) {
        const bucket = this.buckets[rowOffset + cx];
        for (let i = 0; i < bucket.length; i++) {
          out.push(bucket[i]);
        }
      }
    }
    return out;
  }

  queryBox(minX, minY, maxX, maxY, out) {
    out.length = 0;
    const minCx = Math.max(0, (minX / this.cellSize) | 0);
    const maxCx = Math.min(this.cols - 1, (maxX / this.cellSize) | 0);
    const minCy = Math.max(0, (minY / this.cellSize) | 0);
    const maxCy = Math.min(this.rows - 1, (maxY / this.cellSize) | 0);

    for (let cy = minCy; cy <= maxCy; cy++) {
      const rowOffset = cy * this.cols;
      for (let cx = minCx; cx <= maxCx; cx++) {
        const bucket = this.buckets[rowOffset + cx];
        for (let i = 0; i < bucket.length; i++) {
          out.push(bucket[i]);
        }
      }
    }
    return out;
  }
}
