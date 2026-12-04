export async function apiRequest<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, { ...init, headers: { "content-type": "application/json", ...init?.headers } });
  const body = await response.json() as { data: T | null; error: { message?: string } | null };
  if (!response.ok || body.error) throw new Error(body.error?.message ?? "The request could not be completed.");
  return body.data as T;
}
