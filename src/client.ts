// Thin HTTP client for Lipi API — reused by MCP tools.
// Mirrors apps/web/src/lib/api.ts auth logic but for Node (no Vite, no Zustand).
// Supports LIPI_API_URL + LIPI_ACCESS_TOKEN + auto refresh via LIPI_REFRESH_TOKEN cookie.

const API_URL = process.env.LIPI_API_URL ?? "https://lipi-api.bharosilo.com";

let accessToken: string | null = process.env.LIPI_ACCESS_TOKEN ?? null;
let refreshToken: string | null = process.env.LIPI_REFRESH_TOKEN ?? null;

// Allow MCP server to set tokens at runtime (e.g. via login tool)
export function setTokens(next: { accessToken?: string; refreshToken?: string }) {
  if (next.accessToken !== undefined) accessToken = next.accessToken;
  if (next.refreshToken !== undefined) refreshToken = next.refreshToken;
}

export function getApiUrl() {
  return API_URL;
}

export type APIError = {
  status: number;
  code: string;
  message: string;
};

async function toAPIError(res: Response): Promise<APIError> {
  let body: unknown;
  try {
    body = await res.json();
  } catch {
    body = null;
  }
  if (
    typeof body === "object" &&
    body !== null &&
    "error" in body &&
    typeof (body as { error: { code: unknown } }).error.code === "string"
  ) {
    const e = (body as { error: { code: string; message: string } }).error;
    return { status: res.status, code: e.code, message: e.message };
  }
  return { status: res.status, code: "http_error", message: res.statusText };
}

async function tryRefresh(): Promise<boolean> {
  if (!refreshToken) return false;
  // The API sets lipi_refresh as HttpOnly cookie on login/signup/refresh.
  // For MCP we send the raw refresh token as Cookie header (Node fetch has no cookie jar).
  // The server also accepts Bearer? No — refresh is Cookie-only, but we mimic browser by sending Cookie.
  try {
    const res = await fetch(`${API_URL}/v1/auth/refresh`, {
      method: "POST",
      headers: { Cookie: `lipi_refresh=${refreshToken}` },
    });
    if (!res.ok) return false;
    const setCookie = res.headers.get("set-cookie") ?? "";
    // Extract new refresh token from Set-Cookie if present
    const m = /lipi_refresh=([^;]+)/.exec(setCookie);
    if (m) refreshToken = m[1];
    const data = (await res.json()) as { accessToken: string };
    accessToken = data.accessToken;
    return true;
  } catch {
    return false;
  }
}

export async function request<T>(
  method: string,
  path: string,
  opts: { body?: unknown; ifMatch?: string; skipAuth?: boolean } = {},
): Promise<T> {
  const url = path.startsWith("http") ? path : `${API_URL}${path}`;

  const doFetch = async (): Promise<Response> => {
    const headers: Record<string, string> = {};
    if (opts.body !== undefined) headers["Content-Type"] = "application/json";
    if (accessToken && !opts.skipAuth) headers["Authorization"] = `Bearer ${accessToken}`;
    if (opts.ifMatch) headers["If-Match"] = opts.ifMatch;
    // Send refresh cookie on every request so the server can rotate if needed (harmless if absent)
    if (refreshToken) headers["Cookie"] = `lipi_refresh=${refreshToken}`;
    return fetch(url, {
      method,
      headers,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    });
  };

  let res = await doFetch();

  // 401 → try refresh once (skip for auth routes)
  if (res.status === 401 && !opts.skipAuth && !path.startsWith("/v1/auth/")) {
    const refreshed = await tryRefresh();
    if (refreshed) {
      res = await doFetch();
    } else {
      throw await toAPIError(res);
    }
  }

  if (!res.ok) throw await toAPIError(res);
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}
