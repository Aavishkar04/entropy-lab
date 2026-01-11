/**
 * ENTROPY LAB — TEMPORAL COMPRESSION
 * UI Components — Enhanced Visibility Edition
 * 
 * Minimal, research-lab aesthetic components with improved visibility.
 */

import { useState, useEffect, useRef, useCallback } from 'react';

// ═══════════════════════════════════════════════════════════════════════════
// SLIDER COMPONENT
// ═══════════════════════════════════════════════════════════════════════════

export function Slider({ value, min, max, onChange, logarithmic = false }) {
    const trackRef = useRef(null);
    const [isDragging, setIsDragging] = useState(false);

    // Convert between linear and logarithmic scales
    const toLinear = useCallback((val) => {
        if (!logarithmic) return (val - min) / (max - min);
        const minLog = Math.log10(min || 1);
        const maxLog = Math.log10(max);
        return (Math.log10(val || 1) - minLog) / (maxLog - minLog);
    }, [min, max, logarithmic]);

    const fromLinear = useCallback((linear) => {
        if (!logarithmic) return min + linear * (max - min);
        const minLog = Math.log10(min || 1);
        const maxLog = Math.log10(max);
        return Math.pow(10, minLog + linear * (maxLog - minLog));
    }, [min, max, logarithmic]);

    const handleInteraction = useCallback((clientX) => {
        if (!trackRef.current) return;
        const rect = trackRef.current.getBoundingClientRect();
        const linear = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
        onChange(fromLinear(linear));
    }, [onChange, fromLinear]);

    const handleMouseDown = (e) => {
        setIsDragging(true);
        handleInteraction(e.clientX);
    };

    useEffect(() => {
        if (!isDragging) return;

        const handleMouseMove = (e) => {
            handleInteraction(e.clientX);
        };

        const handleMouseUp = () => {
            setIsDragging(false);
        };

        window.addEventListener('mousemove', handleMouseMove);
        window.addEventListener('mouseup', handleMouseUp);

        return () => {
            window.removeEventListener('mousemove', handleMouseMove);
            window.removeEventListener('mouseup', handleMouseUp);
        };
    }, [isDragging, handleInteraction]);

    const linearValue = toLinear(value);
    const percentage = linearValue * 100;

    return (
        <div
            className="slider"
            ref={trackRef}
            onMouseDown={handleMouseDown}
        >
            <div className="slider__track">
                <div
                    className="slider__fill"
                    style={{ width: `${percentage}%` }}
                />
                <div
                    className="slider__thumb"
                    style={{ left: `${percentage}%` }}
                />
            </div>
        </div>
    );
}

// ═══════════════════════════════════════════════════════════════════════════
// CONTROL GROUP
// ═══════════════════════════════════════════════════════════════════════════

export function ControlGroup({ label, value, children }) {
    return (
        <div className="control-group">
            <div className="control-group__header">
                <span className="control-group__label">{label}</span>
                <span className="control-group__value">{value}</span>
            </div>
            {children}
        </div>
    );
}

// ═══════════════════════════════════════════════════════════════════════════
// TIMELINE SCRUBBER
// ═══════════════════════════════════════════════════════════════════════════

export function Timeline({ position, onScrub, onScrubEnd }) {
    const trackRef = useRef(null);
    const [isDragging, setIsDragging] = useState(false);

    const handleInteraction = useCallback((clientX) => {
        if (!trackRef.current) return;
        const rect = trackRef.current.getBoundingClientRect();
        const pos = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
        onScrub(pos);
    }, [onScrub]);

    const handleMouseDown = (e) => {
        setIsDragging(true);
        handleInteraction(e.clientX);
    };

    useEffect(() => {
        if (!isDragging) return;

        const handleMouseMove = (e) => {
            handleInteraction(e.clientX);
        };

        const handleMouseUp = () => {
            setIsDragging(false);
            onScrubEnd?.();
        };

        window.addEventListener('mousemove', handleMouseMove);
        window.addEventListener('mouseup', handleMouseUp);

        return () => {
            window.removeEventListener('mousemove', handleMouseMove);
            window.removeEventListener('mouseup', handleMouseUp);
        };
    }, [isDragging, handleInteraction, onScrubEnd]);

    const percentage = position * 100;

    return (
        <div className="timeline" ref={trackRef} onMouseDown={handleMouseDown}>
            <div className="timeline__track">
                <div className="timeline__rail">
                    <div
                        className="timeline__progress"
                        style={{ width: `${percentage}%` }}
                    />
                    <div
                        className="timeline__head"
                        style={{ left: `${percentage}%` }}
                    />
                </div>
                <div className="timeline__marks">
                    {[...Array(11)].map((_, i) => (
                        <div key={i} className="timeline__mark" />
                    ))}
                </div>
            </div>
        </div>
    );
}

// ═══════════════════════════════════════════════════════════════════════════
// SYSTEM STATE DISPLAY
// ═══════════════════════════════════════════════════════════════════════════

export function SystemState({ state }) {
    const [visible, setVisible] = useState(false);
    const [displayState, setDisplayState] = useState(state);
    const timeoutRef = useRef(null);

    useEffect(() => {
        // Only show state changes
        if (state !== displayState) {
            setDisplayState(state);
            setVisible(true);

            // Clear existing timeout
            if (timeoutRef.current) {
                clearTimeout(timeoutRef.current);
            }

            // Fade out after delay
            timeoutRef.current = setTimeout(() => {
                setVisible(false);
            }, 3000);
        }

        return () => {
            if (timeoutRef.current) {
                clearTimeout(timeoutRef.current);
            }
        };
    }, [state, displayState]);

    return (
        <div className={`system-state ${visible ? 'system-state--visible' : 'system-state--fading'}`}>
            {displayState}
        </div>
    );
}

// ═══════════════════════════════════════════════════════════════════════════
// SYSTEM AGE DISPLAY — LARGER
// ═══════════════════════════════════════════════════════════════════════════

export function SystemAge({ age }) {
    // Format age in human-readable time units with larger display
    const formatAge = (years) => {
        if (years < 0.01) {
            return { value: (years * 365).toFixed(1), unit: 'DAYS' };
        } else if (years < 1) {
            return { value: (years * 12).toFixed(1), unit: 'MONTHS' };
        } else if (years < 100) {
            return { value: years.toFixed(1), unit: 'YEARS' };
        } else if (years < 1000) {
            return { value: (years / 100).toFixed(1), unit: 'CENTURIES' };
        } else if (years < 1000000) {
            return { value: (years / 1000).toFixed(1), unit: 'MILLENNIA' };
        } else {
            return { value: (years / 1000000).toFixed(2), unit: 'MILLION YEARS' };
        }
    };

    const { value, unit } = formatAge(age);

    return (
        <div className="system-age">
            <span className="system-age__label">SYSTEM AGE</span>
            <span className="system-age__value">{value} <small style={{ fontSize: '0.5em', opacity: 0.7 }}>{unit}</small></span>
        </div>
    );
}

// ═══════════════════════════════════════════════════════════════════════════
// PAUSE INDICATOR
// ═══════════════════════════════════════════════════════════════════════════

export function PauseIndicator({ paused }) {
    return (
        <div className={`pause-indicator ${paused ? 'pause-indicator--visible' : ''}`}>
            <div className="pause-indicator__icon">
                <div className="pause-indicator__bar" />
                <div className="pause-indicator__bar" />
            </div>
        </div>
    );
}

// ═══════════════════════════════════════════════════════════════════════════
// BRAND
// ═══════════════════════════════════════════════════════════════════════════

export function Brand({ onBack }) {
    return (
        <div className="brand animate-fade-in">
            {onBack && (
                <button className="back-button" onClick={onBack} style={{ marginBottom: '0.5rem' }}>
                    <span className="back-button__arrow">←</span>
                    Back
                </button>
            )}
            <div className="brand__title">ENTROPY LAB</div>
            <div className="brand__subtitle animate-breathe">TEMPORAL COMPRESSION ACTIVE</div>
        </div>
    );
}

// ═══════════════════════════════════════════════════════════════════════════
// KEYBOARD HINTS
// ═══════════════════════════════════════════════════════════════════════════

export function KeyboardHints({ visible }) {
    return (
        <div className={`keyboard-hints ${visible ? 'keyboard-hints--visible' : ''}`}>
            <div className="keyboard-hint">
                <span className="keyboard-hint__key">SPACE</span>
                <span className="keyboard-hint__action">pause</span>
            </div>
            <div className="keyboard-hint">
                <span className="keyboard-hint__key">H</span>
                <span className="keyboard-hint__action">hide ui</span>
            </div>
        </div>
    );
}
