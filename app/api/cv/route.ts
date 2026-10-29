import { handleCvGet, handleCvOptions, handleCvPost } from "@/lib/cv";
import { SESSION_COOKIE, verifySessionValue } from "@/lib/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function sessionToken(request: Request): string | undefined {
  const header = request.headers.get("cookie");
  if (!header) return undefined;
  for (const part of header.split(";")) {
    const trimmed = part.trim();
    const eq = trimmed.indexOf("=");
    if (eq <= 0) continue;
    if (trimmed.slice(0, eq) !== SESSION_COOKIE) continue;
    return decodeURIComponent(trimmed.slice(eq + 1));
  }
  return undefined;
}

export function GET(request: Request): Promise<Response> {
  return handleCvGet(request);
}

export function OPTIONS(request: Request): Response {
  return handleCvOptions(request);
}

export function POST(request: Request): Promise<Response> {
  return handleCvPost(request, {
    verifySession: verifySessionValue,
    sessionToken: sessionToken(request),
  });
}
