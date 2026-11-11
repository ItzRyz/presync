/**
 * Audio cue synthesizer using Web Audio API for scanner events.
 * Zero external audio files or dependencies.
 */

class SoundEffects {
    private ctx: AudioContext | null = null;
    private soundEnabled = true;

    constructor() {
        if (typeof window !== 'undefined') {
            const saved = localStorage.getItem('presync:sound_enabled');
            this.soundEnabled = saved !== null ? saved === 'true' : true;
        }
    }

    private getContext(): AudioContext | null {
        if (typeof window === 'undefined') return null;
        if (!this.ctx) {
            const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
            if (AudioCtx) {
                this.ctx = new AudioCtx();
            }
        }
        if (this.ctx && this.ctx.state === 'suspended') {
            void this.ctx.resume();
        }
        return this.ctx;
    }

    public isEnabled(): boolean {
        return this.soundEnabled;
    }

    public setEnabled(enabled: boolean): void {
        this.soundEnabled = enabled;
        if (typeof window !== 'undefined') {
            localStorage.setItem('presync:sound_enabled', String(enabled));
        }
    }

    public toggle(): boolean {
        this.setEnabled(!this.soundEnabled);
        return this.soundEnabled;
    }

    /**
     * Crisp positive chime: 880Hz (A5) -> 1320Hz (E6) sine wave
     */
    public playSuccess(): void {
        if (!this.soundEnabled) return;
        const ctx = this.getContext();
        if (!ctx) return;

        try {
            const now = ctx.currentTime;
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();

            osc.type = 'sine';
            osc.frequency.setValueAtTime(880, now);
            osc.frequency.exponentialRampToValueAtTime(1320, now + 0.08);

            gain.gain.setValueAtTime(0.001, now);
            gain.gain.exponentialRampToValueAtTime(0.25, now + 0.02);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);

            osc.connect(gain);
            gain.connect(ctx.destination);

            osc.start(now);
            osc.stop(now + 0.18);
        } catch {
            // Audio context not allowed yet
        }
    }

    /**
     * Negative low warning buzz: 220Hz -> 160Hz sawtooth
     */
    public playError(): void {
        if (!this.soundEnabled) return;
        const ctx = this.getContext();
        if (!ctx) return;

        try {
            const now = ctx.currentTime;
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();

            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(220, now);
            osc.frequency.linearRampToValueAtTime(160, now + 0.22);

            gain.gain.setValueAtTime(0.001, now);
            gain.gain.exponentialRampToValueAtTime(0.2, now + 0.03);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

            osc.connect(gain);
            gain.connect(ctx.destination);

            osc.start(now);
            osc.stop(now + 0.25);
        } catch {
            // Audio context not allowed yet
        }
    }
}

export const soundEffects = new SoundEffects();
