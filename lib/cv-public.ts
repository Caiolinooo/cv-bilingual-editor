export const CV_PATH = "/api/cv";

export function isPublicCvRead(pathname: string, method: string): boolean {
  if (pathname !== CV_PATH) return false;
  const normalized = method.toUpperCase();
  return normalized === "GET" || normalized === "HEAD" || normalized === "OPTIONS";
}
