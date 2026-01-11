/**
 * ENTROPY PREVIEW — Whiteout Edition
 * 
 * 10-second lifecycle: Assembly → Locked → Resonance → Shatter → Entropy
 */

import { useRef, useEffect, useState } from 'react';

// ═══════════════════════════════════════════════════════════════════════════
// PARTICLE ENGINE
// ═══════════════════════════════════════════════════════════════════════════

function EntropyCanvas({ onStateChange }) {
    const canvasRef = useRef(null);
    const flashRef = useRef(null);

    useEffect(() => {
        const canvas = canvasRef.current;
        const flash = flashRef.current;
        if (!canvas || !flash) return;

        const ctx = canvas.getContext('2d', { alpha: false });
        let animationId;
        let width, height, cx, cy;

        const GRID_SIZE = 50;

        class Particle {
            constructor(x, y, isAnchor = false) {
                this.x = x;
                this.y = y;
                this.tx = x;
                this.ty = y;
                this.vx = 0;
                this.vy = 0;
                this.isAnchor = isAnchor;
                this.radius = isAnchor ? 1.5 : 1;
                this.mass = isAnchor ? 2 : 1;
            }

            update(heat, state) {
                // 1. Structural Pull (Strength varies by state)
                if (state < 3) {
                    const dx = this.tx - this.x;
                    const dy = this.ty - this.y;
                    const force = (state === 0 ? 0.25 : 0.1) * (1 - heat * 0.4);
                    this.vx += dx * force;
                    this.vy += dy * force;

                    // Resonance vibration before shatter
                    if (state === 2) {
                        this.vx += (Math.random() - 0.5) * heat * 12;
                        this.vy += (Math.random() - 0.5) * heat * 12;
                    }
                }

                // 2. Entropy / Thermal Motion
                if (state >= 2) {
                    const chaos = heat * 1.8;
                    this.vx += (Math.random() - 0.5) * chaos;
                    this.vy += (Math.random() - 0.5) * chaos;
                }

                this.x += this.vx;
                this.y += this.vy;
                this.vx *= 0.93;
                this.vy *= 0.93;

                // Screen Wrap for Entropy Phase
                if (state >= 3) {
                    if (this.x < 0) this.x = width;
                    if (this.x > width) this.x = 0;
                    if (this.y < 0) this.y = height;
                    if (this.y > height) this.y = 0;
                }
            }
        }

        const engine = {
            particles: [],
            grid: new Map(),
            time: 0,
            state: 0,
            heat: 0,
            rgb: [255, 255, 255],

            init() {
                this.particles = [];
                const spacing = 16;
                const layers = 18;

                // Hexagonal Density Matrix
                for (let q = -layers; q <= layers; q++) {
                    for (let r = Math.max(-layers, -q - layers); r <= Math.min(layers, -q + layers); r++) {
                        const x = cx + spacing * (3 / 2 * q);
                        const y = cy + spacing * (Math.sqrt(3) / 2 * q + Math.sqrt(3) * r);

                        const dx = x - cx;
                        const dy = y - cy;
                        const dist = Math.sqrt(dx * dx + dy * dy);

                        if (dist < 320) {
                            // Layered anchor logic for complex structure
                            const isAnchor = dist < 40 || (dist > 100 && dist < 120) || (dist > 200 && dist < 220);
                            const p = new Particle(
                                x + (Math.random() - 0.5) * width,
                                y + (Math.random() - 0.5) * height,
                                isAnchor
                            );
                            p.tx = x;
                            p.ty = y;
                            this.particles.push(p);
                        }
                    }
                }

                // Debris layer - reduced for performance
                for (let i = 0; i < 200; i++) {
                    this.particles.push(new Particle(Math.random() * width, Math.random() * height, false));
                }
            },

            updateGrid() {
                this.grid.clear();
                for (let i = 0; i < this.particles.length; i++) {
                    const p = this.particles[i];
                    const gx = Math.floor(p.x / GRID_SIZE);
                    const gy = Math.floor(p.y / GRID_SIZE);
                    const key = `${gx},${gy}`;
                    if (!this.grid.has(key)) this.grid.set(key, []);
                    this.grid.get(key).push(i);
                }
            },

            getNeighbors(p) {
                const neighbors = [];
                const gx = Math.floor(p.x / GRID_SIZE);
                const gy = Math.floor(p.y / GRID_SIZE);
                for (let x = -1; x <= 1; x++) {
                    for (let y = -1; y <= 1; y++) {
                        const cell = this.grid.get(`${gx + x},${gy + y}`);
                        if (cell) neighbors.push(...cell);
                    }
                }
                return neighbors;
            },

            update() {
                this.time += 1 / 60;
                const t = this.time % 10; // 10 second loop

                // --- 10 SECOND SCRIPTED TIMELINE ---
                let newState = 0;
                if (t < 2.5) {
                    newState = 0; // Assembly
                    this.heat = 0;
                } else if (t < 5.0) {
                    newState = 1; // Locked
                    this.heat = 0.02;
                } else if (t < 7.5) {
                    newState = 2; // Resonance Heat
                    this.heat = (t - 5.0) / 2.5; // Linear ramp 0 to 1
                } else if (t >= 7.5 && this.state < 3) {
                    newState = 3; // SHATTER
                    this.heat = 1.0;
                    flash.style.opacity = 0.8; // Trigger flash
                    this.particles.forEach(p => {
                        const dx = p.x - cx;
                        const dy = p.y - cy;
                        const dist = Math.sqrt(dx * dx + dy * dy) + 1;
                        const force = 65 / (dist * 0.01 + 0.5);
                        p.vx += (dx / dist) * force;
                        p.vy += (dy / dist) * force;
                    });
                } else {
                    if (flash.style.opacity > 0) flash.style.opacity -= 0.05;
                    newState = 4; // Entropy
                    this.heat = 0.6 + Math.sin(t * 2) * 0.2;
                }

                if (newState !== this.state) {
                    // Reset particles for assembly if looping back
                    if (newState === 0 && this.state === 4) {
                        this.init();
                    }
                    this.state = newState;
                    onStateChange?.(newState);
                }

                this.updateGrid();
                for (let p of this.particles) p.update(this.heat, this.state);
            },

            draw() {
                // Motion blur
                ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
                ctx.fillRect(0, 0, width, height);

                // Optimization: Update ASCII background only every 2nd frame
                if (!this.frameCount) this.frameCount = 0;
                this.frameCount++;

                // Always draw it, but maybe we can optimize the drawAsciiBackground function itself
                this.drawAsciiBackground();

                ctx.globalCompositeOperation = 'lighter';

                // Color Transition Logic (White -> Red/Orange)
                const h = this.heat;
                this.rgb[0] = 255;
                this.rgb[1] = Math.floor(255 - (h * 180));
                this.rgb[2] = Math.floor(255 - (h * 255));
                const nodeColor = `rgb(${this.rgb[0]}, ${this.rgb[1]}, ${this.rgb[2]})`;

                const limit = 45;
                // Batch drawing for better performance
                ctx.fillStyle = nodeColor;
                for (let i = 0; i < this.particles.length; i++) {
                    const p1 = this.particles[i];
                    ctx.beginPath();
                    ctx.arc(p1.x, p1.y, p1.radius, 0, Math.PI * 2);
                    ctx.fill();
                }

                // Dense Connections - optimized
                if (this.state < 4) {
                    for (let i = 0; i < this.particles.length; i += 2) {
                        const p1 = this.particles[i];
                        const neighbors = this.getNeighbors(p1);
                        for (let idx of neighbors) {
                            if (idx <= i || idx % 2 !== 0) continue;
                            const p2 = this.particles[idx];
                            const dx = p1.x - p2.x;
                            const dy = p1.y - p2.y;
                            const dSq = dx * dx + dy * dy;

                            if (dSq < limit * limit) {
                                const dist = Math.sqrt(dSq);
                                const alpha = (1 - dist / limit) * (this.state === 2 ? 0.9 : 0.4);
                                ctx.lineWidth = alpha * 1.5;
                                ctx.strokeStyle = `rgba(${this.rgb[0]}, ${this.rgb[1]}, ${this.rgb[2]}, ${alpha})`;
                                ctx.beginPath();
                                ctx.moveTo(p1.x, p1.y);
                                ctx.lineTo(p2.x, p2.y);
                                ctx.stroke();
                            }
                        }
                    }
                }
                ctx.globalCompositeOperation = 'source-over';
            },

            drawAsciiBackground() {
                // Optimization: Skip every 3rd frame for background update to save cycles
                if (this.frameCount % 3 !== 0) return;

                ctx.font = '10px "JetBrains Mono", monospace';
                // Optimization: Increased cell size for better performance
                const CELL_SIZE = 40;
                const rows = Math.ceil(height / CELL_SIZE);
                const cols = Math.ceil(width / CELL_SIZE);
                const cellW = width / cols;
                const cellH = height / rows;

                for (let r = 0; r < rows; r++) {
                    for (let c = 0; c < cols; c++) {
                        const x = c * cellW + cellW / 2;
                        const y = r * cellH + cellH / 2;

                        const distToCenter = Math.sqrt((x - cx) ** 2 + (y - cy) ** 2);
                        const normDist = Math.max(0, 1 - distToCenter / (width * 0.5));

                        // Heat influence based on global heat and proximity to center
                        const localHeat = this.heat * normDist;

                        // Optimization: Skip drawing if opacity is too low
                        if (localHeat <= 0.05 && Math.random() > 0.5) continue;

                        let rCol = 255;
                        let gCol = 255;
                        let bCol = 255;
                        let opacity = 0.03;

                        if (localHeat > 0.05) {
                            gCol = Math.floor(255 - localHeat * 150);
                            bCol = Math.floor(255 - localHeat * 220);
                            opacity = 0.05 + localHeat * 0.25;
                        } else {
                            opacity = 0.02 + Math.random() * 0.03;
                        }

                        ctx.fillStyle = `rgba(${rCol}, ${gCol}, ${bCol}, ${opacity})`;

                        let char = '·';
                        if (localHeat > 0.6) {
                            char = Math.random() > 0.7 ? (Math.random() > 0.5 ? '1' : '0') : '×';
                        } else if (localHeat > 0.3) {
                            char = Math.random() > 0.8 ? '+' : '·';
                        } else {
                            char = Math.random() > 0.95 ? '.' : ' ';
                        }

                        ctx.fillText(char, x, y);
                    }
                }

                // Data Streams
                const streamOpacity = 0.08 + this.heat * 0.1;
                const streamColor = this.heat > 0.2 ? `rgba(255, 150, 50, ${streamOpacity})` : `rgba(255, 255, 255, ${streamOpacity})`;
                ctx.fillStyle = streamColor;

                for (let i = 0; i < 6; i++) {
                    const py = ((this.time * (200 + i * 50)) + (i * 150)) % height;
                    const label = this.heat > 0.5 ? 'CRITICAL_TEMP' : 'LOG_SEGMENT';
                    ctx.fillText(`0x${Math.floor(this.time * 1000 + i).toString(16).toUpperCase()}_${label}`, 20, py);
                }
            }
        };

        const resize = () => {
            const rect = canvas.parentElement.getBoundingClientRect();
            width = rect.width;
            height = rect.height;
            cx = width / 2;
            cy = height / 2;
            canvas.width = width;
            canvas.height = height;
            engine.init();
        };

        const loop = () => {
            engine.update();
            engine.draw();
            animationId = requestAnimationFrame(loop);
        };

        window.addEventListener('resize', resize);
        resize();
        loop();

        return () => {
            window.removeEventListener('resize', resize);
            cancelAnimationFrame(animationId);
        };
    }, [onStateChange]);

    return (
        <>
            <div ref={flashRef} className="glitch-flash" />
            <canvas
                ref={canvasRef}
                className="entropy-preview__canvas"
            />
        </>
    );
}

// ═══════════════════════════════════════════════════════════════════════════
// STATE LABELS
// ═══════════════════════════════════════════════════════════════════════════

const stateInfo = [
    { label: 'ASSEMBLY', desc: 'Particles converging' },
    { label: 'LOCKED', desc: 'Crystalline structure' },
    { label: 'RESONANCE', desc: 'Energy increasing' },
    { label: 'SHATTER', desc: 'Critical failure' },
    { label: 'ENTROPY', desc: 'System collapse' }
];

function StateLabels({ currentState }) {
    const info = stateInfo[currentState] || stateInfo[4];

    return (
        <div className="entropy-preview__state">
            <div className="entropy-preview__state-indicator">
                <div className={`state-dot state-dot--${currentState}`}></div>
                <span className="state-label">{info.label}</span>
            </div>
            <div className="entropy-preview__state-desc">{info.desc}</div>
        </div>
    );
}

// ═══════════════════════════════════════════════════════════════════════════
// MAIN PREVIEW COMPONENT
// ═══════════════════════════════════════════════════════════════════════════

export function EntropyPreview() {
    const [currentState, setCurrentState] = useState(0);

    return (
        <section className="entropy-preview">
            <div className="entropy-preview__header">
                <span className="entropy-preview__badge">LIVE PREVIEW</span>
                <h2 className="entropy-preview__title">Entropy Engine: Whiteout</h2>
                <p className="entropy-preview__subtitle">
                    10-second lifecycle: <em>Assembly → Locked → Resonance → Shatter → Entropy</em>
                </p>
            </div>

            <div className="entropy-preview__container">
                <EntropyCanvas onStateChange={setCurrentState} />
                <div className="entropy-preview__scanlines"></div>
                <StateLabels currentState={currentState} />
            </div>

            <div className="entropy-preview__timeline">
                <div className="timeline-track">
                    <div className="timeline-segment" data-label="Assembly">
                        <span>0s</span>
                    </div>
                    <div className="timeline-segment" data-label="Locked">
                        <span>2.5s</span>
                    </div>
                    <div className="timeline-segment" data-label="Resonance">
                        <span>5s</span>
                    </div>
                    <div className="timeline-segment" data-label="Shatter">
                        <span>7.5s</span>
                    </div>
                    <div className="timeline-segment timeline-segment--end" data-label="Loop">
                        <span>10s</span>
                    </div>
                </div>
            </div>
        </section>
    );
}

export default EntropyPreview;
