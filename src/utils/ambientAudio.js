// Procedural Web Audio API ambient soundscape — zero external audio files.
// Channels: rain (filtered noise), cityHum (warm harmonic drone), uiClicks (subtle tactile blip).

class AmbientAudioEngine {
  constructor() {
    this.ctx = null
    this.master = null
    this.rainGain = null
    this.humGain = null
    this.noiseBuffer = null
    this.initialized = false
    this.enabled = false
    this.volumes = {
      rain: 0.45,
      hum: 0.25,
      ui: 0.4,
    }
    this.weather = 'dusk'
  }

  ensureContext() {
    if (this.initialized) return true
    if (typeof window === 'undefined') return false
    const AudioCtx = window.AudioContext || window.webkitAudioContext
    if (!AudioCtx) return false

    const ctx = new AudioCtx()
    this.ctx = ctx

    const master = ctx.createGain()
    master.gain.value = 0.0001
    master.connect(ctx.destination)
    this.master = master

    // Generate 3s of seamless-ish pink-tinted noise for rain & thunder
    const sampleRate = ctx.sampleRate
    const length = sampleRate * 3
    const buffer = ctx.createBuffer(2, length, sampleRate)
    for (let ch = 0; ch < 2; ch += 1) {
      const data = buffer.getChannelData(ch)
      let b0 = 0; let b1 = 0; let b2 = 0; let b3 = 0; let b4 = 0; let b5 = 0; let b6 = 0
      for (let i = 0; i < length; i += 1) {
        const white = Math.random() * 2 - 1
        b0 = 0.99886 * b0 + white * 0.0555179
        b1 = 0.99332 * b1 + white * 0.0750759
        b2 = 0.96900 * b2 + white * 0.1538520
        b3 = 0.86650 * b3 + white * 0.3104856
        b4 = 0.55000 * b4 + white * 0.5329522
        b5 = -0.7616 * b5 - white * 0.0168980
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.045
        b6 = white * 0.115926
      }
    }
    this.noiseBuffer = buffer

    // Rain channel: layered bandpass + highpass for airy droplet texture
    const rainSource = ctx.createBufferSource()
    rainSource.buffer = buffer
    rainSource.loop = true

    const rainFilter = ctx.createBiquadFilter()
    rainFilter.type = 'bandpass'
    rainFilter.frequency.value = 1400
    rainFilter.Q.value = 0.55
    this.rainFilter = rainFilter

    const rainHigh = ctx.createBiquadFilter()
    rainHigh.type = 'highshelf'
    rainHigh.frequency.value = 3200
    rainHigh.gain.value = 2.5

    const rainGain = ctx.createGain()
    rainGain.gain.value = 0
    rainSource.connect(rainFilter)
    rainFilter.connect(rainHigh)
    rainHigh.connect(rainGain)
    rainGain.connect(master)
    rainSource.start()
    this.rainGain = rainGain

    // City hum channel: warm distant fifth drone softened through low-pass
    const humGain = ctx.createGain()
    humGain.gain.value = 0
    const humFilter = ctx.createBiquadFilter()
    humFilter.type = 'lowpass'
    humFilter.frequency.value = 165

    const oscA = ctx.createOscillator()
    oscA.type = 'triangle'
    oscA.frequency.value = 55 // A1

    const oscB = ctx.createOscillator()
    oscB.type = 'sine'
    oscB.frequency.value = 82.41 // E2

    const oscAGain = ctx.createGain()
    oscAGain.gain.value = 0.07
    const oscBGain = ctx.createGain()
    oscBGain.gain.value = 0.045

    oscA.connect(oscAGain)
    oscB.connect(oscBGain)
    oscAGain.connect(humFilter)
    oscBGain.connect(humFilter)
    humFilter.connect(humGain)
    humGain.connect(master)
    oscA.start()
    oscB.start()
    this.humGain = humGain

    this.initialized = true
    return true
  }

  getWeatherRainMultiplier() {
    if (this.weather === 'storm') return 1.15
    if (this.weather === 'drizzle') return 0.65
    return 0.16 // subtle distant rooftop wind/mist in calm Dusk
  }

  applyGains() {
    if (!this.initialized || !this.ctx) return
    const now = this.ctx.currentTime
    const targetMaster = this.enabled ? 1.0 : 0.0001
    this.master.gain.cancelScheduledValues(now)
    this.master.gain.setTargetAtTime(targetMaster, now, 0.18)

    const rainTarget = this.volumes.rain * this.getWeatherRainMultiplier() * 0.72
    this.rainGain.gain.setTargetAtTime(rainTarget, now, 0.35)
    this.rainFilter.frequency.setTargetAtTime(
      this.weather === 'storm' ? 1150 : this.weather === 'drizzle' ? 1650 : 880,
      now,
      0.4
    )
    this.humGain.gain.setTargetAtTime(this.volumes.hum * 0.55, now, 0.3)
  }

  async setEnabled(next) {
    if (next) {
      if (!this.ensureContext()) return false
      if (this.ctx.state === 'suspended') {
        try {
          await this.ctx.resume()
        } catch {
          return false
        }
      }
    }
    this.enabled = Boolean(next)
    this.applyGains()
    if (this.enabled) this.playUiClick(520)
    return this.enabled
  }

  setVolume(channel, value) {
    const clamped = Math.max(0, Math.min(1, Number(value) || 0))
    this.volumes[channel] = clamped
    this.applyGains()
  }

  setWeather(weather) {
    this.weather = weather
    this.applyGains()
  }

  playUiClick(freq = 640) {
    if (!this.enabled || !this.initialized || this.volumes.ui <= 0.01) return
    try {
      const now = this.ctx.currentTime
      const osc = this.ctx.createOscillator()
      const gain = this.ctx.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(freq, now)
      osc.frequency.exponentialRampToValueAtTime(freq * 1.35, now + 0.045)
      gain.gain.setValueAtTime(this.volumes.ui * 0.06, now)
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.065)
      osc.connect(gain)
      gain.connect(this.master)
      osc.start(now)
      osc.stop(now + 0.07)
    } catch {
      /* ignore audio scheduling errors */
    }
  }

  playThunder() {
    if (!this.enabled || !this.initialized || !this.noiseBuffer) return
    try {
      const now = this.ctx.currentTime
      const src = this.ctx.createBufferSource()
      src.buffer = this.noiseBuffer
      const filter = this.ctx.createBiquadFilter()
      filter.type = 'lowpass'
      filter.frequency.setValueAtTime(210, now)
      filter.frequency.exponentialRampToValueAtTime(55, now + 2.4)
      const gain = this.ctx.createGain()
      gain.gain.setValueAtTime(0.001, now)
      gain.gain.linearRampToValueAtTime(0.55 * Math.max(0.25, this.volumes.rain), now + 0.14)
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.8)
      src.connect(filter)
      filter.connect(gain)
      gain.connect(this.master)
      src.start(now)
      src.stop(now + 2.9)
    } catch {
      /* ignore */
    }
  }

  // Doppler-inspired stereo train pass whoosh reusing the cached pink-noise buffer.
  playTrainPass({ panStart = -0.82, panEnd = 0.82, duration = 2.6 } = {}) {
    if (!this.enabled || !this.initialized || !this.noiseBuffer) return
    const vol = Math.max(0.15, this.volumes.hum * 0.7 + this.volumes.rain * 0.3)
    try {
      const now = this.ctx.currentTime
      const src = this.ctx.createBufferSource()
      src.buffer = this.noiseBuffer
      src.loop = true

      // Bandpass Doppler pitch shift (approach -> peak -> recede)
      const bp = this.ctx.createBiquadFilter()
      bp.type = 'bandpass'
      bp.Q.value = 1.6
      bp.frequency.setValueAtTime(340, now)
      bp.frequency.exponentialRampToValueAtTime(860, now + duration * 0.42)
      bp.frequency.exponentialRampToValueAtTime(210, now + duration)

      // Subtle low rail rumble layer
      const rumble = this.ctx.createBiquadFilter()
      rumble.type = 'lowpass'
      rumble.frequency.setValueAtTime(140, now)

      const gain = this.ctx.createGain()
      gain.gain.setValueAtTime(0.0001, now)
      gain.gain.linearRampToValueAtTime(0.32 * vol, now + duration * 0.38)
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration)

      const rumbleGain = this.ctx.createGain()
      rumbleGain.gain.setValueAtTime(0.0001, now)
      rumbleGain.gain.linearRampToValueAtTime(0.24 * vol, now + duration * 0.42)
      rumbleGain.gain.exponentialRampToValueAtTime(0.0001, now + duration)

      const panner = typeof this.ctx.createStereoPanner === 'function' ? this.ctx.createStereoPanner() : null
      if (panner) {
        panner.pan.setValueAtTime(panStart, now)
        panner.pan.linearRampToValueAtTime(panEnd, now + duration)
      }

      const outNode = panner || this.master
      if (panner) panner.connect(this.master)

      src.connect(bp)
      bp.connect(gain)
      gain.connect(outNode)

      src.connect(rumble)
      rumble.connect(rumbleGain)
      rumbleGain.connect(outNode)

      src.start(now)
      src.stop(now + duration + 0.08)
    } catch {
      /* ignore audio scheduling errors */
    }
  }
}

export const ambientAudio = new AmbientAudioEngine()
