/**
 * Hosts can wrap a short phrase in *asterisks* to show it in the script accent
 * font. This is the only formatting supported: text is split into plain
 * segments and rendered by React, never as HTML.
 */
export type TextSegment = { text: string; emphasis: boolean };

export function parseEmphasis(input: string): TextSegment[] {
  const segments: TextSegment[] = [];
  const pattern = /\*([^*\n]{1,140})\*/g;
  let last = 0;
  for (const match of input.matchAll(pattern)) {
    const index = match.index ?? 0;
    if (index > last) segments.push({ text: input.slice(last, index), emphasis: false });
    segments.push({ text: match[1], emphasis: true });
    last = index + match[0].length;
  }
  if (last < input.length) segments.push({ text: input.slice(last), emphasis: false });
  return segments;
}
