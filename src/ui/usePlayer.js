// Start / pause / resume / reset / step / speed control for animations.
import { useEffect, useState } from 'react';
export const SPEEDS = [0.5, 1, 2, 4, 10, 30]; // steps per second
export function usePlayer(total, resetKey) {
    const [idx, setIdx] = useState(0);
    const [playing, setPlaying] = useState(false);
    const [started, setStarted] = useState(false);
    const [speedIdx, setSpeedIdx] = useState(2);
    useEffect(() => {
        setIdx(0);
        setPlaying(false);
        setStarted(false);
    }, [resetKey]);
    useEffect(() => {
        if (!playing)
            return;
        if (idx >= total - 1) {
            setPlaying(false);
            return;
        }
        const t = setTimeout(() => setIdx((i) => Math.min(i + 1, total - 1)), 1000 / SPEEDS[speedIdx]);
        return () => clearTimeout(t);
    }, [playing, idx, total, speedIdx]);
    const atEnd = idx >= total - 1;
    return {
        idx,
        total,
        playing,
        started,
        atEnd,
        speedIdx,
        setSpeedIdx,
        toggle() {
            if (!playing && atEnd)
                setIdx(0);
            setStarted(true);
            setPlaying((p) => !p);
        },
        step() {
            setPlaying(false);
            setStarted(true);
            setIdx((i) => Math.min(i + 1, total - 1));
        },
        back() {
            setPlaying(false);
            setIdx((i) => Math.max(i - 1, 0));
        },
        reset() {
            setPlaying(false);
            setStarted(false);
            setIdx(0);
        },
        end() {
            setPlaying(false);
            setStarted(true);
            setIdx(total - 1);
        },
        seek(i) {
            setPlaying(false);
            setStarted(true);
            setIdx(Math.max(0, Math.min(total - 1, i)));
        },
    };
}
