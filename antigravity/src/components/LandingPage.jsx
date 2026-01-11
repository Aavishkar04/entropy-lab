/**
 * ENTROPY LAB — COMPACT LANDING PAGE
 * 
 * Shorter, denser, more readable with reveal animations.
 */

import { useRef, useEffect, useState } from 'react';
import { EntropyPreview } from './EntropyPreview';

// ═══════════════════════════════════════════════════════════════════════════
// WEBGL HEAT SIMULATION BACKGROUND
// ═══════════════════════════════════════════════════════════════════════════

function HeroBackground() {
    const canvasRef = useRef(null);
    const glRef = useRef(null);
    const programInfoRef = useRef(null);
    const animationRef = useRef(null);
    const mouseRef = useRef({ x: 0, y: 0, strength: 0, targetStrength: 0 });

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;

        const gl = canvas.getContext('webgl');
        if (!gl) {
            console.warn('WebGL not supported, falling back to simple background');
            return;
        }
        glRef.current = gl;

        // Resize handler
        const resize = () => {
            canvas.width = window.innerWidth;
            canvas.height = window.innerHeight;
            gl.viewport(0, 0, canvas.width, canvas.height);
        };

        // Vertex Shader
        const vsSource = `
            attribute vec4 aVertexPosition;
            void main() {
                gl_Position = aVertexPosition;
            }
        `;

        // Fragment Shader - Heat Simulation
        const fsSource = `
            precision highp float;
            uniform vec2 uResolution;
            uniform float uTime;
            uniform vec2 uMouse;
            uniform float uMouseStrength;

            float random(in vec2 _st) {
                return fract(sin(dot(_st.xy, vec2(12.9898, 78.233))) * 43758.5453123);
            }

            float noise(in vec2 st) {
                vec2 i = floor(st);
                vec2 f = fract(st);
                float a = random(i);
                float b = random(i + vec2(1.0, 0.0));
                float c = random(i + vec2(0.0, 1.0));
                float d = random(i + vec2(1.0, 1.0));
                vec2 u = f * f * (3.0 - 2.0 * f);
                return mix(a, b, u.x) + (c - a) * u.y * (1.0 - u.x) + (d - b) * u.x * u.y;
            }

            float fbm(in vec2 st) {
                float v = 0.0;
                float amplitude = 0.5;
                mat2 rot = mat2(cos(0.5), sin(0.5), -sin(0.5), cos(0.5));
                vec2 shift = vec2(100.0);
                for (int i = 0; i < 5; i++) {
                    v += amplitude * noise(st);
                    st = rot * st * 2.0 + shift;
                    amplitude *= 0.5;
                }
                return v;
            }

            void main() {
                vec2 st = gl_FragCoord.xy / uResolution.xy;
                st.x *= uResolution.x / uResolution.y;

                vec2 mouseNorm = uMouse / uResolution.xy;
                mouseNorm.y = 1.0 - mouseNorm.y;
                mouseNorm.x *= uResolution.x / uResolution.y;

                vec2 q = vec2(0.);
                q.x = fbm(st + 0.08 * uTime);
                q.y = fbm(st + vec2(1.0));

                vec2 r = vec2(0.);
                r.x = fbm(st + 1.0 * q + vec2(1.7, 9.2) + 0.12 * uTime);
                r.y = fbm(st + 1.0 * q + vec2(8.3, 2.8) + 0.1 * uTime);

                float f = fbm(st + r);

                float dist = distance(st, mouseNorm);
                float mouseHeat = 0.0;
                if (uMouseStrength > 0.0) {
                    mouseHeat = (0.15 / (dist + 0.05)) * uMouseStrength;
                }

                float heatValue = (f * f * 1.8) + (mouseHeat * 0.6);

                vec3 color = vec3(0.0);
                vec3 colBlack = vec3(0.0, 0.0, 0.0);
                vec3 colRed = vec3(0.5, 0.0, 0.03);
                vec3 colOrange = vec3(0.9, 0.35, 0.03);
                vec3 colYellow = vec3(1.0, 0.8, 0.08);
                vec3 colWhite = vec3(1.0, 1.0, 0.95);

                if (heatValue < 0.25) {
                    color = mix(colBlack, colRed, smoothstep(0.0, 0.25, heatValue));
                } else if (heatValue < 0.5) {
                    color = mix(colRed, colOrange, smoothstep(0.25, 0.5, heatValue));
                } else if (heatValue < 0.75) {
                    color = mix(colOrange, colYellow, smoothstep(0.5, 0.75, heatValue));
                } else {
                    color = mix(colYellow, colWhite, smoothstep(0.75, 1.0, heatValue));
                }

                // Darker overall for better text readability
                color *= 0.35;

                float vignette = 1.0 - smoothstep(0.4, 1.4, length(gl_FragCoord.xy / uResolution.xy - 0.5) * 1.3);
                color *= vignette;

                gl_FragColor = vec4(color, 1.0);
            }
        `;

        // Compile shader
        const loadShader = (type, source) => {
            const shader = gl.createShader(type);
            gl.shaderSource(shader, source);
            gl.compileShader(shader);
            if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
                console.error('Shader compile error:', gl.getShaderInfoLog(shader));
                gl.deleteShader(shader);
                return null;
            }
            return shader;
        };

        const vertexShader = loadShader(gl.VERTEX_SHADER, vsSource);
        const fragmentShader = loadShader(gl.FRAGMENT_SHADER, fsSource);

        if (!vertexShader || !fragmentShader) return;

        const shaderProgram = gl.createProgram();
        gl.attachShader(shaderProgram, vertexShader);
        gl.attachShader(shaderProgram, fragmentShader);
        gl.linkProgram(shaderProgram);

        if (!gl.getProgramParameter(shaderProgram, gl.LINK_STATUS)) {
            console.error('Shader program link error:', gl.getProgramInfoLog(shaderProgram));
            return;
        }

        programInfoRef.current = {
            program: shaderProgram,
            attribLocations: {
                vertexPosition: gl.getAttribLocation(shaderProgram, 'aVertexPosition'),
            },
            uniformLocations: {
                resolution: gl.getUniformLocation(shaderProgram, 'uResolution'),
                time: gl.getUniformLocation(shaderProgram, 'uTime'),
                mouse: gl.getUniformLocation(shaderProgram, 'uMouse'),
                mouseStrength: gl.getUniformLocation(shaderProgram, 'uMouseStrength'),
            },
        };

        // Position buffer
        const positionBuffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
            -1.0, 1.0, 1.0, 1.0, -1.0, -1.0, 1.0, -1.0,
        ]), gl.STATIC_DRAW);

        // Render loop
        const render = (now) => {
            now *= 0.001;
            const mouse = mouseRef.current;
            mouse.strength += (mouse.targetStrength - mouse.strength) * 0.08;

            gl.viewport(0, 0, canvas.width, canvas.height);
            gl.clearColor(0.0, 0.0, 0.0, 1.0);
            gl.clear(gl.COLOR_BUFFER_BIT);
            gl.useProgram(programInfoRef.current.program);

            gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);
            gl.vertexAttribPointer(programInfoRef.current.attribLocations.vertexPosition, 2, gl.FLOAT, false, 0, 0);
            gl.enableVertexAttribArray(programInfoRef.current.attribLocations.vertexPosition);

            gl.uniform2f(programInfoRef.current.uniformLocations.resolution, canvas.width, canvas.height);
            gl.uniform1f(programInfoRef.current.uniformLocations.time, now);
            gl.uniform2f(programInfoRef.current.uniformLocations.mouse, mouse.x, mouse.y);
            gl.uniform1f(programInfoRef.current.uniformLocations.mouseStrength, mouse.strength);

            gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
            animationRef.current = requestAnimationFrame(render);
        };

        // Event handlers
        const handleMouseMove = (e) => {
            mouseRef.current.x = e.clientX;
            mouseRef.current.y = e.clientY;
            mouseRef.current.targetStrength = 1.0;
        };

        const handleMouseLeave = () => {
            mouseRef.current.targetStrength = 0.0;
        };

        const handleTouchMove = (e) => {
            if (e.touches.length > 0) {
                mouseRef.current.x = e.touches[0].clientX;
                mouseRef.current.y = e.touches[0].clientY;
                mouseRef.current.targetStrength = 1.0;
            }
        };

        const handleTouchEnd = () => {
            mouseRef.current.targetStrength = 0.0;
        };

        window.addEventListener('resize', resize);
        window.addEventListener('mousemove', handleMouseMove);
        canvas.addEventListener('mouseleave', handleMouseLeave);
        window.addEventListener('touchmove', handleTouchMove);
        window.addEventListener('touchend', handleTouchEnd);

        resize();
        animationRef.current = requestAnimationFrame(render);

        return () => {
            window.removeEventListener('resize', resize);
            window.removeEventListener('mousemove', handleMouseMove);
            canvas.removeEventListener('mouseleave', handleMouseLeave);
            window.removeEventListener('touchmove', handleTouchMove);
            window.removeEventListener('touchend', handleTouchEnd);
            if (animationRef.current) cancelAnimationFrame(animationRef.current);
        };
    }, []);

    return <canvas ref={canvasRef} className="heat-simulation-canvas" />;
}

// ═══════════════════════════════════════════════════════════════════════════
// REVEAL ANIMATION HOOK
// ═══════════════════════════════════════════════════════════════════════════

function useReveal(delay = 0) {
    const [visible, setVisible] = useState(false);
    const ref = useRef(null);

    useEffect(() => {
        const observer = new IntersectionObserver(
            ([entry]) => {
                if (entry.isIntersecting) {
                    setTimeout(() => setVisible(true), delay);
                    observer.disconnect();
                }
            },
            { threshold: 0.2 }
        );
        if (ref.current) observer.observe(ref.current);
        return () => observer.disconnect();
    }, [delay]);

    return [ref, visible];
}

// Reveal wrapper component
function Reveal({ children, delay = 0, className = '' }) {
    const [ref, visible] = useReveal(delay);
    return (
        <div ref={ref} className={`reveal ${visible ? 'reveal--visible' : ''} ${className}`}>
            {children}
        </div>
    );
}

// ═══════════════════════════════════════════════════════════════════════════
// LANDING PAGE
// ═══════════════════════════════════════════════════════════════════════════

export function LandingPage({ onStartSimulation }) {
    return (
        <div className="landing landing--compact">
            {/* Background */}
            <div className="landing__background"><HeroBackground /></div>
            <div className="landing__overlay" />

            <div className="landing__content">
                {/* Header */}
                <header className="landing__header">
                    <div className="landing__logo">Entropy Lab</div>
               
                </header>

                {/* Hero — Compact */}
                <section className="hero--compact">
                    <Reveal>
                        <h1 className="hero__title--compact">
                            Observe Order <em>Emerge</em>, Age, and <em>Collapse</em>
                        </h1>
                    </Reveal>
                    <Reveal delay={100}>
                        <p className="hero__subtitle--compact">
                            A temporal system viewer. Compress millennia into seconds. Watch entropy in action.
                        </p>
                    </Reveal>
                    <Reveal delay={200}>
                        <div className="hero__cta--compact">
                            <button className="btn btn--primary btn--large" onClick={onStartSimulation}>
                                Launch Simulation <span className="btn__arrow">→</span>
                            </button>
                        </div>
                    </Reveal>
                </section>

                {/* Entropy Preview Animation */}
                <div className="entropy-preview-wrapper">
                    <EntropyPreview />
                </div>

                {/* Combined Info Section */}
                {/* Combined Info Section */}
                {/* Combined Info Section */}
                <section className="info-section">
                    <Reveal>
                        <h3 className="info-column__title" style={{ textAlign: 'center', borderBottom: 'none' }}>
                            <span className="underline-reveal">Theoretical Foundation</span>
                        </h3>
                    </Reveal>

                    {/* Main Grid: Theory + Diagrams */}
                    <div className="info-grid">
                        {/* Card 1: The Second Law */}
                        <Reveal delay={50}>
                            <div className="theory-block" style={{ height: '100%' }}>
                                <div className="theory-block__number">01</div>
                                <div className="theory-block__content">
                                    <h4>The Second Law</h4>
                                    <p>
                                        Entropy always increases in an isolated system. Order inevitably dissolves into chaos, giving time its arrow.
                                    </p>
                                    <span className="theory-block__equation">ΔS ≥ 0</span>
                                </div>
                            </div>
                        </Reveal>

                        {/* Card 2: Interactive Diagram - Phase Transition */}
                        <Reveal delay={100}>
                            <div className="interactive-diagram">
                                <div className="diagram-visual">
                                    <div className="anim-spin-slow" style={{
                                        width: '60px', height: '60px',
                                        border: '2px solid rgba(255,255,255,0.2)',
                                        borderRadius: '50%',
                                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                                        fontSize: '24px', color: '#fff'
                                    }}>
                                        ⬡
                                    </div>
                                    <span style={{ margin: '0 16px', color: 'rgba(255,255,255,0.2)' }}>→</span>
                                    <div className="anim-pulse" style={{
                                        width: '60px', height: '60px',
                                        border: '2px dashed rgba(255,255,255,0.2)',
                                        borderRadius: '50%',
                                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                                        fontSize: '24px', color: 'rgba(255,255,255,0.6)'
                                    }}>
                                        ✦
                                    </div>
                                </div>
                                <div className="diagram-caption">
                                    <h4>Phase Transition</h4>
                                    <p>Visualizing the critical point where structural integrity fails under thermal stress.</p>
                                </div>
                            </div>
                        </Reveal>

                        {/* Card 3: Emergence */}
                        <Reveal delay={150}>
                            <div className="theory-block" style={{ height: '100%' }}>
                                <div className="theory-block__number">02</div>
                                <div className="theory-block__content">
                                    <h4>Emergence</h4>
                                    <p>
                                        Local order can arise from chaos. Dissipative structures form temporary islands of stability.
                                    </p>
                                    <span className="theory-block__equation">dS_local &lt; 0</span>
                                </div>
                            </div>
                        </Reveal>

                        {/* Card 4: Interactive Diagram - Energy Gradient */}
                        <Reveal delay={200}>
                            <div className="interactive-diagram">
                                <div className="diagram-visual">
                                    <div style={{
                                        width: '100%', height: '4px',
                                        background: 'linear-gradient(90deg, #fff, transparent)',
                                        position: 'relative'
                                    }}>
                                        <div className="anim-float" style={{
                                            position: 'absolute', top: '-6px', left: '20%',
                                            width: '16px', height: '16px', background: '#fff', borderRadius: '50%',
                                            boxShadow: '0 0 10px #fff'
                                        }}></div>
                                    </div>
                                </div>
                                <div className="diagram-caption">
                                    <h4>Energy Gradient</h4>
                                    <p>Systems evolve to minimize free energy, driving the formation of complex patterns.</p>
                                </div>
                            </div>
                        </Reveal>

                        {/* Card 5: Information Theory */}
                        <Reveal delay={250}>
                            <div className="theory-block" style={{ height: '100%' }}>
                                <div className="theory-block__number">03</div>
                                <div className="theory-block__content">
                                    <h4>Information Loss</h4>
                                    <p>
                                        Entropy measures missing information. As systems disorder, the precise state becomes harder to predict.
                                    </p>
                                    <span className="theory-block__equation">H(X) = -Σ p(x) log p(x)</span>
                                </div>
                            </div>
                        </Reveal>

                        {/* Card 6: Arrow of Time */}
                        <Reveal delay={300}>
                            <div className="interactive-diagram">
                                <div className="diagram-visual">
                                    <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                                        <div className="anim-pulse" style={{ width: '10px', height: '10px', background: '#fff', borderRadius: '50%' }}></div>
                                        <div style={{ width: '40px', height: '1px', background: 'rgba(255,255,255,0.3)' }}></div>
                                        <div style={{ display: 'flex', gap: '4px' }}>
                                            <div style={{ width: '6px', height: '6px', background: 'rgba(255,255,255,0.5)', borderRadius: '50%' }}></div>
                                            <div style={{ width: '6px', height: '6px', background: 'rgba(255,255,255,0.5)', borderRadius: '50%' }}></div>
                                            <div style={{ width: '6px', height: '6px', background: 'rgba(255,255,255,0.5)', borderRadius: '50%' }}></div>
                                        </div>
                                    </div>
                                </div>
                                <div className="diagram-caption">
                                    <h4>The Arrow of Time</h4>
                                    <p>Irreversible processes that distinguish the past from the future.</p>
                                </div>
                            </div>
                        </Reveal>
                    </div>

                    {/* Process Flow Diagram Section */}
                    <Reveal>
                        <section className="process-flow-section" style={{ marginTop: '64px' }}>
                            <div className="process-flow-container">
                                <img 
                                    src="/diagram.png" 
                                    alt="Observe Order Emerge, Age, and Collapse Across Compressed Time" 
                                    className="process-flow-diagram"
                                />
                            </div>
                        </section>
                    </Reveal>

                    {/* Equations Header */}
                    <Reveal>
                        <div className="equations-header" style={{ marginTop: '64px', marginBottom: '32px' }}>
                            <div className="equation-item">
                                <div className="equation-text">S = k<sub>B</sub> ln Ω</div>
                                <div className="equation-label">BOLTZMANN ENTROPY</div>
                            </div>
                            <div className="equation-item">
                                <div className="equation-text">ΔS ≥ 0</div>
                                <div className="equation-label">SECOND LAW</div>
                            </div>
                            <div className="equation-item">
                                <div className="equation-text">dS/dt ∝ t<sub>scale</sub></div>
                                <div className="equation-label">TIME COMPRESSION</div>
                            </div>
                        </div>
                    </Reveal>

                    {/* Observable Phenomena Buttons */}
                    <Reveal>
                        <div className="phenomena-buttons" style={{ marginBottom: '48px' }}>
                            <button className="phenomena-btn">
                                <span className="phenomena-icon">∞</span>
                                <span className="phenomena-label">FORMATION</span>
                            </button>
                            <button className="phenomena-btn">
                                <span className="phenomena-icon">◇</span>
                                <span className="phenomena-label">STABLE</span>
                            </button>
                            <button className="phenomena-btn">
                                <span className="phenomena-icon">◆</span>
                                <span className="phenomena-label">METASTABLE</span>
                            </button>
                            <button className="phenomena-btn">
                                <span className="phenomena-icon">◇</span>
                                <span className="phenomena-label">COLLAPSE</span>
                            </button>
                        </div>
                    </Reveal>

                    {/* Process Flow Visualization */}
                    <Reveal>
                        <section className="process-flow-visualization">
                            <div className="process-flow-card">
                                <h3 className="process-flow-title">
                                    Observe Order Emerge, Age, and Collapse Across Compressed Time
                                </h3>
                                
                                <div className="process-flow-diagram-visual">
                                    {/* Step 01 */}
                                    <div className="process-step">
                                        <div className="process-step__number">01</div>
                                        <div className="process-step__content">
                                            <div className="process-step__hexagon process-step__hexagon--solid"></div>
                                            <div className="process-step__label">The Second Law: Low Entropy (Order)</div>
                                        </div>
                                    </div>
                                    <div className="process-arrow">→</div>
                                    
                                    {/* Step 02 */}
                                    <div className="process-step">
                                        <div className="process-step__number">02</div>
                                        <div className="process-step__content">
                                            <div className="process-step__hexagon process-step__hexagon--wireframe"></div>
                                            <div className="process-step__label">Emergent Order: Emergent Structures</div>
                                        </div>
                                    </div>
                                    <div className="process-arrow">→</div>
                                    
                                    {/* Step 03 - Temporal Compression & Energy Input */}
                                    <div className="process-step process-step--compressed">
                                        <div className="process-step__factors">
                                            <div className="process-factor">
                                                <span className="process-factor__icon">🕐</span>
                                                <span className="process-factor__label">Temporal Compression</span>
                                            </div>
                                            <div className="process-factor">
                                                <span className="process-factor__icon">⚡</span>
                                                <span className="process-factor__label">Energy Input</span>
                                            </div>
                                        </div>
                                    </div>
                                    <div className="process-arrow">→</div>
                                    
                                    {/* Step 04 */}
                                    <div className="process-step">
                                        <div className="process-step__number">04</div>
                                        <div className="process-step__content">
                                            <div className="process-step__hexagon process-step__hexagon--fading"></div>
                                            <div className="process-step__label">Memory Decay: Fading Memory</div>
                                        </div>
                                    </div>
                                    <div className="process-arrow">→</div>
                                    
                                    {/* Final Step */}
                                    <div className="process-step process-step--final">
                                        <div className="process-step__content">
                                            <div className="process-step__dots"></div>
                                            <div className="process-step__label">High Entropy (Disorder/Collapse)</div>
                                            <div className="process-step__subtitle">System Collapse</div>
                                        </div>
                                    </div>
                                </div>

                                {/* Interaction Guide Parameters */}
                                <div className="interaction-guide">
                                    <h4 className="interaction-guide__title">Interaction Guide Parameters</h4>
                                    <div className="interaction-params">
                                        <div className="interaction-param">
                                            <span className="interaction-param__icon">🕐</span>
                                            <div className="interaction-param__content">
                                                <div className="interaction-param__name">Time Scale (1x - 1000x)</div>
                                            </div>
                                        </div>
                                        <div className="interaction-param">
                                            <span className="interaction-param__icon">⚛️</span>
                                            <div className="interaction-param__content">
                                                <div className="interaction-param__name">Entropy (Control Chaos)</div>
                                            </div>
                                        </div>
                                        <div className="interaction-param">
                                            <span className="interaction-param__icon">🧠</span>
                                            <div className="interaction-param__content">
                                                <div className="interaction-param__name">Memory (Particle Inertia)</div>
                                            </div>
                                        </div>
                                        <div className="interaction-param">
                                            <span className="interaction-param__icon">●</span>
                                            <div className="interaction-param__content">
                                                <div className="interaction-param__name">Density (Particle Population)</div>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                {/* Observable Phenomena */}
                                <div className="observable-phenomena">
                                    <h4 className="observable-phenomena__title">Observable Phenomena</h4>
                                    <div className="phenomena-list">
                                        <div className="phenomena-item">
                                            <span className="phenomena-item__icon">△</span>
                                            <span className="phenomena-item__label">FORMATION</span>
                                        </div>
                                        <div className="phenomena-item">
                                            <span className="phenomena-item__icon">▭</span>
                                            <span className="phenomena-item__label">STABLE</span>
                                        </div>
                                        <div className="phenomena-item">
                                            <span className="phenomena-item__icon">◆</span>
                                            <span className="phenomena-item__label">METASTABLE</span>
                                        </div>
                                        <div className="phenomena-item">
                                            <span className="phenomena-item__icon">📊</span>
                                            <span className="phenomena-item__label">COLLAPSE</span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </section>
                    </Reveal>

                    {/* NEW: Nerdy Diagram - Macro-State Evolution */}
                    <Reveal>
                        <section className="nerdy-diagram-section">
                            <h3 className="info-column__title" style={{ textAlign: 'center', borderBottom: 'none', marginBottom: '32px' }}>
                                <span className="underline-reveal">Macro-State Evolution</span>
                            </h3>
                            <div className="nerdy-diagram">
                                <div className="nerdy-cell entropy-card">
                                    <div className="entropy-card__grid"></div>
                                    <div className="nerdy-cell__icon">⚡</div>
                                    <div className="nerdy-cell__label">Input Energy</div>
                                    <div className="nerdy-cell__value">High</div>
                                    <div className="nerdy-cell__sub">Coherent Work</div>
                                </div>
                                <div className="nerdy-cell entropy-card">
                                    <div className="entropy-card__grid"></div>
                                    <div className="nerdy-cell__icon">⚙️</div>
                                    <div className="nerdy-cell__label">System Work</div>
                                    <div className="nerdy-cell__value">Optimal</div>
                                    <div className="nerdy-cell__sub">Low Entropy</div>
                                </div>
                                <div className="nerdy-cell entropy-card">
                                    <div className="entropy-card__grid"></div>
                                    <div className="nerdy-cell__icon">🔥</div>
                                    <div className="nerdy-cell__label">Waste Heat</div>
                                    <div className="nerdy-cell__value">Minimal</div>
                                    <div className="nerdy-cell__sub">Dissipation</div>
                                </div>

                                {/* Row 2 */}
                                <div className="nerdy-cell entropy-card" style={{ borderTop: '1px solid rgba(255,255,255,0.1)' }}>
                                    <div className="entropy-card__grid"></div>
                                    <div className="nerdy-cell__label">Microstates (Ω)</div>
                                    <div className="nerdy-cell__value">10<sup>23</sup></div>
                                </div>
                                <div className="nerdy-cell entropy-card" style={{ borderTop: '1px solid rgba(255,255,255,0.1)' }}>
                                    <div className="entropy-card__grid"></div>
                                    <div className="nerdy-cell__label">Temperature (T)</div>
                                    <div className="nerdy-cell__value">300 K</div>
                                </div>
                                <div className="nerdy-cell entropy-card" style={{ borderTop: '1px solid rgba(255,255,255,0.1)' }}>
                                    <div className="entropy-card__grid"></div>
                                    <div className="nerdy-cell__label">Pressure (P)</div>
                                    <div className="nerdy-cell__value">101 kPa</div>
                                </div>
                            </div>
                        </section>
                    </Reveal>

                    {/* NEW: Mission Section */}
                    <Reveal>
                        <section className="mission-section">
                            <div className="mission-content">
                                <h2 className="mission-title">What is Entropy Lab?</h2>
                                <p className="mission-text">
                                    We provide a high-fidelity <strong>Temporal System Viewer</strong>.
                                    Unlike static textbooks, this lab allows you to manipulate the fundamental constants of the universe.
                                    Adjust heat, time, and gravity to observe the birth of crystalline structures and their inevitable
                                    collapse into thermal equilibrium. It is a sandbox for chaos theory, designed to make the abstract tangible.
                                </p>
                            </div>
                        </section>
                    </Reveal>

                    {/* Deep Equations Grid */}
                    <Reveal>
                        <h3 className="info-column__title" style={{ textAlign: 'center', borderBottom: 'none', marginTop: '64px' }}>
                            <span className="underline-reveal">Mathematical Framework</span>
                        </h3>
                    </Reveal>

                    <div className="deep-equations">
                        <Reveal delay={50}>
                            <div className="deep-equation-card">
                                <div className="diagram-visual" style={{ height: '60px', marginBottom: '10px' }}>
                                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '4px', width: '40px' }}>
                                        {[...Array(9)].map((_, i) => (
                                            <div key={i} style={{ width: '4px', height: '4px', background: 'rgba(255,255,255,0.4)', borderRadius: '50%' }}></div>
                                        ))}
                                    </div>
                                </div>
                                <div className="deep-equation-card__formula">
                                    S <span className="symbol">=</span> k<sub>B</sub> ln Ω
                                </div>
                                <div className="deep-equation-card__name">Boltzmann Entropy</div>
                                <p className="deep-equation-card__desc">
                                    Relates the macroscopic state of entropy to the number of possible microscopic configurations (Ω).
                                </p>
                            </div>
                        </Reveal>

                        <Reveal delay={150}>
                            <div className="deep-equation-card">
                                <div className="diagram-visual" style={{ height: '60px', marginBottom: '10px' }}>
                                    <div style={{ width: '40px', height: '40px', borderLeft: '1px solid rgba(255,255,255,0.3)', borderBottom: '1px solid rgba(255,255,255,0.3)', position: 'relative' }}>
                                        <div style={{ position: 'absolute', bottom: '0', left: '0', width: '100%', height: '100%', borderTop: '2px solid #fff', borderRadius: '0 100% 0 0', opacity: 0.5 }}></div>
                                    </div>
                                </div>
                                <div className="deep-equation-card__formula">
                                    G <span className="symbol">=</span> H <span className="symbol">−</span> T<span className="highlight">S</span>
                                </div>
                                <div className="deep-equation-card__name">Gibbs Free Energy</div>
                                <p className="deep-equation-card__desc">
                                    Determines spontaneity. Systems naturally evolve toward lower free energy states.
                                </p>
                            </div>
                        </Reveal>

                        <Reveal delay={250}>
                            <div className="deep-equation-card">
                                <div className="diagram-visual" style={{ height: '60px', marginBottom: '10px' }}>
                                    <div className="anim-orbit" style={{ width: '30px', height: '30px', border: '1px dashed rgba(255,255,255,0.3)', borderRadius: '50%', position: 'relative' }}>
                                        <div style={{ position: 'absolute', top: '-2px', left: '50%', width: '4px', height: '4px', background: '#fff', borderRadius: '50%' }}></div>
                                    </div>
                                </div>
                                <div className="deep-equation-card__formula">
                                    ∂ρ/∂t <span className="symbol">+</span> ∇·(ρv) <span className="symbol">=</span> 0
                                </div>
                                <div className="deep-equation-card__name">Continuity Equation</div>
                                <p className="deep-equation-card__desc">
                                    Describes the transport of a conserved quantity (mass or energy) through the system.
                                </p>
                            </div>
                        </Reveal>

                        <Reveal delay={350}>
                            <div className="deep-equation-card">
                                <div className="diagram-visual" style={{ height: '60px', marginBottom: '10px' }}>
                                    <div style={{ width: '50px', height: '30px', background: 'linear-gradient(180deg, rgba(255,255,255,0.1), transparent)', borderTop: '2px solid rgba(255,255,255,0.5)', borderRadius: '50% 50% 0 0' }}></div>
                                </div>
                                <div className="deep-equation-card__formula">
                                    P(A) <span className="symbol">∝</span> e<sup>-E(A)/kT</sup>
                                </div>
                                <div className="deep-equation-card__name">Boltzmann Distribution</div>
                                <p className="deep-equation-card__desc">
                                    Probability of a system being in state A as a function of that state's energy and temperature.
                                </p>
                            </div>
                        </Reveal>
                    </div>
                </section>

                {/* Final CTA */}
                <section className="final-cta--compact">
                    <Reveal>
                        <button className="btn btn--primary btn--large" onClick={onStartSimulation}>
                            Enter the Lab <span className="btn__arrow">→</span>
                        </button>
                        <p className="final-cta__hint">
                            <kbd>SPACE</kbd> pause · <kbd>ESC</kbd> exit
                        </p>
                    </Reveal>
                </section>

                {/* Footer */}
                <footer className="landing__footer--compact">
                    <span>Entropy Lab · Temporal System Viewer</span>
                    <div className="footer-credit">
                        Made by <a href="https://aavishkark.netlify.app/" target="_blank" rel="noopener noreferrer">Aavishkar</a> · <a href="https://aavishkark.netlify.app/" target="_blank" rel="noopener noreferrer">Visit Portfolio →</a>
                    </div>
                </footer>
            </div>
        </div>
    );
}

export default LandingPage;
