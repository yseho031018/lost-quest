// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { encodeKakaoState, resetKakaoIdentityLoader, type KakaoSdk } from '../services/kakaoIdentity';
import KakaoSignInButton from './KakaoSignInButton';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let container: HTMLDivElement;
let root: Root;
beforeEach(() => {
  resetKakaoIdentityLoader();
  container = document.createElement('div'); document.body.appendChild(container); root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount()); container.remove();
  document.head.querySelectorAll('script').forEach(script => script.remove());
  delete window.Kakao; vi.unstubAllEnvs();
});

it('renders nothing when no Kakao JS key is configured', async () => {
  vi.stubEnv('VITE_KAKAO_JS_KEY', '');
  await act(async () => root.render(<KakaoSignInButton />));
  expect(container.innerHTML).toBe('');
});

it('starts Kakao authorize with the login redirect URI', async () => {
  vi.stubEnv('VITE_KAKAO_JS_KEY', ' kakao-js-key ');
  const authorize = vi.fn();
  window.Kakao = {
    isInitialized: () => true,
    init: vi.fn(),
    Auth: { authorize },
  } satisfies KakaoSdk;

  await act(async () => root.render(<KakaoSignInButton state="/search" />));
  expect(container.querySelector('.auth-entry-kakao')?.textContent).toContain('카카오로 시작하기');

  await act(async () => {
    container.querySelector<HTMLButtonElement>('.auth-entry-kakao')?.click();
  });

  expect(authorize).toHaveBeenCalledWith(expect.objectContaining({
    redirectUri: `${window.location.origin}/login`,
    scope: 'account_email,profile_nickname',
    state: encodeKakaoState('/search'),
  }));
  expect(authorize.mock.calls[0][0].state).not.toContain('/');
});

it('explains when Kakao authorize is missing', async () => {
  vi.stubEnv('VITE_KAKAO_JS_KEY', 'kakao-js-key');
  window.Kakao = {
    isInitialized: () => true,
    init: vi.fn(),
    Auth: { authorize: undefined as unknown as KakaoSdk['Auth']['authorize'] },
  };

  await act(async () => root.render(<KakaoSignInButton />));
  await act(async () => {
    container.querySelector<HTMLButtonElement>('.auth-entry-kakao')?.click();
  });

  expect(container.querySelector('[role="status"]')?.textContent).toContain('Kakao Auth.authorize is unavailable');
});
