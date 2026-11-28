export const RENDER_API_URL = 'https://two41runners-api.onrender.com';

/** Blank values (e.g. an unset CI secret) fall back to the live Render host. */
export function resolveApiBaseUrl(raw: string | undefined): string {
  const value = (raw ?? '').trim().replace(/\/+$/, '');
  return value || RENDER_API_URL;
}

export const API_BASE = resolveApiBaseUrl(process.env.EXPO_PUBLIC_API_URL);
