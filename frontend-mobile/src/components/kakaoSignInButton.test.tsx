// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { resetKakaoIdentityLoader, type KakaoSdk } from '../services/kakaoIdentity';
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
  await act(async () => root.render(<KakaoSignInButton onAccessToken={vi.fn()} />));
  expect(container.innerHTML).toBe('');
});

it('requests a Kakao access token and passes it on', async () => {
  vi.stubEnv('VITE_KAKAO_JS_KEY', ' kakao-js-key ');
  const login = vi.fn((options: { success: (auth: { access_token?: string }) => void }) => {
    options.success({ access_token: 'kakao-access-token' });
  });
  window.Kakao = {
    isInitialized: () => true,
    init: vi.fn(),
    Auth: { login },
  } satisfies KakaoSdk;
  const onAccessToken = vi.fn();

  await act(async () => root.render(<KakaoSignInButton onAccessToken={onAccessToken} />));
  expect(container.querySelector('.auth-entry-kakao')?.textContent).toContain('카카오로 시작하기');

  await act(async () => {
    container.querySelector<HTMLButtonElement>('.auth-entry-kakao')?.click();
  });

  expect(login).toHaveBeenCalled();
  expect(onAccessToken).toHaveBeenCalledWith('kakao-access-token');
});

it('explains when Kakao login fails', async () => {
  vi.stubEnv('VITE_KAKAO_JS_KEY', 'kakao-js-key');
  window.Kakao = {
    isInitialized: () => true,
    init: vi.fn(),
    Auth: {
      login: options => options.fail({ error_description: 'user cancelled' }),
    },
  } satisfies KakaoSdk;

  await act(async () => root.render(<KakaoSignInButton onAccessToken={vi.fn()} />));
  await act(async () => {
    container.querySelector<HTMLButtonElement>('.auth-entry-kakao')?.click();
  });

  expect(container.querySelector('[role="status"]')?.textContent).toContain('카카오 로그인을 완료하지 못했어요');
});
