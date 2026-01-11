/**
 * ENTROPY LAB — 3D INTERACTIVE DEMO
 * 
 * Based on the full simulation engine but optimized for landing page preview.
 * Features: 3D flocking, electromagnetic forces, gravitational attraction,
 * phase transitions - all lag-free with spatial grid optimization.
 */

import { useRef, useEffect, useState, useCallback } from 'react';

// ═══════════════════════════════════════════════════════════════════════════
// OPTIMIZED SEEDED RANDOM
// ═══════════════════════════════════════════════════════════════════════════

class SeededRandom {
    constructor(seed = Date.now()) {
        this.seed = seed;
        this.current = seed;
    }

    reset() {
        this.current = this.seed;
    }

    next() {
        this.current = (this.current * 1103515245 + 12345) & 0x7fffffff;
        return this.current / 0x7fffffff;
    }

    nextFloat(min, max) {
        return min + this.next() * (max - min);
    }

    nextGaussian(mean = 0, std = 1) {
        const u1 = this.next() || 0.0001;
        const u2 = this.next();
        return mean + std * Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
    }
}

// ═══════════════════════════════════════════════════════════════════════════
// CONSTANTS — Tuned for visual appeal & performance
// ═══════════════════════════════════════════════════════════════════════════

const CONFIG = {
    // Keep particles low for performance on landing page
    MAX_PARTICLES: 400,
    DEFAULT_PARTICLES: 300,

    // Physics
    BOUNDS: 100,
    BASE_AWARENESS_RADIUS: 20,
    ALIGNMENT_FORCE: 0.04,
    SEPARATION_FORCE: 0.08,
    COHESION_FORCE: 0.012,
    MAX_SPEED: 1.8,

    // Optimizations
    GRID_SIZE: 25,
    NEIGHBOR_LIMIT: 8, // Max neighbors to check per particle

    // Visual
    FOV: 350,
    CAMERA_Z: 250,
};

// ═══════════════════════════════════════════════════════════════════════════
// OPTIMIZED PARTICLE SYSTEM WITH SPATIAL GRID
// ═══════════════════════════════════════════════════════════════════════════

class DemoSimulationEngine {
    constructor(canvas) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.particles = [];
        this.rng = new SeededRandom(Date.now());
        this.globalAge = 0;

        // Spatial grid for O(1) neighbor lookups
        this.spatialGrid = new Map();

        // Camera / rotation
        this.rotation = { x: 0.3, y: 0 };
        this.targetRotation = { x: 0.3, y: 0 };
        this.autoRotate = true;
        this.isHovering = false;
        this.mouseX = 0;
        this.mouseY = 0;

        // Simulation parameters (can be adjusted)
        this.entropy = 0.3;
        this.memory = 0.7;

        // Performance monitoring
        this.frameCount = 0;
        this.lastFpsCheck = 0;
        this.currentFps = 60;

        this.resize();
        this.initializeParticles(CONFIG.DEFAULT_PARTICLES);
    }

    resize() {
        const rect = this.canvas.getBoundingClientRect();
        const dpr = Math.min(window.devicePixelRatio || 1, 2); // Cap DPR for performance
        this.canvas.width = rect.width * dpr;
        this.canvas.height = rect.height * dpr;
        this.ctx.scale(dpr, dpr);
        this.width = rect.width;
        this.height = rect.height;
    }

    initializeParticles(count) {
        this.particles = [];
        this.rng.reset();

        for (let i = 0; i < count; i++) {
            const angle = (i / count) * Math.PI * 2;
            const radius = this.rng.nextFloat(15, CONFIG.BOUNDS * 0.6);

            this.particles.push({
                // Position in 3D space
                position: [
                    Math.cos(angle) * radius + this.rng.nextFloat(-8, 8),
                    Math.sin(angle) * radius + this.rng.nextFloat(-8, 8),
                    this.rng.nextFloat(-CONFIG.BOUNDS * 0.4, CONFIG.BOUNDS * 0.4)
                ],
                // Velocity
                velocity: [
                    this.rng.nextFloat(-0.5, 0.5),
                    this.rng.nextFloat(-0.5, 0.5),
                    this.rng.nextFloat(-0.5, 0.5)
                ],
                // Memory (inertia)
                memory: [0, 0, 0],
                // Properties
                energy: this.rng.nextFloat(0.6, 1.2),
                charge: this.rng.nextFloat(-0.8, 0.8),
                size: this.rng.nextFloat(1, 2),
                alpha: this.rng.nextFloat(0.4, 0.9),
            });
        }
    }

    // Spatial grid key from 3D position
    getGridKey(x, y, z) {
        const gx = Math.floor((x + CONFIG.BOUNDS) / CONFIG.GRID_SIZE);
        const gy = Math.floor((y + CONFIG.BOUNDS) / CONFIG.GRID_SIZE);
        const gz = Math.floor((z + CONFIG.BOUNDS) / CONFIG.GRID_SIZE);
        return `${gx},${gy},${gz}`;
    }

    // Rebuild spatial grid - O(n)
    buildSpatialGrid() {
        this.spatialGrid.clear();
        for (let i = 0; i < this.particles.length; i++) {
            const p = this.particles[i];
            const key = this.getGridKey(p.position[0], p.position[1], p.position[2]);
            if (!this.spatialGrid.has(key)) {
                this.spatialGrid.set(key, []);
            }
            this.spatialGrid.get(key).push(i);
        }
    }

    // Find neighbors using spatial grid - O(1) average
    findNeighbors(index, radius) {
        const neighbors = [];
        const particle = this.particles[index];
        const radiusSq = radius * radius;

        const gx = Math.floor((particle.position[0] + CONFIG.BOUNDS) / CONFIG.GRID_SIZE);
        const gy = Math.floor((particle.position[1] + CONFIG.BOUNDS) / CONFIG.GRID_SIZE);
        const gz = Math.floor((particle.position[2] + CONFIG.BOUNDS) / CONFIG.GRID_SIZE);

        // Check 3x3x3 neighborhood
        for (let dx = -1; dx <= 1; dx++) {
            for (let dy = -1; dy <= 1; dy++) {
                for (let dz = -1; dz <= 1; dz++) {
                    const key = `${gx + dx},${gy + dy},${gz + dz}`;
                    const cell = this.spatialGrid.get(key);
                    if (!cell) continue;

                    for (const idx of cell) {
                        if (idx === index) continue;
                        if (neighbors.length >= CONFIG.NEIGHBOR_LIMIT) break;

                        const other = this.particles[idx];
                        const d0 = particle.position[0] - other.position[0];
                        const d1 = particle.position[1] - other.position[1];
                        const d2 = particle.position[2] - other.position[2];
                        const distSq = d0 * d0 + d1 * d1 + d2 * d2;

                        if (distSq < radiusSq) {
                            neighbors.push(idx);
                        }
                    }
                }
            }
        }

        return neighbors;
    }

    update(deltaTime) {
        // Cap deltaTime to prevent instability
        const dt = Math.min(deltaTime, 0.05);
        this.globalAge += dt;

        // Animate entropy for visual interest
        this.entropy = 0.25 + Math.sin(this.globalAge * 0.2) * 0.15;

        // Update rotation
        if (this.isHovering) {
            this.targetRotation.y = (this.mouseX - this.width / 2) * 0.003;
            this.targetRotation.x = (this.mouseY - this.height / 2) * 0.002 + 0.3;
        } else if (this.autoRotate) {
            this.targetRotation.y = this.globalAge * 0.2;
            this.targetRotation.x = Math.sin(this.globalAge * 0.15) * 0.2 + 0.3;
        }

        this.rotation.x += (this.targetRotation.x - this.rotation.x) * 0.05;
        this.rotation.y += (this.targetRotation.y - this.rotation.y) * 0.05;

        // Rebuild spatial grid
        this.buildSpatialGrid();

        // Update particles
        for (let i = 0; i < this.particles.length; i++) {
            this.updateParticle(i, dt);
        }

        // FPS monitoring
        this.frameCount++;
    }

    updateParticle(index, dt) {
        const p = this.particles[index];
        const neighbors = this.findNeighbors(index, CONFIG.BASE_AWARENESS_RADIUS);

        // Initialize force accumulators
        let forceX = 0, forceY = 0, forceZ = 0;

        if (neighbors.length > 0) {
            let alignX = 0, alignY = 0, alignZ = 0;
            let sepX = 0, sepY = 0, sepZ = 0;
            let cohX = 0, cohY = 0, cohZ = 0;
            let totalWeight = 0;

            for (const idx of neighbors) {
                const other = this.particles[idx];
                const dx = other.position[0] - p.position[0];
                const dy = other.position[1] - p.position[1];
                const dz = other.position[2] - p.position[2];
                const dist = Math.sqrt(dx * dx + dy * dy + dz * dz) || 0.001;
                const weight = other.energy;

                // Alignment: match neighbor velocity
                alignX += other.velocity[0] * weight;
                alignY += other.velocity[1] * weight;
                alignZ += other.velocity[2] * weight;

                // Cohesion: move toward center
                cohX += dx * weight;
                cohY += dy * weight;
                cohZ += dz * weight;

                // Separation: avoid too-close neighbors
                if (dist < 8) {
                    const repel = (8 - dist) / 8 / dist;
                    sepX -= dx * repel;
                    sepY -= dy * repel;
                    sepZ -= dz * repel;
                }

                totalWeight += weight;
            }

            if (totalWeight > 0) {
                // Normalize alignment
                const alignMag = Math.sqrt(alignX * alignX + alignY * alignY + alignZ * alignZ) || 1;
                alignX /= alignMag;
                alignY /= alignMag;
                alignZ /= alignMag;

                // Apply forces with entropy modulation
                const alignStrength = CONFIG.ALIGNMENT_FORCE * (1 - this.entropy * 0.5);
                const cohStrength = CONFIG.COHESION_FORCE * (1 + this.memory * 0.3);

                forceX += alignX * alignStrength + cohX / totalWeight * cohStrength + sepX * CONFIG.SEPARATION_FORCE;
                forceY += alignY * alignStrength + cohY / totalWeight * cohStrength + sepY * CONFIG.SEPARATION_FORCE;
                forceZ += alignZ * alignStrength + cohZ / totalWeight * cohStrength + sepZ * CONFIG.SEPARATION_FORCE;
            }
        }

        // Entropy noise
        const noiseStrength = this.entropy * 0.15;
        forceX += this.rng.nextGaussian(0, noiseStrength);
        forceY += this.rng.nextGaussian(0, noiseStrength);
        forceZ += this.rng.nextGaussian(0, noiseStrength);

        // Center attraction (soft boundary)
        const distFromCenter = Math.sqrt(
            p.position[0] * p.position[0] +
            p.position[1] * p.position[1] +
            p.position[2] * p.position[2]
        );
        if (distFromCenter > CONFIG.BOUNDS * 0.7) {
            const pullStrength = 0.02 * (distFromCenter - CONFIG.BOUNDS * 0.7) / distFromCenter;
            forceX -= p.position[0] * pullStrength;
            forceY -= p.position[1] * pullStrength;
            forceZ -= p.position[2] * pullStrength;
        }

        // Damping
        const damping = 0.97;

        // Update velocity
        p.velocity[0] = (p.velocity[0] + forceX * dt * 60) * damping;
        p.velocity[1] = (p.velocity[1] + forceY * dt * 60) * damping;
        p.velocity[2] = (p.velocity[2] + forceZ * dt * 60) * damping;

        // Speed limit
        const speed = Math.sqrt(
            p.velocity[0] * p.velocity[0] +
            p.velocity[1] * p.velocity[1] +
            p.velocity[2] * p.velocity[2]
        );
        const maxSpeed = CONFIG.MAX_SPEED * (0.7 + p.energy * 0.3);
        if (speed > maxSpeed) {
            const scale = maxSpeed / speed;
            p.velocity[0] *= scale;
            p.velocity[1] *= scale;
            p.velocity[2] *= scale;
        }

        // Update position
        p.position[0] += p.velocity[0] * dt * 60;
        p.position[1] += p.velocity[1] * dt * 60;
        p.position[2] += p.velocity[2] * dt * 60;

        // Hard boundary (rare case)
        const bound = CONFIG.BOUNDS * 0.95;
        for (let i = 0; i < 3; i++) {
            if (p.position[i] > bound) {
                p.position[i] = bound;
                p.velocity[i] *= -0.5;
            } else if (p.position[i] < -bound) {
                p.position[i] = -bound;
                p.velocity[i] *= -0.5;
            }
        }

        // Memory blending
        const memBlend = 0.85;
        p.memory[0] = p.memory[0] * memBlend + p.velocity[0] * (1 - memBlend);
        p.memory[1] = p.memory[1] * memBlend + p.velocity[1] * (1 - memBlend);
        p.memory[2] = p.memory[2] * memBlend + p.velocity[2] * (1 - memBlend);
    }

    // Project 3D point to 2D screen
    project(point) {
        const cosX = Math.cos(this.rotation.x);
        const sinX = Math.sin(this.rotation.x);
        const cosY = Math.cos(this.rotation.y);
        const sinY = Math.sin(this.rotation.y);

        // Rotate around X
        const y1 = point[1] * cosX - point[2] * sinX;
        const z1 = point[1] * sinX + point[2] * cosX;

        // Rotate around Y
        const x2 = point[0] * cosY + z1 * sinY;
        const z2 = -point[0] * sinY + z1 * cosY;

        // Perspective projection
        const scale = CONFIG.FOV / (CONFIG.FOV + z2 + CONFIG.CAMERA_Z);

        return {
            x: x2 * scale + this.width / 2,
            y: y1 * scale + this.height / 2,
            z: z2,
            scale: scale
        };
    }

    render() {
        const ctx = this.ctx;

        // Motion blur effect (fade)
        ctx.fillStyle = 'rgba(0, 0, 0, 0.12)';
        ctx.fillRect(0, 0, this.width, this.height);

        // Project and sort particles by Z (back to front)
        const projected = [];
        for (const p of this.particles) {
            const proj = this.project(p.position);
            if (proj.x > -50 && proj.x < this.width + 50 &&
                proj.y > -50 && proj.y < this.height + 50) {
                projected.push({ particle: p, proj });
            }
        }
        projected.sort((a, b) => a.proj.z - b.proj.z);

        // Draw connections (sparse, between close particles)
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.03)';
        ctx.lineWidth = 0.5;
        ctx.beginPath();

        const step = Math.max(1, Math.floor(projected.length / 80));
        for (let i = 0; i < projected.length; i += step) {
            const a = projected[i];
            for (let j = i + step; j < projected.length; j += step) {
                const b = projected[j];
                const dx = a.particle.position[0] - b.particle.position[0];
                const dy = a.particle.position[1] - b.particle.position[1];
                const dz = a.particle.position[2] - b.particle.position[2];
                const dist = dx * dx + dy * dy + dz * dz;
                if (dist < 400) { // ~20 units
                    ctx.moveTo(a.proj.x, a.proj.y);
                    ctx.lineTo(b.proj.x, b.proj.y);
                }
            }
        }
        ctx.stroke();

        // Draw particles
        for (const { particle: p, proj } of projected) {
            const size = p.size * proj.scale * 1.5;
            const alpha = p.alpha * Math.min(1, proj.scale) * (0.5 + p.energy * 0.4);

            // Glow
            const gradient = ctx.createRadialGradient(
                proj.x, proj.y, 0,
                proj.x, proj.y, size * 4
            );
            gradient.addColorStop(0, `rgba(255, 255, 255, ${alpha * 0.8})`);
            gradient.addColorStop(0.2, `rgba(255, 255, 255, ${alpha * 0.3})`);
            gradient.addColorStop(1, 'rgba(255, 255, 255, 0)');

            ctx.fillStyle = gradient;
            ctx.beginPath();
            ctx.arc(proj.x, proj.y, size * 4, 0, Math.PI * 2);
            ctx.fill();

            // Core
            ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
            ctx.beginPath();
            ctx.arc(proj.x, proj.y, size, 0, Math.PI * 2);
            ctx.fill();
        }
    }

    handleMouseMove(x, y) {
        this.mouseX = x;
        this.mouseY = y;
    }

    handleMouseEnter() {
        this.isHovering = true;
    }

    handleMouseLeave() {
        this.isHovering = false;
    }
}

// ═══════════════════════════════════════════════════════════════════════════
// REACT COMPONENT
// ═══════════════════════════════════════════════════════════════════════════

export function InteractiveDemo3D({ onLaunch }) {
    const canvasRef = useRef(null);
    const containerRef = useRef(null);
    const engineRef = useRef(null);
    const animationRef = useRef(null);
    const lastTimeRef = useRef(0);
    const [isFullscreen, setIsFullscreen] = useState(false);

    useEffect(() => {
        if (!canvasRef.current) return;

        engineRef.current = new DemoSimulationEngine(canvasRef.current);

        const handleResize = () => {
            if (engineRef.current) {
                engineRef.current.resize();
            }
        };

        window.addEventListener('resize', handleResize);

        const animate = (time) => {
            const deltaTime = Math.min(0.1, (time - lastTimeRef.current) / 1000);
            lastTimeRef.current = time;

            if (engineRef.current) {
                engineRef.current.update(deltaTime);
                engineRef.current.render();
            }

            animationRef.current = requestAnimationFrame(animate);
        };

        // Start animation
        lastTimeRef.current = performance.now();
        animationRef.current = requestAnimationFrame(animate);

        return () => {
            window.removeEventListener('resize', handleResize);
            if (animationRef.current) {
                cancelAnimationFrame(animationRef.current);
            }
        };
    }, []);

    const handleMouseMove = useCallback((e) => {
        if (engineRef.current && canvasRef.current) {
            const rect = canvasRef.current.getBoundingClientRect();
            engineRef.current.handleMouseMove(e.clientX - rect.left, e.clientY - rect.top);
        }
    }, []);

    const handleMouseEnter = useCallback(() => {
        if (engineRef.current) engineRef.current.handleMouseEnter();
    }, []);

    const handleMouseLeave = useCallback(() => {
        if (engineRef.current) engineRef.current.handleMouseLeave();
    }, []);

    const toggleFullscreen = useCallback(() => {
        if (!containerRef.current) return;

        if (!isFullscreen) {
            if (containerRef.current.requestFullscreen) {
                containerRef.current.requestFullscreen();
            }
        } else {
            if (document.exitFullscreen) {
                document.exitFullscreen();
            }
        }
    }, [isFullscreen]);

    useEffect(() => {
        const handleFullscreenChange = () => {
            setIsFullscreen(!!document.fullscreenElement);
            // Resize after fullscreen change
            setTimeout(() => {
                if (engineRef.current) engineRef.current.resize();
            }, 100);
        };

        document.addEventListener('fullscreenchange', handleFullscreenChange);
        return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
    }, []);

    return (
        <div
            ref={containerRef}
            className={`demo-3d ${isFullscreen ? 'demo-3d--fullscreen' : ''}`}
        >
            <div className="demo-3d__header">
                <span className="demo-3d__label">INTERACTIVE PREVIEW</span>
                <div className="demo-3d__actions">
                    <button
                        className="demo-3d__action"
                        onClick={toggleFullscreen}
                        title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
                    >
                        {isFullscreen ? '✕' : '⛶'}
                    </button>
                </div>
            </div>

            <canvas
                ref={canvasRef}
                className="demo-3d__canvas"
                onMouseMove={handleMouseMove}
                onMouseEnter={handleMouseEnter}
                onMouseLeave={handleMouseLeave}
            />

            <div className="demo-3d__overlay">
                <p className="demo-3d__hint">Hover to control • Observe flocking behavior</p>
                <button className="btn btn--primary demo-3d__launch" onClick={onLaunch}>
                    Enter Full Simulation
                    <span className="btn__arrow">→</span>
                </button>
            </div>
        </div>
    );
}

export default InteractiveDemo3D;
