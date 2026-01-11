/**
 * ENTROPY LAB — TEMPORAL COMPRESSION
 * 
 * Observe order emerge, age, and collapse across compressed time.
 * This is a temporal system viewer.
 */

import { useRef, useEffect, useState, useCallback } from 'react';
import { useSimulation, SYSTEM_STATES } from './simulation/useSimulation';
import {
  Slider,
  ControlGroup,
  Timeline,
  SystemState,
  SystemAge,
  PauseIndicator,
  Brand,
  KeyboardHints,
} from './components/UI';
import { LandingPage } from './components/LandingPage';

// Simulation View Component
function SimulationView({ onBack }) {
  const canvasRef = useRef(null);
  const [showHints, setShowHints] = useState(true);
  const [uiVisible, setUiVisible] = useState(true);
  const hideTimeoutRef = useRef(null);

  const {
    simState,
    params,
    togglePause,
    scrubTo,
    endScrub,
    setEntropy,
    setMemory,
    setTimeScale,
    setDensity,
  } = useSimulation(canvasRef);

  // Format time scale for display
  const formatTimeScale = (scale) => {
    if (scale >= 100) {
      const exp = Math.log10(scale).toFixed(0);
      return `10${exp.split('').map(c =>
        c === '0' ? '⁰' : c === '1' ? '¹' : c === '2' ? '²' : c === '3' ? '³' : '⁺'
      ).join('')}`;
    }
    return `${scale.toFixed(0)}×`;
  };

  // Handle keyboard controls
  const handleKeyDown = useCallback((e) => {
    if (e.code === 'Space') {
      e.preventDefault();
      togglePause();
    } else if (e.code === 'KeyH') {
      setUiVisible(v => !v);
    } else if (e.code === 'Escape') {
      onBack?.();
    }
  }, [togglePause, onBack]);

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);

  // Hide keyboard hints after initial delay
  useEffect(() => {
    const timeout = setTimeout(() => {
      setShowHints(false);
    }, 5000);
    return () => clearTimeout(timeout);
  }, []);

  // Auto-hide UI on inactivity
  const handleMouseMove = useCallback(() => {
    setUiVisible(true);

    if (hideTimeoutRef.current) {
      clearTimeout(hideTimeoutRef.current);
    }

    hideTimeoutRef.current = setTimeout(() => {
      setUiVisible(false);
    }, 8000);
  }, []);

  useEffect(() => {
    window.addEventListener('mousemove', handleMouseMove);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      if (hideTimeoutRef.current) {
        clearTimeout(hideTimeoutRef.current);
      }
    };
  }, [handleMouseMove]);

  return (
    <div className="simulation-container">
      {/* Canvas */}
      <canvas ref={canvasRef} className="simulation-canvas" />

      {/* UI Overlay */}
      <div
        className="ui-overlay"
        style={{
          opacity: uiVisible ? 1 : 0,
          transition: 'opacity 1.2s cubic-bezier(0.16, 1, 0.3, 1)'
        }}
      >
        {/* Bottom Left - Brand */}
        <div className="ui-panel ui-panel--bottom-left">
          <Brand onBack={onBack} />
        </div>

        {/* Top Right - System Age */}
        <div className="ui-panel ui-panel--top-right">
          <SystemAge age={simState.globalAge} />
        </div>

        {/* Top Left - System State */}
        <div className="ui-panel ui-panel--top-left ui-panel--transparent">
          <SystemState state={simState.systemState} />
        </div>

        {/* Bottom Right - Controls */}
        <div className="ui-panel ui-panel--bottom-right">
          <div className="controls">
            <ControlGroup
              label="TIME SCALE"
              value={formatTimeScale(params.timeScale)}
            >
              <Slider
                value={params.timeScale}
                min={1}
                max={1000}
                logarithmic
                onChange={setTimeScale}
              />
            </ControlGroup>

            <ControlGroup
              label="ENTROPY"
              value={params.entropy.toFixed(2)}
            >
              <Slider
                value={params.entropy}
                min={0}
                max={1}
                onChange={setEntropy}
              />
            </ControlGroup>

            <ControlGroup
              label="MEMORY"
              value={params.memory.toFixed(2)}
            >
              <Slider
                value={params.memory}
                min={0}
                max={1}
                onChange={setMemory}
              />
            </ControlGroup>

            <ControlGroup
              label="DENSITY"
              value={params.density.toFixed(2)}
            >
              <Slider
                value={params.density}
                min={0.1}
                max={2}
                onChange={setDensity}
              />
            </ControlGroup>
          </div>
        </div>

        {/* Bottom Center - Timeline */}
        <div className="ui-panel ui-panel--bottom-center">
          <Timeline
            position={simState.timelinePosition}
            onScrub={scrubTo}
            onScrubEnd={endScrub}
          />
        </div>

        {/* Keyboard Hints - moved up */}
        <div
          className="ui-panel ui-panel--transparent"
          style={{
            bottom: '6rem',
            left: '50%',
            transform: 'translateX(-50%)',
            background: 'transparent',
            border: 'none',
            padding: 0
          }}
        >
          <KeyboardHints visible={showHints} />
        </div>
      </div>

      {/* Pause Indicator - always visible when paused */}
      <PauseIndicator paused={simState.paused} />
    </div>
  );
}

// Main App with routing
function App() {
  const [showSimulation, setShowSimulation] = useState(false);

  const handleStartSimulation = useCallback(() => {
    setShowSimulation(true);
  }, []);

  const handleBackToLanding = useCallback(() => {
    setShowSimulation(false);
  }, []);

  if (showSimulation) {
    return <SimulationView onBack={handleBackToLanding} />;
  }

  return <LandingPage onStartSimulation={handleStartSimulation} />;
}

export default App;
