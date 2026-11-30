import { useState } from 'react';
import { getKakaoJsKey, requestKakaoAccessToken } from '../services/kakaoIdentity';

interface KakaoSignInButtonProps {
  disabled?: boolean;
  onAccessToken: (accessToken: string) => void;
}

function KakaoMark() {
  return (
    <svg className="auth-entry-kakao-mark" width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#191919" d="M12 3C6.48 3 2 6.58 2 10.9c0 2.74 1.78 5.15 4.5 6.55-.15.54-.54 1.96-.62 2.27-.09.36.13.35.27.26.11-.07 1.78-1.21 2.5-1.7.77.11 1.56.17 2.35.17 5.52 0 10-3.58 10-7.9S17.52 3 12 3z" />
    </svg>
  );
}

/** Kakao login entry button. Hidden when VITE_KAKAO_JS_KEY is unset. */
export default function KakaoSignInButton({ disabled = false, onAccessToken }: KakaoSignInButtonProps) {
  const jsKey = getKakaoJsKey();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState('');

  if (!jsKey) return null;

  async function start() {
    if (disabled || busy) return;
    setBusy(true);
    setFailed('');
    try {
      onAccessToken(await requestKakaoAccessToken());
    } catch {
      setFailed('카카오 로그인을 완료하지 못했어요. 팝업 차단을 해제한 뒤 다시 시도해 주세요.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-entry-kakao-wrap">
      <button
        type="button"
        className="auth-entry-btn auth-entry-kakao"
        disabled={disabled || busy}
        aria-busy={busy || undefined}
        onClick={() => void start()}
      >
        <KakaoMark />
        <span>{busy ? '카카오 연결 중…' : '카카오로 시작하기'}</span>
      </button>
      {failed && <p className="field-error" role="status">{failed}</p>}
    </div>
  );
}
