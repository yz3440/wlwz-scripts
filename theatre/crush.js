// Mono sample-and-hold followed by signed amplitude quantisation. Keep phase
// between render quanta, including when the hardware rate is not a multiple.
class VoiceCrusher extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [
      { name: 'hz', defaultValue: 11025, minValue: 3000, maxValue: 24000, automationRate: 'k-rate' },
      { name: 'bits', defaultValue: 8, minValue: 3, maxValue: 16, automationRate: 'k-rate' },
    ]
  }
  phase = 1
  held = 0
  process(inputs, outputs, parameters) {
    const x = inputs[0][0], y = outputs[0][0]
    if (!x) {
      this.phase = 1
      this.held = 0
      return true
    }
    const increment = Math.min(1, parameters.hz[0] / sampleRate)
    const steps = 2 ** (Math.round(parameters.bits[0]) - 1)
    for (let i = 0; i < y.length; i++) {
      if (this.phase >= 1) {
        this.phase -= 1
        this.held = Math.round(x[i] * steps) / steps
      }
      y[i] = this.held
      this.phase += increment
    }
    return true
  }
}
registerProcessor('voice-crusher', VoiceCrusher)
