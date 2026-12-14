import "server-only";
import Groq from "groq-sdk";
import { z } from "zod";
import { pdfExtractionSchema, type PdfExtraction } from "./pdf-import";
import { pdfToText } from "./pdf-text";

export class PdfReadError extends Error {}

const MODEL = "openai/gpt-oss-120b";

export function pdfImportConfigured(): boolean {
  return !!process.env.GROQ_API_KEY;
}

const SYSTEM = `You copy the details of a host's own invitation (usually a PDF made in Canva) into a digital invitation. You get the PDF's text, page by page. Where the page has side-by-side columns, the text shows "[column 1 of 2]" with everything in the left column from top to bottom, then "[column 2 of 2]" with the right column, then "[end of columns]". A heading inside a column (e.g. "Candle", "Best Man") belongs to the names under it in that same column. " ... " joins short pieces on one line.

Entourage:
- Include every name printed, including the parents of the couple (often near the top of the first page, the groom's parents on the left and the bride's on the right). Name those groups "Parents of the Groom" and "Parents of the Bride" when you can tell which is which (e.g. a surname shared with the groom's attendants); otherwise "Parents".
- Every printed heading is its own group: Best Man, Maid/Matron of Honor, Groomsmen, Bridesmaids, Coin Bearer, Bible Bearer, Ring Bearer, Flower Girls and so on. Never merge two headings into one group, and skip pure section titles like "The Entourage" or "Little Ones".
- Best Man and Maid/Matron of Honor are always list groups of their own, even when printed under "Secondary Sponsors"; never put them in the Secondary Sponsors group.
- Principal sponsors printed as two columns under one heading are pairs: row k is the k-th name of column 1 (left) and the k-th name of column 2 (right).
- Candle, veil and cord sponsors go in one pairs group titled "Secondary Sponsors": one row per role, label = the role, left and right = the two names printed under that role.
- Other groups use the list layout, one name per row.

Wording:
- Copy names letter by letter as printed, including titles (Mr., Engr., Dr.) and middle initials. Write names printed in ALL CAPS in normal capitalization ("GERRY G. REYES" -> "Gerry G. Reyes"), keeping two-letter initials such as "DS." or "DG." in capitals. A zero inside a name ("Jacob 0. Reyes") is the letter O.
- Fix only obvious typos in headings (e.g. "Seecondary" -> "Secondary", "Viel" -> "Veil"), and mention each fix in checks.
- Never invent details: use null when something is not printed, and mention important missing details (e.g. no reception time) in checks. Also mention names that look inconsistent (e.g. the same child spelled two ways).
- Times are 24-hour HH:mm: "01:30 in the afternoon" is 13:30. Dates are YYYY-MM-DD.
- Many PDFs repeat a page with small changes; use each detail once.
- Turn guest notes (reserved seats, who is welcome at the ceremony, whom to contact and by when, directions) into a few short faq entries in the hosts' voice; don't repeat details shown elsewhere (date, venues, dress code). Never copy blanks meant to be filled in by hand (e.g. "___ seat(s)"): say "the seats reserved for you" instead.
- Attire colors: only list colors named in the text, with a matching #RRGGBB.`;

/** JSON Schema for Groq's strict mode: every property required, no extra properties. */
function strictSchema(): Record<string, unknown> {
  const schema = z.toJSONSchema(pdfExtractionSchema) as Record<string, unknown>;
  delete schema.$schema;
  const visit = (node: unknown) => {
    if (Array.isArray(node)) return node.forEach(visit);
    if (!node || typeof node !== "object") return;
    const o = node as Record<string, unknown>;
    if (o.type === "object" && o.properties) {
      o.additionalProperties = false;
      o.required = Object.keys(o.properties as object);
    }
    Object.values(o).forEach(visit);
  };
  visit(schema);
  return schema;
}

/** Reads an invitation PDF with Groq. Throws PdfReadError with a message for the host. */
export async function extractInvitationFromPdf(pdf: Uint8Array): Promise<PdfExtraction> {
  let text: string;
  try {
    ({ text } = await pdfToText(pdf));
  } catch (error) {
    console.error("pdf text extraction failed", String(error));
    throw new PdfReadError("We couldn't open this PDF. Check that it opens normally and isn't password-protected.");
  }
  if (text.replace(/--- Page \d+ ---|\s/g, "").length < 20) {
    throw new PdfReadError(
      "This PDF has no readable text (it may be made of pictures). In Canva, download it as “PDF Standard” or “PDF Print” with text, then try again.",
    );
  }

  const client = new Groq({ timeout: 60_000, maxRetries: 1 });
  const request = () =>
    client.chat.completions.create({
      model: MODEL,
      reasoning_effort: "medium",
      max_completion_tokens: 16000,
      messages: [
        { role: "system", content: SYSTEM },
        { role: "user", content: `Copy this invitation's details.\n\n${text}` },
      ],
      response_format: {
        type: "json_schema",
        json_schema: { name: "invitation_details", strict: true, schema: strictSchema() },
      },
    });

  let content: string | null | undefined;
  // Groq occasionally rejects its own answer as invalid JSON; one more try usually works.
  for (let attempt = 1; attempt <= 2 && content == null; attempt++) {
    try {
      content = (await request()).choices[0]?.message?.content;
    } catch (error) {
      // 429, or 413 when one request is over the plan's per-minute token allowance.
      if (error instanceof Groq.RateLimitError || (error instanceof Groq.APIError && error.status === 413)) {
        throw new PdfReadError("Too many PDFs are being read right now. Please try again in a minute.");
      }
      if (error instanceof Groq.BadRequestError && attempt === 1 && error.message.includes("json_validate_failed")) {
        console.warn("pdf import: invalid JSON from Groq, retrying");
        continue;
      }
      if (error instanceof Groq.APIError) {
        console.error("pdf import failed", error.status, error.message);
        throw new PdfReadError("Reading the PDF failed. Please try again.");
      }
      throw error;
    }
  }

  let json: unknown;
  try {
    json = JSON.parse(content ?? "");
  } catch {
    throw new PdfReadError("Reading the PDF failed. Please try again.");
  }
  const parsed = pdfExtractionSchema.safeParse(json);
  if (!parsed.success) {
    console.error("pdf import returned an unexpected shape", parsed.error.issues.slice(0, 3));
    throw new PdfReadError("Reading the PDF failed. Please try again.");
  }
  return parsed.data;
}
