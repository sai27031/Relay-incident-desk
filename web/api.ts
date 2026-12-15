import type { Workspace } from '../shared/model.ts';

export async function request<T = Workspace>(
  path: string,
  method = 'GET',
  body?: unknown,
  signal?: AbortSignal,
): Promise<T> {
  const response = await fetch('/api' + path, {
    method,
    signal,
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!response.ok) {
    const message = await response.json().catch(() => null);
    throw new Error(message?.error || 'Request failed. Please try again.');
  }
  return response.json();
}
export type Mutate = (
  path: string,
  body: unknown,
  success: string,
  method?: string,
) => Promise<Workspace>;
export function messageOf(error: unknown) {
  return error instanceof TypeError
    ? 'Cannot reach the server. Check your connection.'
    : error instanceof Error
      ? error.message
      : 'Request failed.';
}
