// PSX-SPX SPU sample blocks and predictors: https://psx-spx.consoledev.net/soundprocessingunitspu/
// https://psx-spx.consoledev.net/cdromformat/ (decode_28_nibbles)
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v))

// Encode one mono VAG. Search all five predictors with reconstructed sample
// history so quantisation error doesn't accumulate across 28-sample blocks.
export function encode(input, hz) {
  const coeffs = [[0,0],[60,0],[115,-52],[98,-55],[122,-60]]
  const blocks = Math.ceil(input.length / 56)
  const file = Buffer.alloc(48 + blocks * 16)
  file.write('VAGp')
  file.writeUInt32BE(32,4)
  file.writeUInt32BE(blocks * 16,12)
  file.writeUInt32BE(hz,16)
  let prev = 0, older = 0
  const trial = new Int8Array(28)
  for (let n = 0; n < blocks; n++) {
    let best = Infinity, last, second
    const dest = 48 + n * 16
    for (const [filter, [a,b]] of coeffs.entries()) {
      for (let shift = 0; shift <= 12; shift++) {
        const step = 1 << (12 - shift)
        let h1 = prev, h2 = older, error = 0
        for (let i = 0; i < 28; i++) {
          const offset = n * 56 + 2 * i
          const x = offset < input.length ? input.readInt16LE(offset) : 0
          const predicted = Math.trunc((a*h1 + b*h2) / 64)
          const q = clamp(Math.round((x - predicted) / step), -8, 7)
          trial[i] = q & 15
          h2 = h1
          h1 = clamp(predicted + step*q, -32768, 32767)
          error += (x - h1) ** 2
          if (error >= best) break
        }
        if (error >= best) continue
        best = error
        last = h1
        second = h2
        file[dest] = (filter << 4) | shift
        for (let i = 0; i < 14; i++) file[dest+2+i] = trial[2*i] | (trial[2*i+1] << 4)
      }
    }
    prev = last
    older = second
  }
  file[file.length-15] = 1
  return file
}
