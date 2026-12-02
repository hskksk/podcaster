/** Read `channels.site` / `channels.note` from a Markdoc frontmatter block. */
export function channelEnabled(source: string, name: "site" | "note"): boolean {
  const front = source.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!front) return false;
  const lines = front[1].split(/\r?\n/);
  let inChannels = false;
  for (const line of lines) {
    if (/^channels:\s*$/.test(line)) {
      inChannels = true;
      continue;
    }
    if (!inChannels) continue;
    if (/^[A-Za-z]/.test(line)) break;
    const flag = line.match(new RegExp(`^\\s+${name}:\\s*(true|false)\\s*$`));
    if (flag) return flag[1] === "true";
  }
  return false;
}
