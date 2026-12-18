// Where the online town lives. Production builds talk to the production server, preview builds to staging, and a local
// build to a local server. VITE_API_URL overrides all of them.
declare const __BUILD_BRANCH__: string;

const ACCOUNT = 'solitary-forest-3805.workers.dev';

let cached: string | undefined;

/** The server's address, worked out on first use. */
export function apiUrl(): string {
  if (cached) return cached;
  cached = resolve();
  return cached;
}

function resolve(): string {
  const override = import.meta.env.VITE_API_URL as string | undefined;
  if (override) return override.replace(/\/$/, '');
  if (location.hostname === 'localhost' || location.hostname === '127.0.0.1') return 'http://localhost:8787';
  return __BUILD_BRANCH__ === 'main' || __BUILD_BRANCH__ === '' ? `https://gym-adventures-api.${ACCOUNT}` : `https://gym-adventures-api-staging.${ACCOUNT}`;
}

