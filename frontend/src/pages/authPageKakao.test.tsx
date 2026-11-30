// @vitest-environment jsdom
import { act, StrictMode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { ApiClientError } from '../services/apiClient';
import { saveAuthSession } from '../services/authSession';
import { claimKakaoAuthorizationCode, resetKakaoIdentityLoader } from '../services/kakaoIdentity';
import AuthPage from './AuthPage';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const app = vi.hoisted(() => ({ loginWithKakao: vi.fn(), loginWithGoogle: vi.fn(), login: vi.fn(), signup: vi.fn() }));
vi.mock('../context/AppContext', () => ({ useApp: () => ({ ...app, isLoggedIn: false, profile: { name: '회원' }, authUser: null }) }));
vi.mock('../components/GoogleSignInButton', () => ({ default: () => null }));
vi.mock('../components/KakaoSignInButton', () => ({ default: () => null }));

let container: HTMLDivElement; let root: Root;

beforeEach(() => {
  app.loginWithKakao.mockReset();
  resetKakaoIdentityLoader();
  sessionStorage.clear();
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.restoreAllMocks();
  resetKakaoIdentityLoader();
  sessionStorage.clear();
});

it('claims each Kakao authorization code only once', () => {
  expect(claimKakaoAuthorizationCode('code-a')).toBe(true);
  expect(claimKakaoAuthorizationCode('code-a')).toBe(false);
  expect(claimKakaoAuthorizationCode(' code-a ')).toBe(false);
  expect(claimKakaoAuthorizationCode('code-b')).toBe(true);
});

it('exchanges the Kakao redirect code once under StrictMode', async () => {
  app.loginWithKakao.mockResolvedValue({ status: 'SIGNED_IN' });
  await act(async () => root.render(
    <StrictMode>
      <MemoryRouter initialEntries={['/login?code=kakao-once&state=']}>
        <Routes>
          <Route path="/login" element={<AuthPage />} />
          <Route path="/mypage" element={<p className="landed">마이페이지</p>} />
        </Routes>
      </MemoryRouter>
    </StrictMode>,
  ));
  await act(async () => { await Promise.resolve(); });
  expect(app.loginWithKakao).toHaveBeenCalledTimes(1);
  expect(app.loginWithKakao).toHaveBeenCalledWith({
    authorizationCode: 'kakao-once',
    redirectUri: window.location.origin,
  });
  expect(container.querySelector('.landed')?.textContent).toBe('마이페이지');
});

it('does not show the expired-token alert when a race fails after session save', async () => {
  app.loginWithKakao.mockImplementation(async () => {
    saveAuthSession('hdr.payload.sig', 3600);
    throw new ApiClientError('HTTP_ERROR', '카카오 로그인 정보가 올바르지 않거나 만료됐어요. 다시 시도해 주세요.', 401, { serverCode: 'INVALID_SOCIAL_TOKEN' });
  });
  await act(async () => root.render(
    <MemoryRouter initialEntries={['/login?code=kakao-race']}>
      <Routes>
        <Route path="/login" element={<AuthPage />} />
        <Route path="/mypage" element={<p className="landed">마이페이지</p>} />
      </Routes>
    </MemoryRouter>,
  ));
  await act(async () => { await Promise.resolve(); });
  expect(container.querySelector('[role="alert"]')).toBeNull();
  expect(container.querySelector('.landed')?.textContent).toBe('마이페이지');
});
