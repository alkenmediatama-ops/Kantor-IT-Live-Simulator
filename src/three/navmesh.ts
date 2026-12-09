export interface NavColliderBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface NavBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export class OfficeNavMesh {
  private readonly minX: number;
  private readonly maxX: number;
  private readonly minZ: number;
  private readonly maxZ: number;
  private readonly cellSize = 0.5;
  private readonly cols: number;
  private readonly rows: number;
  private readonly walkable: Uint8Array;

  constructor(
    colliders: NavColliderBox[],
    agentRadius = 0.42,
    bounds: NavBounds = { minX: -9.3, maxX: 8.7, minZ: -7.8, maxZ: 7.4 }
  ) {
    this.minX = bounds.minX;
    this.maxX = bounds.maxX;
    this.minZ = bounds.minZ;
    this.maxZ = bounds.maxZ;
    this.cols = Math.round((this.maxX - this.minX) / this.cellSize);
    this.rows = Math.round((this.maxZ - this.minZ) / this.cellSize);
    this.walkable = new Uint8Array(this.cols * this.rows);

    const innerMinX = this.minX + 0.35;
    const innerMaxX = this.maxX - 0.35;
    const innerMinZ = this.minZ + 0.35;
    const innerMaxZ = this.maxZ - 0.35;

    for (let r = 0; r < this.rows; r++) {
      const z = this.cellCenterZ(r);
      for (let c = 0; c < this.cols; c++) {
        const x = this.cellCenterX(c);
        if (x < innerMinX || x > innerMaxX || z < innerMinZ || z > innerMaxZ) {
          this.walkable[r * this.cols + c] = 0;
          continue;
        }
        let blocked = false;
        for (let i = 0; i < colliders.length; i++) {
          const b = colliders[i];
          if (
            x >= b.minX - agentRadius &&
            x <= b.maxX + agentRadius &&
            z >= b.minZ - agentRadius &&
            z <= b.maxZ + agentRadius
          ) {
            blocked = true;
            break;
          }
        }
        this.walkable[r * this.cols + c] = blocked ? 0 : 1;
      }
    }
  }

  public getBounds(): NavBounds {
    return {
      minX: this.minX + 0.35,
      maxX: this.maxX - 0.35,
      minZ: this.minZ + 0.35,
      maxZ: this.maxZ - 0.35,
    };
  }

  private cellCenterX(col: number): number {
    return this.minX + (col + 0.5) * this.cellSize;
  }

  private cellCenterZ(row: number): number {
    return this.minZ + (row + 0.5) * this.cellSize;
  }

  private toCol(x: number): number {
    return Math.max(
      0,
      Math.min(this.cols - 1, Math.floor((x - this.minX) / this.cellSize))
    );
  }

  private toRow(z: number): number {
    return Math.max(
      0,
      Math.min(this.rows - 1, Math.floor((z - this.minZ) / this.cellSize))
    );
  }

  public isCellWalkable(col: number, row: number): boolean {
    if (col < 0 || col >= this.cols || row < 0 || row >= this.rows) {
      return false;
    }
    return this.walkable[row * this.cols + col] === 1;
  }

  public isWalkable(x: number, z: number): boolean {
    return this.isCellWalkable(this.toCol(x), this.toRow(z));
  }

  public nearestWalkableCell(x: number, z: number): { col: number; row: number } {
    const startCol = this.toCol(x);
    const startRow = this.toRow(z);
    if (this.isCellWalkable(startCol, startRow)) {
      return { col: startCol, row: startRow };
    }

    let bestCol = startCol;
    let bestRow = startRow;
    let bestDistSq = Infinity;

    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        if (!this.isCellWalkable(c, r)) continue;
        const dx = this.cellCenterX(c) - x;
        const dz = this.cellCenterZ(r) - z;
        const dSq = dx * dx + dz * dz;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestCol = c;
          bestRow = r;
        }
      }
    }
    return { col: bestCol, row: bestRow };
  }

  public nearestWalkable(x: number, z: number): [number, number] {
    if (this.isWalkable(x, z)) return [x, z];
    const cell = this.nearestWalkableCell(x, z);
    return [this.cellCenterX(cell.col), this.cellCenterZ(cell.row)];
  }

  private hasLineOfSight(
    x0: number,
    z0: number,
    x1: number,
    z1: number
  ): boolean {
    const dist = Math.hypot(x1 - x0, z1 - z0);
    const steps = Math.max(2, Math.ceil(dist / (this.cellSize * 0.45)));
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const px = x0 + (x1 - x0) * t;
      const pz = z0 + (z1 - z0) * t;
      if (!this.isWalkable(px, pz)) return false;
    }
    return true;
  }

  public findPath(
    startX: number,
    startZ: number,
    goalX: number,
    goalZ: number
  ): [number, number, number][] {
    const s = this.nearestWalkableCell(startX, startZ);
    const g = this.nearestWalkableCell(goalX, goalZ);

    const sx = this.isWalkable(startX, startZ)
      ? startX
      : this.cellCenterX(s.col);
    const sz = this.isWalkable(startX, startZ)
      ? startZ
      : this.cellCenterZ(s.row);
    const gx = this.isWalkable(goalX, goalZ)
      ? goalX
      : this.cellCenterX(g.col);
    const gz = this.isWalkable(goalX, goalZ)
      ? goalZ
      : this.cellCenterZ(g.row);

    if (this.hasLineOfSight(sx, sz, gx, gz)) {
      return [[gx, 0, gz]];
    }

    const total = this.cols * this.rows;
    const startIdx = s.row * this.cols + s.col;
    const goalIdx = g.row * this.cols + g.col;

    const gScore = new Float32Array(total).fill(Infinity);
    const fScore = new Float32Array(total).fill(Infinity);
    const parent = new Int32Array(total).fill(-1);
    const closed = new Uint8Array(total);
    const open: number[] = [startIdx];

    gScore[startIdx] = 0;
    fScore[startIdx] = Math.hypot(g.col - s.col, g.row - s.row);

    const dirs: [number, number, number][] = [
      [1, 0, 1],
      [-1, 0, 1],
      [0, 1, 1],
      [0, -1, 1],
      [1, 1, Math.SQRT2],
      [1, -1, Math.SQRT2],
      [-1, 1, Math.SQRT2],
      [-1, -1, Math.SQRT2],
    ];

    let found = false;
    while (open.length > 0) {
      let bestPos = 0;
      for (let i = 1; i < open.length; i++) {
        if (fScore[open[i]] < fScore[open[bestPos]]) bestPos = i;
      }
      const current = open[bestPos];
      open.splice(bestPos, 1);

      if (current === goalIdx) {
        found = true;
        break;
      }
      closed[current] = 1;

      const cc = current % this.cols;
      const cr = Math.floor(current / this.cols);

      for (let d = 0; d < dirs.length; d++) {
        const [dc, dr, cost] = dirs[d];
        const nc = cc + dc;
        const nr = cr + dr;
        if (!this.isCellWalkable(nc, nr)) continue;

        // Prevent cutting corners diagonally across blocked obstacles
        if (dc !== 0 && dr !== 0) {
          if (
            !this.isCellWalkable(cc + dc, cr) ||
            !this.isCellWalkable(cc, cr + dr)
          ) {
            continue;
          }
        }

        const nIdx = nr * this.cols + nc;
        if (closed[nIdx]) continue;

        const tentative = gScore[current] + cost;
        if (tentative < gScore[nIdx]) {
          parent[nIdx] = current;
          gScore[nIdx] = tentative;
          fScore[nIdx] =
            tentative + Math.hypot(g.col - nc, g.row - nr);
          if (!open.includes(nIdx)) {
            open.push(nIdx);
          }
        }
      }
    }

    if (!found) {
      return [[gx, 0, gz]];
    }

    const rawPoints: [number, number][] = [];
    let cur = goalIdx;
    while (cur !== -1 && cur !== startIdx) {
      const c = cur % this.cols;
      const r = Math.floor(cur / this.cols);
      rawPoints.push([this.cellCenterX(c), this.cellCenterZ(r)]);
      cur = parent[cur];
    }
    rawPoints.reverse();
    if (rawPoints.length > 0) {
      rawPoints[rawPoints.length - 1] = [gx, gz];
    } else {
      rawPoints.push([gx, gz]);
    }

    // String-pull smoothing across unobstructed floor lines
    const smoothed: [number, number, number][] = [];
    let anchorX = sx;
    let anchorZ = sz;
    let idx = 0;
    while (idx < rawPoints.length) {
      let furthest = idx;
      for (let j = rawPoints.length - 1; j > idx; j--) {
        if (
          this.hasLineOfSight(anchorX, anchorZ, rawPoints[j][0], rawPoints[j][1])
        ) {
          furthest = j;
          break;
        }
      }
      anchorX = rawPoints[furthest][0];
      anchorZ = rawPoints[furthest][1];
      smoothed.push([anchorX, 0, anchorZ]);
      idx = furthest + 1;
    }

    return smoothed;
  }

  public getWalkableCellCount(): number {
    let count = 0;
    for (let i = 0; i < this.walkable.length; i++) {
      if (this.walkable[i] === 1) count++;
    }
    return count;
  }
}
