/**
 * Kakao JavaScript SDK v2. VITE_KAKAO_JS_KEY is the public JavaScript key. Login uses Auth.authorize
 * (redirect + auth code); the server exchanges the code with the REST API key.
 */
const KAKAO_SCRIPT_SRC = 'https://t1.kakaocdn.net/kakao_js_sdk/2.7.4/kakao.min.js';

export interface KakaoAuth {
  authorize(options: { redirectUri: string; state?: string }): void;
}

export interface KakaoSdk {
  isInitialized(): boolean;
  init(appKey: string): void;
  Auth: KakaoAuth;
}

declare global {
  interface Window {
    Kakao?: KakaoSdk;
  }
}

/** Empty when Kakao login is not set up for this build; the button is then hidden. */
export function getKakaoJsKey(): string {
  return (import.meta.env.VITE_KAKAO_JS_KEY ?? '').trim();
}

/**
 * Exact redirect URI for Kakao authorize + token exchange.
 * Use the site origin only (no path): KOE006 if this is not listed under the JavaScript key's Redirect URIs.
 */
export function kakaoRedirectUri(origin: string = window.location.origin): string {
  return origin.replace(/\/$/, '');
}

/**
 * Kakao rejects path characters in {@code state}. Encode returnTo as URL-safe base64 (no + / =).
 */
export function encodeKakaoState(path: string): string {
  const value = path.trim();
  if (!value || value === '/') return '';
  const bytes = new TextEncoder().encode(value);
  let binary = '';
  bytes.forEach(b => { binary += String.fromCharCode(b); });
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

/** Inverse of {@link encodeKakaoState}; invalid input falls back to empty. */
export function decodeKakaoState(state: string | null | undefined): string {
  const value = (state ?? '').trim();
  if (!value) return '';
  try {
    const padded = value.replace(/-/g, '+').replace(/_/g, '/');
    const pad = padded.length % 4 === 0 ? '' : '='.repeat(4 - (padded.length % 4));
    const binary = atob(padded + pad);
    const bytes = Uint8Array.from(binary, c => c.charCodeAt(0));
    return new TextDecoder().decode(bytes);
  } catch {
    return '';
  }
}

let loading: Promise<KakaoSdk> | null = null;

/** One-time OAuth codes must not be exchanged twice (React StrictMode remounts the AuthPage effect). */
const claimedAuthorizationCodes = new Set<string>();

/**
 * Claims a Kakao authorization code for a single token exchange.
 * Returns false if this code was already claimed in this page session.
 */
export function claimKakaoAuthorizationCode(code: string): boolean {
  const trimmed = code.trim();
  if (!trimmed || claimedAuthorizationCodes.has(trimmed)) return false;
  claimedAuthorizationCodes.add(trimmed);
  return true;
}

/** Adds the Kakao SDK script once and initializes it with the JS key. */
export function loadKakaoIdentity(doc: Document = document, timeoutMs = 10_000): Promise<KakaoSdk> {
  const key = getKakaoJsKey();
  if (!key) return Promise.reject(new Error('Kakao JavaScript key is not configured.'));
  const existing = window.Kakao;
  if (existing?.isInitialized()) return Promise.resolve(existing);
  if (existing) {
    existing.init(key);
    return Promise.resolve(existing);
  }
  if (loading) return loading;
  loading = new Promise<KakaoSdk>((resolve, reject) => {
    const script = doc.createElement('script');
    let timer: ReturnType<typeof setTimeout> | undefined;
    const fail = () => {
      clearTimeout(timer);
      script.remove();
      loading = null;
      reject(new Error('Kakao SDK could not be loaded.'));
    };
    script.src = KAKAO_SCRIPT_SRC;
    script.async = true;
    script.crossOrigin = 'anonymous';
    script.onload = () => {
      clearTimeout(timer);
      const api = window.Kakao;
      if (!api) {
        fail();
        return;
      }
      if (!api.isInitialized()) api.init(key);
      resolve(api);
    };
    script.onerror = fail;
    timer = setTimeout(fail, timeoutMs);
    doc.head.appendChild(script);
  });
  return loading;
}

/**
 * Starts Kakao Login (full-page redirect). Kakao returns to redirectUri with ?code=…
 * {@code state} is echoed back (used for returnTo).
 */
export async function startKakaoAuthorize(redirectUri: string, state = ''): Promise<void> {
  const api = await loadKakaoIdentity();
  if (typeof api.Auth?.authorize !== 'function') {
    throw new Error('Kakao Auth.authorize is unavailable. Check the JavaScript SDK version.');
  }
  // Do not pass scope: KOE205 if the app has not enabled those consent items.
  // Omitting scope uses whatever is configured under 카카오 로그인 → 동의항목.
  const encoded = encodeKakaoState(state);
  const options: { redirectUri: string; state?: string } = { redirectUri };
  if (encoded) options.state = encoded;
  api.Auth.authorize(options);
}

/** Test helper. */
export function resetKakaoIdentityLoader(): void {
  loading = null;
  claimedAuthorizationCodes.clear();
}
