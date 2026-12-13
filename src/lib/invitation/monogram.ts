/**
 * Initials for the invitation's monogram seal:
 * "Miguel & Isabela" → "M&I", "Jonathan Quiles" → "JQ", "Ana" → "A".
 */
export function monogram(hostNames: string): string {
  const letter = (word: string) => word.match(/\p{L}/u)?.[0]?.toUpperCase() ?? "";
  const people = hostNames
    .split(/\s*(?:&|\+|\band\b|\bat\b|,)\s*/i)
    .map((p) => p.trim())
    .filter(Boolean);
  if (people.length >= 2) return people.slice(0, 2).map((p) => letter(p)).join("&");
  const words = (people[0] ?? "").split(/\s+/).filter(Boolean);
  if (words.length === 0) return "";
  if (words.length === 1) return letter(words[0]);
  return letter(words[0]) + letter(words[words.length - 1]);
}
