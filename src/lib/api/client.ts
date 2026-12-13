import "server-only";

/**
 * Server-side client for the Gunita PHP API on Hostinger. Only the Next.js
 * server talks to the API; the shared secret never reaches the browser.
 */

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly body: Record<string, unknown> = {},
  ) {
    super(message);
  }
}

function config() {
  const baseUrl = process.env.GUNITA_API_URL?.replace(/\/+$/, "");
  const secret = process.env.GUNITA_API_SECRET;
  if (!baseUrl || !secret) return null;
  return { baseUrl, secret };
}

export function apiConfigured(): boolean {
  return config() !== null;
}

type ApiOptions = {
  method?: "GET" | "POST" | "PUT" | "DELETE";
  body?: unknown;
  formData?: FormData;
  session?: string;
};

export async function api<T>(path: string, options: ApiOptions = {}): Promise<T> {
  const cfg = config();
  if (!cfg) throw new ApiError(503, "API is not configured (GUNITA_API_URL / GUNITA_API_SECRET)");
  const headers: Record<string, string> = { "x-gunita-key": cfg.secret, accept: "application/json" };
  if (options.session) headers["x-gunita-session"] = options.session;
  let body: BodyInit | undefined;
  if (options.formData) {
    body = options.formData;
  } else if (options.body !== undefined) {
    headers["content-type"] = "application/json";
    body = JSON.stringify(options.body);
  }

  let response: Response;
  try {
    response = await fetch(`${cfg.baseUrl}${path}`, {
      method: options.method ?? "GET",
      headers,
      body,
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
  } catch (error) {
    console.error("Gunita API unreachable", { path, error: String(error) });
    throw new ApiError(503, "API unreachable");
  }
  if (response.status === 204) return undefined as T;
  const data = (await response.json().catch(() => ({}))) as Record<string, unknown>;
  if (!response.ok) {
    throw new ApiError(response.status, String(data.error ?? `API error ${response.status}`), data);
  }
  return data as T;
}
