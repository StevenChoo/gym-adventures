// The browser's client for the online town. Every call can fail (offline, server down); callers show a message and carry on.
import { apiUrl } from '../ui/config';
import type {
  CreateResponse,
  MeView,
  PackInfo,
  PacksResponse,
  PlanRequest,
  PreseasonResponse,
  TokenResponse,
  TownResponse,
  VisitResponse,
} from './protocol';
import type { Sex } from '../sim/types';

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

async function call<T>(path: string, init: RequestInit = {}, token?: string, timeoutMs = 8000): Promise<T> {
  const headers: Record<string, string> = { accept: 'application/json' };
  if (init.body) headers['content-type'] = 'application/json';
  if (token) headers.authorization = `Bearer ${token}`;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(`${apiUrl()}${path}`, { ...init, headers, signal: ctrl.signal });
    const body = (await res.json().catch(() => ({}))) as T & { error?: string };
    if (!res.ok) throw new ApiError(res.status, body.error ?? `HTTP ${res.status}`);
    return body;
  } catch (e) {
    if (e instanceof ApiError) throw e;
    throw new ApiError(0, 'The online town cannot be reached right now.');
  } finally {
    clearTimeout(timer);
  }
}

export const api = {
  health: () => call<{ ok: boolean }>('/health', {}, undefined, 4000),
  create: (sex: Sex) => call<CreateResponse>('/athletes', { method: 'POST', body: JSON.stringify({ sex }) }),
  me: (token: string) => call<MeView>('/me', {}, token),
  plan: (token: string, req: PlanRequest) => call<MeView>('/me/plan', { method: 'PUT', body: JSON.stringify(req) }, token),
  preseason: (token: string) => call<PreseasonResponse>('/me/preseason', { method: 'POST' }, token),
  resetToken: (token: string) => call<TokenResponse>('/me/token', { method: 'POST' }, token),
  town: (token: string) => call<TownResponse>('/town', {}, token),
  visit: (token: string, id: string) => call<VisitResponse>(`/athletes/${encodeURIComponent(id)}`, {}, token),
  packs: () => call<PacksResponse>('/packs'),
  pack: (p: PackInfo) => call<unknown>(`/packs/${encodeURIComponent(p.id)}/${p.version}`),
};
