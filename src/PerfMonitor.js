// PerfMonitor: Unified Telemetry & F2 Section Timing Breakdown (120-Frame Window, GC Hitch Counter, Memory & Audio)

export class PerfMonitor {
  constructor() {
    this.frameSamples = new Float32Array(120);
    this.sampleCount = 0;
    this.cursor = 0;
    this.fps = 60;
    this.avgFrameMs = 16.6;
    this.worstFrameMs = 16.6;
    this.gcHitches = 0; // active frames > 40ms

    this.simMs = 0;
    this.renderMs = 0;
    this.drawCalls = 0;

    this.visibleCharacters = 0;
    this.totalCharacters = 0;
    this.activeMonsters = 0;
    this.activeParticles = 0;
    this.activeAudioVoices = 0;

    this._domWritesThisSec = 0;
    this._domWindowStart = 0;
    this.domUpdatesPerSec = 0;

    this.qualityLevel = 4; // 4=High, 3=Balanced+, 2=Balanced, 1=Low
    this.qualityLabel = 'high';

    this.sections = {
      ocean: 0,
      islands: 0,
      buildings: 0,
      characters: 0,
      monsters: 0,
      particles: 0,
      lighting: 0,
      uiMinimap: 0
    };
  }

  markDomWrite(count = 1) {
    this._domWritesThisSec += count;
  }

  recordFrame(nowMs, wallDtMs, activeCpuMs, isFocused = true, isPaused = false) {
    if (nowMs - this._domWindowStart >= 1000) {
      const elapsedSec = Math.max(0.2, (nowMs - this._domWindowStart) / 1000);
      this.domUpdatesPerSec = Math.round(this._domWritesThisSec / elapsedSec);
      this._domWritesThisSec = 0;
      this._domWindowStart = nowMs;
    }

    // Track last 120 active frames (ignore hidden/tab-return pauses)
    const sample = wallDtMs > 0 ? Math.min(wallDtMs, 250) : activeCpuMs;
    if (isFocused && !isPaused) {
      this.frameSamples[this.cursor] = sample;
      this.cursor = (this.cursor + 1) % 120;
      if (this.sampleCount < 120) this.sampleCount++;

      let sum = 0;
      let worst = 0;
      for (let i = 0; i < this.sampleCount; i++) {
        const v = this.frameSamples[i];
        sum += v;
        if (v > worst) worst = v;
      }
      this.avgFrameMs = sum / (this.sampleCount || 1);
      this.worstFrameMs = worst;
      this.fps = Math.min(120, Math.round(1000 / Math.max(1, this.avgFrameMs)));
      if (sample > 40) {
        this.gcHitches++;
      }
    }
  }

  getJsHeapMB() {
    if (typeof performance !== 'undefined' && performance.memory && performance.memory.usedJSHeapSize) {
      return +(performance.memory.usedJSHeapSize / (1024 * 1024)).toFixed(1);
    }
    return null;
  }
}
