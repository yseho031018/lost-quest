// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App';
import HomePage from './HomePage';
import type { Item, ReturnRequest } from '../types';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const appState = vi.hoisted(() => ({
  isLoggedIn: false,
  authChecking: false,
  itemsReady: true,
  items: [] as Item[],
  requests: [] as ReturnRequest[],
  unreadCount: 0 as number | null,
}));

vi.mock('../context/AppContext', () => ({
  useApp: () => ({
    isLoggedIn: appState.isLoggedIn,
    authUser: appState.isLoggedIn ? { id: 1, email: 'user@example.com', nickname: '탐험가' } : null,
    authChecking: appState.authChecking,
    itemsReady: appState.itemsReady,
    items: appState.items,
    requests: appState.requests,
    notifications: [],
    profile: { name: appState.isLoggedIn ? '탐험가' : '방문자', xp: 120, registeredCount: 2, returnedCount: 1 },
    storageError: null,
    xpGain: null,
    login: vi.fn(),
    loginWithGoogle: vi.fn(),
    signup: vi.fn(),
    logout: vi.fn(),
  }),
}));

vi.mock('../context/MatchNotificationContext', () => ({
  useMatchNotifications: () => ({ unreadCount: appState.unreadCount }),
  useOptionalMatchNotifications: () => ({ unreadCount: appState.unreadCount }),
}));

vi.mock('../components/GoogleSignInButton', () => ({
  default: () => <button type="button" className="fake-google">Google로 시작하기</button>,
}));

const sampleItems: Item[] = [
  {
    id: 'api-found-1',
    title: '서울숲 검정 반지갑',
    type: 'found',
    category: '지갑',
    color: '검정',
    date: '2026-10-10',
    createdAt: '2026-10-10T09:00:00Z',
    region: '서울',
    location: '성동구 서울숲역',
    description: '',
    image: '/images/wallet.svg',
    source: 'community',
    createdBy: 'server',
    status: 'open',
  },
  {
    id: 'api-lost-2',
    title: '홍대 무선 이어폰 찾습니다',
    type: 'lost',
    category: '전자기기',
    color: '흰색',
    date: '2026-10-12',
    createdAt: '2026-10-12T11:30:00Z',
    region: '서울',
    location: '마포구 홍대입구역',
    description: '',
    image: '/images/earbuds.svg',
    source: 'community',
    createdBy: 'server',
    status: 'open',
  },
  {
    id: 'api-found-3',
    title: '반환 완료된 백팩',
    type: 'found',
    category: '가방',
    color: '네이비',
    date: '2026-10-08',
    createdAt: '2026-10-08T08:00:00Z',
    region: '경기',
    location: '수원시 광교중앙역',
    description: '',
    image: '/images/backpack.svg',
    source: 'community',
    createdBy: 'server',
    status: 'returned',
  },
];

let container: HTMLDivElement;
let root: Root;

function LocationProbe() {
  const location = useLocation();
  return <output data-testid="location">{location.pathname}{location.search}</output>;
}

beforeEach(() => {
  appState.isLoggedIn = false;
  appState.authChecking = false;
  appState.itemsReady = true;
  appState.items = [...sampleItems];
  appState.requests = [];
  appState.unreadCount = 0;
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.restoreAllMocks();
});

const currentPath = () => container.querySelector('[data-testid="location"]')?.textContent ?? '';
const click = async (element: Element | null) => {
  expect(element).not.toBeNull();
  await act(async () => {
    (element as HTMLElement).click();
  });
};

describe('mobile start entry flow', () => {
  it('renders a chromeless splash screen while session restoration is in progress', async () => {
    appState.authChecking = true;
    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={['/']}>
          <App />
          <LocationProbe />
        </MemoryRouter>,
      );
    });
    expect(container.querySelector('.app-splash')).not.toBeNull();
    expect(container.querySelector('.app-bar')).toBeNull();
    expect(container.querySelector('.app-tabbar')).toBeNull();
  });

  it('redirects unauthenticated root visits straight to the start/login screen', async () => {
    appState.isLoggedIn = false;
    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={['/']}>
          <App />
          <LocationProbe />
        </MemoryRouter>,
      );
    });
    // Wait for lazy AuthPage suspense boundary to resolve.
    await act(async () => {
      await import('./AuthPage');
    });
    expect(currentPath()).toBe('/login');
    expect(container.querySelector('.app-bar')).toBeNull();
    expect(container.querySelector('.app-tabbar')).toBeNull();
    expect(container.querySelector('.auth-brand-wordmark')?.textContent).toContain('LOST QUEST');
  });

  it('opens the feed home screen with app chrome when signed in', async () => {
    appState.isLoggedIn = true;
    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={['/']}>
          <App />
          <LocationProbe />
        </MemoryRouter>,
      );
    });
    expect(currentPath()).toBe('/');
    expect(container.querySelector('.app-bar')).not.toBeNull();
    expect(container.querySelector('.app-tabbar')).not.toBeNull();
    expect(container.querySelectorAll('.home-feed-grid .item-card')).toHaveLength(2);
  });
});

describe('feed-centric HomePage', () => {
  beforeEach(() => {
    appState.isLoggedIn = true;
  });

  async function renderHome() {
    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={['/']}>
          <HomePage />
          <LocationProbe />
        </MemoryRouter>,
      );
    });
  }

  it('sorts open community items newest-first and filters by type and category chips', async () => {
    await renderHome();
    const titles = () => [...container.querySelectorAll('.home-feed-grid .item-card h3')].map((el) => el.textContent);
    expect(titles()).toEqual(['홍대 무선 이어폰 찾습니다', '서울숲 검정 반지갑']);

    const typeButtons = [...container.querySelectorAll<HTMLButtonElement>('.home-type-tabs > button')];
    expect(typeButtons.map((btn) => btn.textContent?.trim())).toEqual(['전체 2', '주인 찾아요 1', '찾고 있어요 1']);

    await click(typeButtons[1]);
    expect(titles()).toEqual(['서울숲 검정 반지갑']);

    const bagChip = [...container.querySelectorAll<HTMLButtonElement>('.home-category-chips > button')].find(
      (btn) => btn.textContent === '가방',
    )!;
    await click(bagChip);
    expect(container.querySelector('.home-feed-empty')?.textContent).toContain('선택한 조건에 맞는 물건이 아직 없어요');

    await click(container.querySelector('.home-feed-empty button'));
    expect(titles()).toEqual(['홍대 무선 이어폰 찾습니다', '서울숲 검정 반지갑']);
  });

  it('carries active type/category filters and query into /search on submit and exposes photo search', async () => {
    await renderHome();
    expect(container.querySelector('a[aria-label="사진으로 찾기"]')?.getAttribute('href')).toBe('/photo-search');

    const foundButton = [...container.querySelectorAll<HTMLButtonElement>('.home-type-tabs > button')][1];
    await click(foundButton);
    const walletChip = [...container.querySelectorAll<HTMLButtonElement>('.home-category-chips > button')].find(
      (btn) => btn.textContent === '지갑',
    )!;
    await click(walletChip);

    const input = container.querySelector<HTMLInputElement>('input[aria-label="찾고 있는 물건"]')!;
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, '반지갑');
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await act(async () => {
      container.querySelector('form[role="search"]')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(currentPath()).toBe('/search?source=community&q=%EB%B0%98%EC%A7%80%EA%B0%91&type=found&category=%EC%A7%80%EA%B0%91');
  });

  it('shows the conditional status strip only when active returns or unread matches exist', async () => {
    await renderHome();
    expect(container.querySelector('.home-status-strip')).toBeNull();

    appState.unreadCount = 3;
    await renderHome();
    expect(container.querySelector('.home-status-strip')?.textContent).toContain('새로운 매칭 후보 3건');
    expect(container.querySelector('.home-status-strip')?.getAttribute('href')).toBe('/mypage?tab=notifications');

    appState.requests = [{ id: 'ret-7', itemId: 'api-found-1', status: 'approved', createdAt: '2026-10-12T10:00:00Z' } as ReturnRequest];
    await renderHome();
    expect(container.querySelector('.home-status-strip')?.textContent).toContain('진행 중인 반환 1건');
    expect(container.querySelector('.home-status-strip')?.getAttribute('href')).toBe('/returns/ret-7');
  });

  it('shows skeleton cards while initial items are still loading', async () => {
    appState.items = [];
    appState.itemsReady = false;
    await renderHome();
    expect(container.querySelectorAll('.home-feed-skeleton')).toHaveLength(4);
  });
});
