/**
 * Extracts one versioned section from CHANGELOG.md without the link
 * definitions at the bottom of the file.
 */
export function extractChangelogSection(text, version) {
  const lines = text.split(/\r?\n/)
  const start = lines.findIndex((line) => line.startsWith(`## [${version}]`))
  if (start === -1) return null
  let end = lines.findIndex(
    (line, index) => index > start && (line.startsWith('## [') || /^\[[^\]]+\]:/.test(line))
  )
  if (end === -1) end = lines.length
  return lines
    .slice(start + 1, end)
    .join('\n')
    .trim()
}
