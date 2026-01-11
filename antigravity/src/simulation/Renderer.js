/**
 * ENTROPY LAB — TEMPORAL COMPRESSION
 * Canvas Renderer
 * 
 * Renders the particle system with:
 * - Soft white particles with glow
 * - Motion blur at high time compression
 * - Subtle connection lines between coherent clusters
 * - Smooth camera drift
 */

export class SimulationRenderer {
    constructor(canvas, simulation) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d', { alpha: false });
        this.simulation = simulation;

        // Rendering parameters
        this.particleRadius = 2;
        this.glowRadius = 8;
        this.connectionDistance = 40;
        this.maxConnectionAlpha = 0.08;

        // Motion blur
        this.motionBlurEnabled = true;
        this.trailAlpha = 0.15; // Lower = more blur/trails

        // Cached gradients
        this.particleGradient = null;
        this.createGradients();

        // Performance
        this.lastFrameTime = 0;
        this.frameCount = 0;
    }

    createGradients() {
        // Create radial gradient for particles
        const gradient = this.ctx.createRadialGradient(0, 0, 0, 0, 0, this.glowRadius);
        gradient.addColorStop(0, 'rgba(255, 255, 255, 0.9)');
        gradient.addColorStop(0.2, 'rgba(255, 255, 255, 0.6)');
        gradient.addColorStop(0.5, 'rgba(255, 255, 255, 0.15)');
        gradient.addColorStop(1, 'rgba(255, 255, 255, 0)');
        this.particleGradient = gradient;
    }

    resize(width, height) {
        this.canvas.width = width;
        this.canvas.height = height;
        this.createGradients();
    }

    render(timeScale = 1) {
        const ctx = this.ctx;
        const width = this.canvas.width;
        const height = this.canvas.height;
        const entities = this.simulation.getEntities();
        const state = this.simulation.getState();

        // Camera offset
        const camX = state.cameraOffset.x;
        const camY = state.cameraOffset.y;

        // Motion blur effect - fade previous frame
        // More blur at higher time scales
        const blurAmount = this.motionBlurEnabled
            ? Math.max(0.05, this.trailAlpha / Math.pow(timeScale, 0.2))
            : 1;

        if (blurAmount < 1) {
            ctx.fillStyle = `rgba(0, 0, 0, ${blurAmount})`;
            ctx.fillRect(0, 0, width, height);
        } else {
            ctx.fillStyle = '#000000';
            ctx.fillRect(0, 0, width, height);
        }

        // Draw connections between close, coherent entities
        this.drawConnections(ctx, entities, camX, camY, timeScale);

        // Draw particles
        this.drawParticles(ctx, entities, camX, camY, timeScale);

        this.frameCount++;
    }

    drawConnections(ctx, entities, camX, camY, timeScale) {
        // Only draw connections if not at extreme time compression
        if (timeScale > 100) return;

        ctx.beginPath();
        const connectionDistSq = this.connectionDistance * this.connectionDistance;
        const processed = new Set();

        for (let i = 0; i < entities.length; i++) {
            const a = entities[i];

            // Skip entities with low coherence
            if (a.coherence < 0.3) continue;

            for (let j = i + 1; j < entities.length; j++) {
                const b = entities[j];
                if (b.coherence < 0.3) continue;

                const dx = b.x - a.x;
                const dy = b.y - a.y;
                const distSq = dx * dx + dy * dy;

                if (distSq < connectionDistSq && distSq > 1) {
                    const dist = Math.sqrt(distSq);
                    const alpha = (1 - dist / this.connectionDistance) *
                        Math.min(a.coherence, b.coherence) *
                        this.maxConnectionAlpha;

                    if (alpha > 0.01) {
                        ctx.moveTo(a.x + camX, a.y + camY);
                        ctx.lineTo(b.x + camX, b.y + camY);
                    }
                }
            }
        }

        ctx.strokeStyle = `rgba(255, 255, 255, ${this.maxConnectionAlpha})`;
        ctx.lineWidth = 0.5;
        ctx.stroke();
    }

    drawParticles(ctx, entities, camX, camY, timeScale) {
        // At high time compression, particles become more ethereal
        const compressionFade = Math.max(0.6, 1 - timeScale / 2000);

        for (const entity of entities) {
            const x = entity.x + camX;
            const y = entity.y + camY;

            // Skip offscreen particles
            if (x < -20 || x > this.canvas.width + 20 ||
                y < -20 || y > this.canvas.height + 20) {
                continue;
            }

            // Particle alpha based on memory and coherence
            const baseAlpha = 0.5 + entity.memory * 0.3 + entity.coherence * 0.2;
            const alpha = baseAlpha * compressionFade;

            // Size varies slightly with local density
            const densityScale = Math.min(1.5, 1 + entity.localDensity * 0.02);
            const radius = this.particleRadius * densityScale;

            // Draw glow
            ctx.save();
            ctx.translate(x, y);
            ctx.fillStyle = this.particleGradient;
            ctx.globalAlpha = alpha * 0.4;
            ctx.scale(densityScale, densityScale);
            ctx.fillRect(-this.glowRadius, -this.glowRadius, this.glowRadius * 2, this.glowRadius * 2);
            ctx.restore();

            // Draw core particle
            ctx.beginPath();
            ctx.arc(x, y, radius, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
            ctx.fill();

            // At high time compression, add velocity streaks
            if (timeScale > 10) {
                const speed = Math.sqrt(entity.vx * entity.vx + entity.vy * entity.vy);
                if (speed > 0.5) {
                    const streakLength = Math.min(15, speed * 3 * Math.log10(timeScale));
                    const nx = -entity.vx / speed;
                    const ny = -entity.vy / speed;

                    ctx.beginPath();
                    ctx.moveTo(x, y);
                    ctx.lineTo(x + nx * streakLength, y + ny * streakLength);
                    ctx.strokeStyle = `rgba(255, 255, 255, ${alpha * 0.3})`;
                    ctx.lineWidth = 1;
                    ctx.stroke();
                }
            }
        }
    }

    // Get performance stats
    getStats() {
        return {
            frameCount: this.frameCount,
            entityCount: this.simulation.getEntities().length,
        };
    }
}
