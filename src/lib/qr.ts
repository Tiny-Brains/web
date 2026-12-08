// Minimal ISO/IEC 18004 QR Code encoder (byte mode, ECC level M, versions 1-10, up to 213 bytes).
// Runs entirely in the browser so verification URLs are never sent to a third-party QR service.
// Follows Nayuki's qrcodegen layout (MIT).

const ECC_PER_BLOCK = [-1, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26]
const NUM_BLOCKS = [-1, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5]

function rawModules(v: number): number {
  let r = (16 * v + 128) * v + 64
  if (v >= 2) {
    const n = Math.floor(v / 7) + 2
    r -= (25 * n - 10) * n - 55
    if (v >= 7) r -= 36
  }
  return r
}

function dataCodewords(v: number): number {
  return Math.floor(rawModules(v) / 8) - ECC_PER_BLOCK[v] * NUM_BLOCKS[v]
}

function gfMul(x: number, y: number): number {
  let z = 0
  for (let i = 7; i >= 0; i--) {
    z = (z << 1) ^ ((z >>> 7) * 0x11d)
    z ^= ((y >>> i) & 1) * x
  }
  return z
}

function rsDivisor(deg: number): number[] {
  const r = new Array<number>(deg).fill(0)
  r[deg - 1] = 1
  let root = 1
  for (let i = 0; i < deg; i++) {
    for (let j = 0; j < r.length; j++) {
      r[j] = gfMul(r[j], root)
      if (j + 1 < r.length) r[j] ^= r[j + 1]
    }
    root = gfMul(root, 0x02)
  }
  return r
}

function rsRemainder(data: number[], div: number[]): number[] {
  const r = div.map(() => 0)
  for (const b of data) {
    const f = b ^ (r.shift() ?? 0)
    r.push(0)
    div.forEach((c, i) => {
      r[i] ^= gfMul(c, f)
    })
  }
  return r
}

function alignPositions(v: number, size: number): number[] {
  if (v === 1) return []
  const n = Math.floor(v / 7) + 2
  const step = Math.ceil((v * 4 + 4) / (n * 2 - 2)) * 2
  const out = [6]
  for (let p = size - 7; out.length < n; p -= step) out.splice(1, 0, p)
  return out
}

const MASKS: ((x: number, y: number) => boolean)[] = [
  (x, y) => (x + y) % 2 === 0,
  (_x, y) => y % 2 === 0,
  (x) => x % 3 === 0,
  (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
  (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
  (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
]

export function encodeQr(text: string): { size: number; modules: boolean[][] } | null {
  const bytes = Array.from(new TextEncoder().encode(text))
  let v = 1
  for (; v <= 10; v++) {
    const ccBits = v < 10 ? 8 : 16
    if (4 + ccBits + bytes.length * 8 <= dataCodewords(v) * 8) break
  }
  if (v > 10) return null

  const bits: number[] = []
  const put = (val: number, len: number) => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1)
  }
  put(0b0100, 4)
  put(bytes.length, v < 10 ? 8 : 16)
  bytes.forEach((b) => put(b, 8))
  const cap = dataCodewords(v) * 8
  put(0, Math.min(4, cap - bits.length))
  put(0, (8 - (bits.length % 8)) % 8)
  for (let pad = 0xec; bits.length < cap; pad ^= 0xec ^ 0x11) put(pad, 8)

  const data: number[] = []
  for (let i = 0; i < bits.length; i += 8) {
    data.push(parseInt(bits.slice(i, i + 8).join(''), 2))
  }

  const nb = NUM_BLOCKS[v]
  const ecl = ECC_PER_BLOCK[v]
  const raw = Math.floor(rawModules(v) / 8)
  const nShort = nb - (raw % nb)
  const shortLen = Math.floor(raw / nb)
  const div = rsDivisor(ecl)
  const blocks: number[][] = []
  for (let i = 0, k = 0; i < nb; i++) {
    const dat = data.slice(k, k + shortLen - ecl + (i < nShort ? 0 : 1))
    k += dat.length
    const ecc = rsRemainder(dat, div)
    if (i < nShort) dat.push(0)
    blocks.push(dat.concat(ecc))
  }
  const code: number[] = []
  for (let i = 0; i < blocks[0].length; i++) {
    blocks.forEach((b, j) => {
      if (i !== shortLen - ecl || j >= nShort) code.push(b[i])
    })
  }

  const size = v * 4 + 17
  const mod = Array.from({ length: size }, () => new Array<boolean>(size).fill(false))
  const fn = Array.from({ length: size }, () => new Array<boolean>(size).fill(false))
  const set = (x: number, y: number, dark: boolean) => {
    mod[y][x] = dark
    fn[y][x] = true
  }

  for (let i = 0; i < size; i++) {
    set(6, i, i % 2 === 0)
    set(i, 6, i % 2 === 0)
  }
  for (const [cx, cy] of [
    [3, 3],
    [size - 4, 3],
    [3, size - 4],
  ]) {
    for (let dy = -4; dy <= 4; dy++) {
      for (let dx = -4; dx <= 4; dx++) {
        const d = Math.max(Math.abs(dx), Math.abs(dy))
        const x = cx + dx
        const y = cy + dy
        if (x >= 0 && x < size && y >= 0 && y < size) set(x, y, d !== 2 && d !== 4)
      }
    }
  }

  const ap = alignPositions(v, size)
  const last = ap.length - 1
  ap.forEach((ax, i) =>
    ap.forEach((ay, j) => {
      if ((i === 0 && j === 0) || (i === 0 && j === last) || (i === last && j === 0)) return
      for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          set(ax + dx, ay + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1)
        }
      }
    }),
  )

  const formatBits = (mask: number) => {
    const d = mask
    let r = d
    for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537)
    const b = ((d << 10) | r) ^ 0x5412
    const bit = (idx: number) => ((b >>> idx) & 1) === 1
    for (let i = 0; i <= 5; i++) set(8, i, bit(i))
    set(8, 7, bit(6))
    set(8, 8, bit(7))
    set(7, 8, bit(8))
    for (let i = 9; i < 15; i++) set(14 - i, 8, bit(i))
    for (let i = 0; i < 8; i++) set(size - 1 - i, 8, bit(i))
    for (let i = 8; i < 15; i++) set(8, size - 15 + i, bit(i))
    set(8, size - 8, true)
  }

  formatBits(0)
  if (v >= 7) {
    let r = v
    for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1f25)
    const b = (v << 12) | r
    for (let i = 0; i < 18; i++) {
      const dark = ((b >>> i) & 1) === 1
      const a = size - 11 + (i % 3)
      const c = Math.floor(i / 3)
      set(a, c, dark)
      set(c, a, dark)
    }
  }

  let bitIdx = 0
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5
    for (let vert = 0; vert < size; vert++) {
      for (let j = 0; j < 2; j++) {
        const x = right - j
        const up = ((right + 1) & 2) === 0
        const y = up ? size - 1 - vert : vert
        if (!fn[y][x] && bitIdx < code.length * 8) {
          mod[y][x] = ((code[bitIdx >>> 3] >>> (7 - (bitIdx & 7))) & 1) === 1
          bitIdx++
        }
      }
    }
  }

  const applyMask = (m: number) => {
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        if (!fn[y][x] && MASKS[m](x, y)) mod[y][x] = !mod[y][x]
      }
    }
  }

  const penalty = () => {
    let p = 0
    let dark = 0
    for (let a = 0; a < size; a++) {
      for (const row of [true, false]) {
        let run = 1
        for (let b = 1; b <= size; b++) {
          const same = b < size && (row ? mod[a][b] === mod[a][b - 1] : mod[b][a] === mod[b - 1][a])
          if (same) run++
          else {
            if (run >= 5) p += run - 2
            run = 1
          }
        }
      }
    }
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        if (mod[y][x]) dark++
        if (x < size - 1 && y < size - 1) {
          const cell = mod[y][x]
          if (cell === mod[y][x + 1] && cell === mod[y + 1][x] && cell === mod[y + 1][x + 1]) p += 3
        }
      }
    }
    const total = size * size
    return p + (Math.ceil(Math.abs(dark * 20 - total * 10) / total) - 1) * 10
  }

  let best = 0
  let bestP = Infinity
  for (let m = 0; m < 8; m++) {
    applyMask(m)
    formatBits(m)
    const p = penalty()
    if (p < bestP) {
      bestP = p
      best = m
    }
    applyMask(m)
  }
  applyMask(best)
  formatBits(best)
  return { size, modules: mod }
}

export function qrSvgPath(text: string): { viewSize: number; d: string } | null {
  const qr = encodeQr(text)
  if (!qr) return null
  const q = 4
  const viewSize = qr.size + q * 2
  let d = ''
  qr.modules.forEach((row, y) =>
    row.forEach((on, x) => {
      if (on) d += `M${x + q} ${y + q}h1v1h-1z`
    }),
  )
  return { viewSize, d }
}
