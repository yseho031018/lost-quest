import { lazy, Suspense, useEffect } from 'react';
import { Route, Routes, Link, useLocation, useNavigate } from 'react-router-dom';
import Layout from './components/Layout';
import XpGainToast from './components/XpGainToast';
import HomePage from './pages/HomePage';
import SearchPage from './pages/SearchPage';
import ItemDetailPage from './pages/ItemDetailPage';

/** Kakao authorize redirects to the site origin with ?code=; forward that to AuthPage. */
function KakaoCodeForward() {
  const location = useLocation();
  const navigate = useNavigate();
  useEffect(() => {
    if (location.pathname === '/login' || location.pathname === '/signup') return;
    if (!new URLSearchParams(location.search).get('code')) return;
    navigate(`/login${location.search}`, { replace: true });
  }, [location.pathname, location.search, navigate]);
  return null;
}
const AuthPage = lazy(() => import('./pages/AuthPage'));
const RegisterPage = lazy(() => import('./pages/RegisterPage'));
const EditItemPage = lazy(() => import('./pages/EditItemPage'));
const MatchingPage = lazy(() => import('./pages/MatchingPage'));
const ReturnPage = lazy(() => import('./pages/ReturnPage'));
const MyPage = lazy(() => import('./pages/MyPage'));
const AdminPage = lazy(() => import('./pages/AdminPage'));
const GuidePage = lazy(() => import('./pages/GuidePage'));
const CommunityInboxPage = lazy(() => import('./pages/CommunityInboxPage'));
const CommunityPage = lazy(() => import('./pages/CommunityPage'));
const CommunityWritePage = lazy(() => import('./pages/CommunityWritePage'));
const CommunityDetailPage = lazy(() => import('./pages/CommunityDetailPage'));
const QuestGamePage = lazy(() => import('./pages/QuestGamePage'));
const ImageAnalysisPage = lazy(() => import('./pages/ImageAnalysisPage'));
const PhotoSearchPage = lazy(() => import('./pages/PhotoSearchPage'));

export default function App() {
  return <Layout><XpGainToast /><KakaoCodeForward /><Suspense fallback={<div className="page-container empty-state" role="status"><span className="loading-dot" />화면을 준비하고 있어요.</div>}>
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/search" element={<SearchPage />} />
      <Route path="/community" element={<CommunityPage />} />
      <Route path="/community/write" element={<CommunityWritePage />} />
      <Route path="/community/posts/:id" element={<CommunityDetailPage />} />
      <Route path="/community-inbox" element={<CommunityInboxPage />} />
      <Route path="/items/:id" element={<ItemDetailPage />} />
      <Route path="/items/:id/edit" element={<EditItemPage />} />
      <Route path="/login" element={<AuthPage />} />
      <Route path="/signup" element={<AuthPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/matches" element={<MatchingPage />} />
      <Route path="/returns/:id" element={<ReturnPage />} />
      <Route path="/mypage" element={<MyPage />} />
      <Route path="/admin" element={<AdminPage />} />
      <Route path="/guide" element={<GuidePage />} />
      <Route path="/quest-game" element={<QuestGamePage />} />
      <Route path="/image-analysis" element={<ImageAnalysisPage />} />
      <Route path="/photo-search" element={<PhotoSearchPage />} />
      <Route path="*" element={<div className="page-container empty-state"><p className="eyebrow">404 · 길을 잠시 벗어났어요</p><h1>이 페이지를 찾을 수 없어요.</h1><p>홈에서 새로운 탐색을 시작해 주세요.</p><Link className="button button-primary" to="/">홈으로 돌아가기</Link></div>} />
    </Routes>
  </Suspense></Layout>;
}
