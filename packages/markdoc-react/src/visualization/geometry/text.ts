// Conservative, deterministic text bounds: no browser measurement or font-loading
// dependency during SSR. CJK and wide Latin glyphs get a full em.
export function wrapLabel(value: string, width: number, fontSize = 14, wordBreaks = false): string[] {
  const lines: string[] = []
  for (const paragraph of value.split('\n')) {
    let line = '', used = 0
    for (const char of Array.from(paragraph)) {
      const advance = glyphAdvance(char, fontSize)
      if (line && used + advance > width) {
        const split = wordBreaks && char !== ' ' ? line.lastIndexOf(' ') : -1
        if (split > 0) {
          lines.push(line.slice(0, split).trimEnd())
          line = line.slice(split + 1)
          used = measureLabel(line, fontSize)
        } else {
          lines.push(line.trimEnd())
          line = ''
          used = 0
        }
      }
      if (!line && char === ' ') continue
      line += char
      used += advance
    }
    lines.push(line.trimEnd())
  }
  return lines
}

function glyphAdvance(char: string, fontSize: number): number {
  return /^[a-z0-9.,:;!| ]$/i.test(char) && !/[MWmw]/.test(char) ? fontSize * .78 : fontSize
}

export function measureLabel(value: string, fontSize: number): number {
  return Array.from(value).reduce((width, char) => width + glyphAdvance(char, fontSize), 0)
}
