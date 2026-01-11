/**
 * ENTROPY LAB — TEMPORAL COMPRESSION
 * Core Simulation Engine
 * 
 * A deterministic particle system where thousands of entities follow
 * local rules (alignment, separation, attraction) under the influence
 * of entropy and time compression.
 */

// Seeded random number generator for deterministic simulation
class SeededRandom {
  constructor(seed = 12345) {
    this.seed = seed;
    this.current = seed;
  }

  reset() {
    this.current = this.seed;
  }

  setSeed(seed) {
    this.seed = seed;
    this.current = seed;
  }

  // Mulberry32 algorithm
  next() {
    let t = (this.current += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  range(min, max) {
    return min + this.next() * (max - min);
  }

  gaussian() {
    const u1 = this.next();
    const u2 = this.next();
    return Math.sqrt(-2 * Math.log(u1 || 0.0001)) * Math.cos(2 * Math.PI * u2);
  }
}

// Spatial hash grid for efficient neighbor queries
class SpatialGrid {
  constructor(width, height, cellSize) {
    this.width = width;
    this.height = height;
    this.cellSize = cellSize;
    this.cols = Math.ceil(width / cellSize);
    this.rows = Math.ceil(height / cellSize);
    this.cells = new Map();
  }

  clear() {
    this.cells.clear();
  }

  getKey(x, y) {
    const col = Math.floor(x / this.cellSize);
    const row = Math.floor(y / this.cellSize);
    return `${col},${row}`;
  }

  insert(entity) {
    const key = this.getKey(entity.x, entity.y);
    if (!this.cells.has(key)) {
      this.cells.set(key, []);
    }
    this.cells.get(key).push(entity);
  }

  getNeighbors(x, y, radius) {
    const neighbors = [];
    const cellRadius = Math.ceil(radius / this.cellSize);
    const centerCol = Math.floor(x / this.cellSize);
    const centerRow = Math.floor(y / this.cellSize);

    for (let dc = -cellRadius; dc <= cellRadius; dc++) {
      for (let dr = -cellRadius; dr <= cellRadius; dr++) {
        const key = `${centerCol + dc},${centerRow + dr}`;
        const cell = this.cells.get(key);
        if (cell) {
          neighbors.push(...cell);
        }
      }
    }
    return neighbors;
  }
}

// Single particle entity
class Entity {
  constructor(x, y, rng) {
    this.x = x;
    this.y = y;
    this.vx = rng.gaussian() * 0.5;
    this.vy = rng.gaussian() * 0.5;
    this.age = 0;
    this.memory = 1.0; // Memory strength (1 = full, 0 = none)
    this.prevVx = this.vx;
    this.prevVy = this.vy;
    this.coherence = 0; // How aligned with neighbors
    this.localDensity = 0;
    this.birthTime = 0;
  }

  reset(x, y, rng, globalAge) {
    this.x = x;
    this.y = y;
    this.vx = rng.gaussian() * 0.5;
    this.vy = rng.gaussian() * 0.5;
    this.age = 0;
    this.memory = 1.0;
    this.prevVx = this.vx;
    this.prevVy = this.vy;
    this.coherence = 0;
    this.localDensity = 0;
    this.birthTime = globalAge;
  }
}

// System state detection
const SYSTEM_STATES = {
  FORMATION: 'FORMATION',
  STABLE: 'STABLE',
  METASTABLE: 'METASTABLE',
  DECAY: 'DECAY',
  COLLAPSE: 'COLLAPSE',
};

// History snapshot for time scrubbing
class HistorySnapshot {
  constructor(entities, globalAge) {
    this.positions = entities.map((e) => ({ x: e.x, y: e.y }));
    this.velocities = entities.map((e) => ({ vx: e.vx, vy: e.vy }));
    this.memories = entities.map((e) => e.memory);
    this.ages = entities.map((e) => e.age);
    this.globalAge = globalAge;
  }

  restore(entities) {
    for (let i = 0; i < entities.length && i < this.positions.length; i++) {
      entities[i].x = this.positions[i].x;
      entities[i].y = this.positions[i].y;
      entities[i].vx = this.velocities[i].vx;
      entities[i].vy = this.velocities[i].vy;
      entities[i].memory = this.memories[i];
      entities[i].age = this.ages[i];
    }
  }
}

// Main simulation class
export class EntropySimulation {
  constructor(config = {}) {
    // Canvas dimensions
    this.width = config.width || window.innerWidth;
    this.height = config.height || window.innerHeight;

    // Simulation parameters
    this.seed = config.seed || Date.now();
    this.rng = new SeededRandom(this.seed);

    // Population
    this.entityCount = config.entityCount || 2000;
    this.entities = [];

    // Spatial optimization
    this.grid = new SpatialGrid(this.width, this.height, 50);

    // Global parameters
    this.entropy = 0.35; // 0 = pure order, 1 = pure chaos
    this.memoryStrength = 0.7; // How strongly entities remember their direction
    this.timeScale = 1; // Time compression factor
    this.density = 1.0; // Density multiplier

    // Simulation state
    this.globalAge = 0; // Accumulated simulated time (in simulation units)
    this.paused = false;
    this.systemState = SYSTEM_STATES.FORMATION;

    // State tracking for detection
    this.avgCoherence = 0;
    this.avgVelocity = 0;
    this.stateHistory = [];

    // History for time scrubbing
    this.history = [];
    this.maxHistoryLength = 600; // ~10 seconds at 60fps, higher timeScale = more simulated time
    this.historyIndex = -1;
    this.scrubbing = false;

    // Derived parameters (affected by time compression)
    this.baseSpeed = 1.5;
    this.perceptionRadius = 60;
    this.separationRadius = 25;
    this.attractionStrength = 0.03;
    this.alignmentStrength = 0.05;
    this.separationStrength = 0.08;

    // Camera drift
    this.cameraOffsetX = 0;
    this.cameraOffsetY = 0;
    this.cameraTargetX = 0;
    this.cameraTargetY = 0;

    // Initialize
    this.initializeEntities();
    this.saveSnapshot();
  }

  initializeEntities() {
    this.entities = [];
    this.rng.reset();

    const count = Math.floor(this.entityCount * this.density);
    const centerX = this.width / 2;
    const centerY = this.height / 2;
    const spawnRadius = Math.min(this.width, this.height) * 0.35;

    for (let i = 0; i < count; i++) {
      // Spawn in a circular pattern with some gaussian distribution
      const angle = this.rng.next() * Math.PI * 2;
      const distance = Math.abs(this.rng.gaussian()) * spawnRadius * 0.5;
      const x = centerX + Math.cos(angle) * distance;
      const y = centerY + Math.sin(angle) * distance;

      const entity = new Entity(x, y, this.rng);
      entity.birthTime = this.globalAge;
      this.entities.push(entity);
    }
  }

  resize(width, height) {
    const scaleX = width / this.width;
    const scaleY = height / this.height;

    this.width = width;
    this.height = height;
    this.grid = new SpatialGrid(width, height, 50);

    // Scale entity positions
    for (const entity of this.entities) {
      entity.x *= scaleX;
      entity.y *= scaleY;
    }
  }

  setEntropy(value) {
    this.entropy = Math.max(0, Math.min(1, value));
  }

  setMemory(value) {
    this.memoryStrength = Math.max(0, Math.min(1, value));
  }

  setTimeScale(value) {
    this.timeScale = Math.max(1, Math.min(1000, value));
  }

  setDensity(value) {
    const oldDensity = this.density;
    this.density = Math.max(0.1, Math.min(2, value));

    if (Math.abs(this.density - oldDensity) > 0.05) {
      this.adjustEntityCount();
    }
  }

  adjustEntityCount() {
    const targetCount = Math.floor(this.entityCount * this.density);
    const currentCount = this.entities.length;

    if (targetCount > currentCount) {
      // Add entities
      for (let i = currentCount; i < targetCount; i++) {
        const x = this.rng.range(0, this.width);
        const y = this.rng.range(0, this.height);
        const entity = new Entity(x, y, this.rng);
        entity.birthTime = this.globalAge;
        this.entities.push(entity);
      }
    } else if (targetCount < currentCount) {
      // Remove entities (oldest first conceptually, but we'll just trim)
      this.entities.length = targetCount;
    }
  }

  pause() {
    this.paused = true;
  }

  resume() {
    this.paused = false;
  }

  togglePause() {
    this.paused = !this.paused;
    return this.paused;
  }

  // Time scrubbing
  scrubTo(normalizedPosition) {
    if (this.history.length === 0) return;

    this.scrubbing = true;
    const targetIndex = Math.floor(normalizedPosition * (this.history.length - 1));
    this.historyIndex = Math.max(0, Math.min(this.history.length - 1, targetIndex));

    const snapshot = this.history[this.historyIndex];
    if (snapshot) {
      snapshot.restore(this.entities);
      this.globalAge = snapshot.globalAge;
    }
  }

  endScrub() {
    this.scrubbing = false;
    this.historyIndex = -1;
  }

  saveSnapshot() {
    if (this.scrubbing) return;

    const snapshot = new HistorySnapshot(this.entities, this.globalAge);
    this.history.push(snapshot);

    // Limit history length
    if (this.history.length > this.maxHistoryLength) {
      this.history.shift();
    }
  }

  getTimelinePosition() {
    if (this.historyIndex >= 0) {
      return this.historyIndex / Math.max(1, this.history.length - 1);
    }
    return 1;
  }

  update(deltaTime) {
    if (this.paused || this.scrubbing) return;

    // Apply time compression
    const effectiveDelta = deltaTime * this.timeScale;

    // Update global age (in simulated years, scaled for dramatic effect)
    // 1 second of real time at 1x = 0.1 years
    // At 1000x = 100 years per second
    this.globalAge += effectiveDelta * 0.1;

    // Rebuild spatial grid
    this.grid.clear();
    for (const entity of this.entities) {
      this.grid.insert(entity);
    }

    // Calculate time-compression effects
    const instabilityFactor = Math.pow(this.timeScale, 0.3);
    const memoryDecayRate = 0.001 * this.timeScale;

    // Update each entity
    let totalCoherence = 0;
    let totalVelocity = 0;

    for (const entity of this.entities) {
      // Get neighbors
      const neighbors = this.grid.getNeighbors(
        entity.x,
        entity.y,
        this.perceptionRadius
      );

      // Calculate local forces
      let alignX = 0,
        alignY = 0;
      let separateX = 0,
        separateY = 0;
      let attractX = 0,
        attractY = 0;
      let alignCount = 0;
      let localDensity = 0;

      for (const other of neighbors) {
        if (other === entity) continue;

        const dx = other.x - entity.x;
        const dy = other.y - entity.y;
        const distSq = dx * dx + dy * dy;

        if (distSq < 1) continue;

        const dist = Math.sqrt(distSq);

        if (dist < this.perceptionRadius) {
          // Alignment - match neighbor velocity
          alignX += other.vx;
          alignY += other.vy;
          alignCount++;

          // Attraction - move toward center of neighbors
          attractX += dx;
          attractY += dy;

          // Separation - avoid close neighbors
          if (dist < this.separationRadius) {
            const repelStrength = 1 - dist / this.separationRadius;
            separateX -= (dx / dist) * repelStrength;
            separateY -= (dy / dist) * repelStrength;
          }

          localDensity++;
        }
      }

      entity.localDensity = localDensity;

      // Normalize and apply forces
      let forceX = 0,
        forceY = 0;

      if (alignCount > 0) {
        alignX /= alignCount;
        alignY /= alignCount;
        const alignStrength = this.alignmentStrength * (1 - this.entropy * 0.7);
        forceX += alignX * alignStrength;
        forceY += alignY * alignStrength;

        attractX /= alignCount;
        attractY /= alignCount;
        const mag = Math.sqrt(attractX * attractX + attractY * attractY);
        if (mag > 0) {
          forceX +=
            (attractX / mag) * this.attractionStrength * (1 - this.entropy);
          forceY +=
            (attractY / mag) * this.attractionStrength * (1 - this.entropy);
        }
      }

      // Separation force (stronger at high entropy for chaos)
      forceX += separateX * this.separationStrength * (1 + this.entropy * 0.5);
      forceY += separateY * this.separationStrength * (1 + this.entropy * 0.5);

      // Entropy-based random drift
      const noiseScale = this.entropy * 0.1 * instabilityFactor;
      forceX += (this.rng.next() - 0.5) * noiseScale;
      forceY += (this.rng.next() - 0.5) * noiseScale;

      // Memory effect - entities remember their previous direction
      const memoryInfluence = entity.memory * this.memoryStrength;
      forceX = forceX * (1 - memoryInfluence) + entity.prevVx * memoryInfluence * 0.1;
      forceY = forceY * (1 - memoryInfluence) + entity.prevVy * memoryInfluence * 0.1;

      // Save current velocity for memory
      entity.prevVx = entity.vx;
      entity.prevVy = entity.vy;

      // Apply forces
      entity.vx += forceX * effectiveDelta;
      entity.vy += forceY * effectiveDelta;

      // Limit speed
      const speed = Math.sqrt(entity.vx * entity.vx + entity.vy * entity.vy);
      const maxSpeed = this.baseSpeed * (1 + this.entropy * 0.5);
      if (speed > maxSpeed) {
        entity.vx = (entity.vx / speed) * maxSpeed;
        entity.vy = (entity.vy / speed) * maxSpeed;
      }

      // Update position
      entity.x += entity.vx * effectiveDelta;
      entity.y += entity.vy * effectiveDelta;

      // Soft boundary wrapping
      const margin = 50;
      if (entity.x < -margin) entity.x = this.width + margin;
      if (entity.x > this.width + margin) entity.x = -margin;
      if (entity.y < -margin) entity.y = this.height + margin;
      if (entity.y > this.height + margin) entity.y = -margin;

      // Age and memory decay
      entity.age += effectiveDelta;
      entity.memory = Math.max(0, entity.memory - memoryDecayRate * effectiveDelta);

      // Calculate coherence (how aligned with neighbors)
      if (alignCount > 0 && speed > 0.1) {
        const avgNeighborVel = Math.sqrt(alignX * alignX + alignY * alignY);
        entity.coherence = Math.min(1, (entity.vx * alignX + entity.vy * alignY) / (speed * avgNeighborVel + 0.01));
      } else {
        entity.coherence = 0;
      }

      totalCoherence += Math.abs(entity.coherence);
      totalVelocity += speed;
    }

    // Update global metrics
    const entityCount = this.entities.length;
    this.avgCoherence = totalCoherence / entityCount;
    this.avgVelocity = totalVelocity / entityCount;

    // Detect system state
    this.detectSystemState();

    // Update camera drift (subtle)
    this.updateCameraDrift(effectiveDelta);

    // Save history snapshot periodically
    if (Math.floor(this.globalAge * 10) % Math.max(1, Math.floor(10 / this.timeScale)) === 0) {
      this.saveSnapshot();
    }
  }

  detectSystemState() {
    // Push current metrics to history
    this.stateHistory.push({
      coherence: this.avgCoherence,
      velocity: this.avgVelocity,
      time: this.globalAge,
    });

    // Keep only recent history
    if (this.stateHistory.length > 60) {
      this.stateHistory.shift();
    }

    if (this.stateHistory.length < 10) {
      this.systemState = SYSTEM_STATES.FORMATION;
      return;
    }

    // Calculate trends
    const recent = this.stateHistory.slice(-10);
    const older = this.stateHistory.slice(-30, -10);

    const recentCoherence = recent.reduce((s, h) => s + h.coherence, 0) / recent.length;
    const recentVelocity = recent.reduce((s, h) => s + h.velocity, 0) / recent.length;

    let olderCoherence = recentCoherence;
    let olderVelocity = recentVelocity;
    if (older.length > 0) {
      olderCoherence = older.reduce((s, h) => s + h.coherence, 0) / older.length;
      olderVelocity = older.reduce((s, h) => s + h.velocity, 0) / older.length;
    }

    const coherenceTrend = recentCoherence - olderCoherence;
    const velocityChange = Math.abs(recentVelocity - olderVelocity);

    // State detection logic
    if (recentCoherence > 0.5 && coherenceTrend > 0.02) {
      this.systemState = SYSTEM_STATES.FORMATION;
    } else if (recentCoherence > 0.6 && Math.abs(coherenceTrend) < 0.01) {
      this.systemState = SYSTEM_STATES.STABLE;
    } else if (recentCoherence > 0.4 && Math.abs(coherenceTrend) < 0.02) {
      this.systemState = SYSTEM_STATES.METASTABLE;
    } else if (coherenceTrend < -0.02 && recentCoherence > 0.2) {
      this.systemState = SYSTEM_STATES.DECAY;
    } else if (recentCoherence < 0.2 || (velocityChange > 0.3 && this.entropy > 0.6)) {
      this.systemState = SYSTEM_STATES.COLLAPSE;
    }
  }

  updateCameraDrift(delta) {
    // Gentle camera drift
    const driftSpeed = 0.0001;
    const driftScale = 20;

    this.cameraTargetX = Math.sin(this.globalAge * driftSpeed * 2) * driftScale;
    this.cameraTargetY = Math.cos(this.globalAge * driftSpeed * 1.5) * driftScale;

    // Smooth interpolation
    this.cameraOffsetX += (this.cameraTargetX - this.cameraOffsetX) * 0.01 * delta;
    this.cameraOffsetY += (this.cameraTargetY - this.cameraOffsetY) * 0.01 * delta;
  }

  getState() {
    return {
      globalAge: this.globalAge,
      systemState: this.systemState,
      avgCoherence: this.avgCoherence,
      avgVelocity: this.avgVelocity,
      entityCount: this.entities.length,
      paused: this.paused,
      timelinePosition: this.getTimelinePosition(),
      cameraOffset: {
        x: this.cameraOffsetX,
        y: this.cameraOffsetY,
      },
    };
  }

  getEntities() {
    return this.entities;
  }
}

export { SYSTEM_STATES };
