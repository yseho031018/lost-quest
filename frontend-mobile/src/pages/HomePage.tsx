import { useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bell, ChevronDown, ChevronRight, Globe2, HeartHandshake, PackageSearch, RotateCcw, ScanSearch, Search, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useOptionalMatchNotifications } from '../context/MatchNotificationContext';
import ItemCard from '../components/ItemCard';
import { categories } from '../data/seed';
import type { ReturnRequest } from '../types';

type FeedTypeFilter = 'all' | 'found' | 'lost';

const INITIAL_FEED_SIZE = 12;
const ACTIVE_RETURN_STATUSES = new Set<ReturnRequest['status']>(['pending', 'owner_verified', 'approved', 'qr_verified']);

export default function HomePage() {
  const { items = [], requests = [], itemsReady } = useApp();
  const matchNotifications = useOptionalMatchNotifications();
  const unreadMatchCount = matchNotifications?.unreadCount ?? 0;

  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<FeedTypeFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [visibleCount, setVisibleCount] = useState(INITIAL_FEED_SIZE);
  const navigate = useNavigate();

  const submitSearch = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = query.trim();
    const params = new URLSearchParams({ source: 'community' });
    if (trimmed) params.set('q', trimmed);
    if (typeFilter !== 'all') params.set('type', typeFilter);
    if (categoryFilter) params.set('category', categoryFilter);
    navigate(`/search?${params.toString()}`);
  };

  const selectType = (next: FeedTypeFilter) => {
    setTypeFilter(next);
    setVisibleCount(INITIAL_FEED_SIZE);
  };

  const selectCategory = (next: string) => {
    setCategoryFilter((current) => (current === next ? '' : next));
    setVisibleCount(INITIAL_FEED_SIZE);
  };

  const resetFilters = () => {
    setTypeFilter('all');
    setCategoryFilter('');
    setVisibleCount(INITIAL_FEED_SIZE);
  };

  const communityItems = useMemo(
    () =>
      items
        .filter((item) => item.source !== 'public' && item.status !== 'returned')
        .sort((a, b) => (b.createdAt ?? b.date ?? '').localeCompare(a.createdAt ?? a.date ?? '')),
    [items],
  );

  const categoryScopedItems = useMemo(
    () => (categoryFilter ? communityItems.filter((item) => item.category === categoryFilter) : communityItems),
    [communityItems, categoryFilter],
  );

  const foundCount = useMemo(
    () => categoryScopedItems.filter((item) => item.type === 'found').length,
    [categoryScopedItems],
  );

  const lostCount = useMemo(
    () => categoryScopedItems.filter((item) => item.type === 'lost').length,
    [categoryScopedItems],
  );

  const filteredItems = useMemo(
    () => (typeFilter === 'all' ? categoryScopedItems : categoryScopedItems.filter((item) => item.type === typeFilter)),
    [categoryScopedItems, typeFilter],
  );

  const visibleItems = useMemo(() => filteredItems.slice(0, visibleCount), [filteredItems, visibleCount]);

  const activeReturns = useMemo(
    () => requests.filter((request) => ACTIVE_RETURN_STATUSES.has(request.status)),
    [requests],
  );

  const detailSearchTo = useMemo(() => {
    const params = new URLSearchParams({ source: 'community' });
    if (typeFilter !== 'all') params.set('type', typeFilter);
    if (categoryFilter) params.set('category', categoryFilter);
    return `/search?${params.toString()}`;
  }, [typeFilter, categoryFilter]);

  const hasMore = filteredItems.length > visibleCount;
  const isInitialLoading = itemsReady === false && communityItems.length === 0;
  const hasActiveFilter = typeFilter !== 'all' || categoryFilter !== '';

  return (
    <div className="home-app">
      <h1 className="sr-only">LOST QUEST 물품 피드</h1>

      <section className="home-top-search" aria-label="빠른 물건 검색">
        <form className="home-search-bar" onSubmit={submitSearch} role="search">
          <Search size={18} aria-hidden="true" />
          <input
            aria-label="찾고 있는 물건"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="물품명, 장소, 특징으로 검색"
            maxLength={100}
          />
          {query && (
            <button type="button" className="home-search-clear" aria-label="검색어 지우기" onClick={() => setQuery('')}>
              <X size={16} aria-hidden="true" />
            </button>
          )}
        </form>
        <Link to="/photo-search" className="home-photo-btn" aria-label="사진으로 찾기" title="AI 사진으로 찾기">
          <ScanSearch size={20} strokeWidth={1.9} aria-hidden="true" />
          <span>사진검색</span>
        </Link>
      </section>

      {activeReturns.length > 0 ? (
        <Link
          to={activeReturns.length === 1 ? `/returns/${activeReturns[0].id}` : '/mypage?tab=returns'}
          className="home-status-strip tone-return"
        >
          <HeartHandshake size={16} aria-hidden="true" />
          <span>
            진행 중인 반환 <strong>{activeReturns.length}건</strong>이 있어요
          </span>
          <span className="home-status-cta">
            확인 <ChevronRight size={14} aria-hidden="true" />
          </span>
        </Link>
      ) : unreadMatchCount > 0 ? (
        <Link to="/mypage?tab=notifications" className="home-status-strip tone-match">
          <Bell size={16} aria-hidden="true" />
          <span>
            새로운 매칭 후보 <strong>{unreadMatchCount > 99 ? '99+' : `${unreadMatchCount}건`}</strong>이 도착했어요
          </span>
          <span className="home-status-cta">
            보기 <ChevronRight size={14} aria-hidden="true" />
          </span>
        </Link>
      ) : null}

      <div className="home-filter-bar" role="region" aria-label="피드 필터">
        <div className="home-type-tabs" role="group" aria-label="물품 구분">
          <button
            type="button"
            className={typeFilter === 'all' ? 'active' : ''}
            aria-pressed={typeFilter === 'all'}
            onClick={() => selectType('all')}
          >
            전체 <b>{categoryScopedItems.length}</b>
          </button>
          <button
            type="button"
            className={typeFilter === 'found' ? 'active' : ''}
            aria-pressed={typeFilter === 'found'}
            onClick={() => selectType('found')}
          >
            주인 찾아요 <b>{foundCount}</b>
          </button>
          <button
            type="button"
            className={typeFilter === 'lost' ? 'active' : ''}
            aria-pressed={typeFilter === 'lost'}
            onClick={() => selectType('lost')}
          >
            찾고 있어요 <b>{lostCount}</b>
          </button>
        </div>

        <div className="home-category-chips" role="group" aria-label="물품 카테고리">
          <button
            type="button"
            className={categoryFilter === '' ? 'active' : ''}
            aria-pressed={categoryFilter === ''}
            onClick={() => {
              setCategoryFilter('');
              setVisibleCount(INITIAL_FEED_SIZE);
            }}
          >
            전체
          </button>
          {categories.map((category) => (
            <button
              key={category}
              type="button"
              className={categoryFilter === category ? 'active' : ''}
              aria-pressed={categoryFilter === category}
              onClick={() => selectCategory(category)}
            >
              {category}
            </button>
          ))}
        </div>
      </div>

      <section className="home-feed-section" aria-label="실시간 등록 물품">
        <div className="home-feed-toolbar">
          <p className="home-feed-count">
            최근 등록순 <strong>{filteredItems.length}</strong>건
          </p>
          <Link to="/search?source=public&type=lost" className="home-police-link">
            <Globe2 size={14} aria-hidden="true" />
            경찰청 전국조회
            <ChevronRight size={14} aria-hidden="true" />
          </Link>
        </div>

        {isInitialLoading ? (
          <div className="items-grid home-feed-grid" role="status" aria-label="등록된 물건을 불러오는 중">
            {[0, 1, 2, 3].map((key) => (
              <span key={key} className="home-feed-skeleton" />
            ))}
          </div>
        ) : visibleItems.length > 0 ? (
          <>
            <div className="items-grid home-feed-grid">
              {visibleItems.map((item) => (
                <ItemCard key={item.id} item={item} />
              ))}
            </div>
            <div className="home-feed-footer">
              {hasMore && (
                <button
                  type="button"
                  className="button button-secondary home-load-more"
                  onClick={() => setVisibleCount((count) => count + INITIAL_FEED_SIZE)}
                >
                  물품 더 보기 ({visibleItems.length}/{filteredItems.length})
                  <ChevronDown size={16} aria-hidden="true" />
                </button>
              )}
              <Link to={detailSearchTo} className="home-detail-search-link">
                지역·날짜 상세 조건으로 더 찾아보기
                <ChevronRight size={16} aria-hidden="true" />
              </Link>
            </div>
          </>
        ) : hasActiveFilter && communityItems.length > 0 ? (
          <div className="home-feed-empty">
            <PackageSearch size={28} aria-hidden="true" />
            <p>선택한 조건에 맞는 물건이 아직 없어요.</p>
            <button type="button" className="button button-secondary" onClick={resetFilters}>
              <RotateCcw size={15} aria-hidden="true" />
              필터 초기화
            </button>
          </div>
        ) : (
          <div className="home-feed-empty">
            <PackageSearch size={28} aria-hidden="true" />
            <p>
              아직 등록된 물건이 없어요.
              <br />첫 번째 분실·습득물을 등록해 보세요.
            </p>
            <Link className="button button-primary" to="/register">
              물품 등록하기
            </Link>
          </div>
        )}
      </section>
    </div>
  );
}
