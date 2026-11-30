/**
 * Kakao JavaScript SDK for the login button. VITE_KAKAO_JS_KEY is the public JavaScript key from
 * Kakao Developers (not the REST admin key). The access token is sent to the API once and never stored.
 */
const KAKAO_SCRIPT_SRC = 'https://t1.kakaocdn.net/kakao_js_sdk/2.7.4/kakao.min.js';

export interface KakaoAuthSuccess {
  access_token?: string;
}

export interface KakaoAuth {
  login(options: {
    scope?: string;
    success: (auth: KakaoAuthSuccess) => void;
    fail: (error: { error?: string; error_description?: string }) => void;
  }): void;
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

let loading: Promise<KakaoSdk> | null = null;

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

/** Opens Kakao's login popup and resolves with the user access token. */
export async function requestKakaoAccessToken(): Promise<string> {
  const api = await loadKakaoIdentity();
  return new Promise((resolve, reject) => {
    api.Auth.login({
      scope: 'account_email,profile_nickname',
      success: auth => {
        const token = auth.access_token?.trim();
        if (token) resolve(token);
        else reject(new Error('Kakao did not return an access token.'));
      },
      fail: error => reject(new Error(error.error_description || error.error || 'Kakao login failed.')),
    });
  });
}

/** Test helper. */
export function resetKakaoIdentityLoader(): void {
  loading = null;
}
