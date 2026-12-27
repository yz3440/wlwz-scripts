export interface DiffToken {
  op: "eq" | "del" | "ins"
  text: string
}

/**
 * Character-level LCS diff between raw OCR string and cleaned subtitle string.
 * Merges consecutive identical operations for crisp rendering.
 */
export function computeCharDiff(before: string, after: string): DiffToken[] {
  const a = Array.from(before)
  const b = Array.from(after)
  const n = a.length
  const m = b.length

  if (n === 0 && m === 0) return []
  if (n === 0) return [{ op: "ins", text: after }]
  if (m === 0) return [{ op: "del", text: before }]

  // Guard against extreme strings
  if (n * m > 20000) {
    if (before === after) return [{ op: "eq", text: after }]
    return [
      { op: "del", text: before },
      { op: "ins", text: after },
    ]
  }

  const dp: Uint16Array[] = Array.from(
    { length: n + 1 },
    () => new Uint16Array(m + 1),
  )
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      if (a[i] === b[j]) {
        dp[i][j] = dp[i + 1][j + 1] + 1
      } else {
        dp[i][j] = dp[i + 1][j] >= dp[i][j + 1] ? dp[i + 1][j] : dp[i][j + 1]
      }
    }
  }

  const tokens: DiffToken[] = []
  const push = (op: DiffToken["op"], ch: string) => {
    const last = tokens[tokens.length - 1]
    if (last && last.op === op) last.text += ch
    else tokens.push({ op, text: ch })
  }

  let i = 0
  let j = 0
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      push("eq", a[i])
      i++
      j++
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      push("del", a[i])
      i++
    } else {
      push("ins", b[j])
      j++
    }
  }
  while (i < n) {
    push("del", a[i])
    i++
  }
  while (j < m) {
    push("ins", b[j])
    j++
  }
  return tokens
}

/**
 * Character coverage (LCS matched chars / len(srtText no spaces)), matching AGENTS.md.
 */
export function computeCoverage(srtText: string, textToMatch: string): number {
  const a = Array.from((srtText || "").replace(/\s+/g, ""))
  const b = Array.from((textToMatch || "").replace(/\s+/g, ""))
  if (!a.length || !b.length) return 0
  let prev = new Uint16Array(b.length + 1)
  for (let i = 1; i <= a.length; i++) {
    const cur = new Uint16Array(b.length + 1)
    for (let j = 1; j <= b.length; j++) {
      if (a[i - 1] === b[j - 1]) cur[j] = prev[j - 1] + 1
      else cur[j] = prev[j] >= cur[j - 1] ? prev[j] : cur[j - 1]
    }
    prev = cur
  }
  return prev[b.length] / a.length
}
