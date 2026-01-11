/**
 * ENTROPY LAB — TEMPORAL COMPRESSION
 * Simulation Hook
 * 
 * React hook that manages simulation lifecycle, animation loop, and state updates.
 */

import { useRef, useEffect, useState, useCallback } from 'react';
import { EntropySimulation, SYSTEM_STATES } from './EntropySimulation';
import { SimulationRenderer } from './Renderer';

export function useSimulation(canvasRef) {
    const simulationRef = useRef(null);
    const rendererRef = useRef(null);
    const animationRef = useRef(null);
    const lastTimeRef = useRef(0);

    // Simulation state exposed to UI
    const [simState, setSimState] = useState({
        globalAge: 0,
        systemState: SYSTEM_STATES.FORMATION,
        paused: false,
        timelinePosition: 1,
        avgCoherence: 0,
    });

    // Control parameters
    const [params, setParams] = useState({
        entropy: 0.35,
        memory: 0.7,
        timeScale: 1,
        density: 1.0,
    });

    // Initialize simulation
    useEffect(() => {
        if (!canvasRef.current) return;

        const canvas = canvasRef.current;
        const width = window.innerWidth;
        const height = window.innerHeight;

        canvas.width = width;
        canvas.height = height;

        // Create simulation
        const simulation = new EntropySimulation({
            width,
            height,
            entityCount: 2000,
        });

        // Create renderer
        const renderer = new SimulationRenderer(canvas, simulation);

        simulationRef.current = simulation;
        rendererRef.current = renderer;

        // Handle resize
        const handleResize = () => {
            const w = window.innerWidth;
            const h = window.innerHeight;
            canvas.width = w;
            canvas.height = h;
            simulation.resize(w, h);
            renderer.resize(w, h);
        };

        window.addEventListener('resize', handleResize);

        // Animation loop
        const animate = (time) => {
            const deltaTime = Math.min(0.1, (time - lastTimeRef.current) / 1000);
            lastTimeRef.current = time;

            // Update simulation
            simulation.update(deltaTime);

            // Render
            renderer.render(simulation.timeScale);

            // Update React state (throttled)
            if (Math.floor(time / 100) % 2 === 0) {
                const state = simulation.getState();
                setSimState({
                    globalAge: state.globalAge,
                    systemState: state.systemState,
                    paused: state.paused,
                    timelinePosition: state.timelinePosition,
                    avgCoherence: state.avgCoherence,
                });
            }

            animationRef.current = requestAnimationFrame(animate);
        };

        animationRef.current = requestAnimationFrame(animate);

        return () => {
            window.removeEventListener('resize', handleResize);
            if (animationRef.current) {
                cancelAnimationFrame(animationRef.current);
            }
        };
    }, [canvasRef]);

    // Sync parameters to simulation
    useEffect(() => {
        const sim = simulationRef.current;
        if (!sim) return;

        sim.setEntropy(params.entropy);
        sim.setMemory(params.memory);
        sim.setTimeScale(params.timeScale);
        sim.setDensity(params.density);
    }, [params]);

    // Control functions
    const togglePause = useCallback(() => {
        const sim = simulationRef.current;
        if (sim) {
            const isPaused = sim.togglePause();
            setSimState((s) => ({ ...s, paused: isPaused }));
        }
    }, []);

    const scrubTo = useCallback((position) => {
        const sim = simulationRef.current;
        if (sim) {
            sim.scrubTo(position);
        }
    }, []);

    const endScrub = useCallback(() => {
        const sim = simulationRef.current;
        if (sim) {
            sim.endScrub();
        }
    }, []);

    const setEntropy = useCallback((value) => {
        setParams((p) => ({ ...p, entropy: value }));
    }, []);

    const setMemory = useCallback((value) => {
        setParams((p) => ({ ...p, memory: value }));
    }, []);

    const setTimeScale = useCallback((value) => {
        setParams((p) => ({ ...p, timeScale: value }));
    }, []);

    const setDensity = useCallback((value) => {
        setParams((p) => ({ ...p, density: value }));
    }, []);

    return {
        simState,
        params,
        togglePause,
        scrubTo,
        endScrub,
        setEntropy,
        setMemory,
        setTimeScale,
        setDensity,
    };
}

export { SYSTEM_STATES };
