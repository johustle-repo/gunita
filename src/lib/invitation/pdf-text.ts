import { extractTextItems, getDocumentProxy } from "unpdf";

/** Pages read from one PDF, at most. */
export const MAX_PAGES = 12;
/** Characters of text sent on, at most (a long invitation is ~5,000). */
export const MAX_CHARS = 20_000;

type Item = { str: string; x: number; y: number; width: number; fontSize: number };

/**
 * Rebuilds a page's rows from the position of every piece of text. Each row
 * is a list of cells: pieces far apart on the same line (two columns) become
 * separate cells.
 */
export function layoutRows(items: Item[]): string[][] {
  const pieces = items.filter((i) => i.str.trim() !== "").sort((a, b) => b.y - a.y || a.x - b.x);
  const lines: Item[][] = [];
  for (const piece of pieces) {
    const line = lines.at(-1);
    const tolerance = Math.max(2, Math.min(piece.fontSize, line?.[0].fontSize ?? piece.fontSize) * 0.5);
    if (line && Math.abs(line[0].y - piece.y) <= tolerance) line.push(piece);
    else lines.push([piece]);
  }
  return lines.map((line) => {
    line.sort((a, b) => a.x - b.x);
    const cells: string[] = [];
    let end = -Infinity;
    for (const piece of line) {
      const gap = piece.x - end;
      const text = piece.str.trim();
      if (cells.length === 0 || gap > Math.max(piece.fontSize, 8) * 1.5) cells.push(text);
      else cells[cells.length - 1] += (gap > 1 ? " " : "") + text;
      end = piece.x + piece.width;
    }
    return cells;
  });
}

/**
 * Page text for the AI. Two or more rows in a row with the same number of
 * columns (e.g. "Candle | Cord" and the names under each) are written out one
 * column at a time, so every heading stays directly above its own names.
 */
export function pageText(rows: string[][]): string {
  const out: string[] = [];
  let i = 0;
  while (i < rows.length) {
    const cols = rows[i].length;
    let j = i + 1;
    if (cols > 1) while (j < rows.length && rows[j].length === cols) j++;
    if (cols > 1 && j - i >= 2) {
      for (let c = 0; c < cols; c++) {
        out.push(`[column ${c + 1} of ${cols}]`);
        for (let r = i; r < j; r++) out.push(rows[r][c]);
      }
      out.push("[end of columns]");
      i = j;
    } else {
      out.push(rows[i].join(" ... "));
      i++;
    }
  }
  return out.join("\n");
}

/** The text of a PDF, page by page. Empty when the PDF has no text layer. */
export async function pdfToText(bytes: Uint8Array): Promise<{ text: string; pages: number }> {
  const pdf = await getDocumentProxy(bytes);
  const pages = Math.min(pdf.numPages, MAX_PAGES);
  const { items } = await extractTextItems(pdf, { pages: Array.from({ length: pages }, (_, i) => i + 1) });
  const text = items
    .map((page, i) => {
      const rows = layoutRows(page);
      return rows.length > 0 ? `--- Page ${i + 1} ---\n${pageText(rows)}` : "";
    })
    .filter(Boolean)
    .join("\n\n")
    .slice(0, MAX_CHARS);
  return { text, pages: pdf.numPages };
}
