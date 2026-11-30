import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ArrowLeft, Check, LockKeyhole, Mail, UserRound } from 'lucide-react'
import GoogleSignInButton from '../components/GoogleSignInButton'
import KakaoSignInButton from '../components/KakaoSignInButton'
import { useApp } from '../context/AppContext'
import { ApiClientError } from '../services/apiClient'
import { describeAuthError } from '../services/authApi'
import { EMAIL_MESSAGE, isValidSignupEmail } from '../services/emailValidation'
import { loadAuthSession } from '../services/authSession'
import { claimKakaoAuthorizationCode, decodeKakaoState, kakaoRedirectUri } from '../services/kakaoIdentity'
import './JourneyPages.css'

type SocialPending =
  | { provider: 'google'; credential: string }
  | { provider: 'kakao'; accessToken: string }

export default function AuthPage() {
  const { isLoggedIn, login, loginWithGoogle, loginWithKakao, signup, profile, authUser } = useApp()
  const location = useLocation()
  const navigate = useNavigate()
  const isSignup = location.pathname === '/signup'
  const [nickname, setNickname] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [agreed, setAgreed] = useState(false)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [showPasswordLogin, setShowPasswordLogin] = useState(false)
  /** Held only in memory while a new social account waits for an email; provider tokens expire quickly. */
  const [socialPending, setSocialPending] = useState<SocialPending | null>(null)
  const [socialEmail, setSocialEmail] = useState('')
  const params = new URLSearchParams(location.search)
  const kakaoCode = params.get('code')
  const kakaoStatePath = decodeKakaoState(params.get('state'))
  const kakaoError = params.get('error')
  const requestedPath = params.get('returnTo') || (kakaoStatePath.startsWith('/') ? kakaoStatePath : '/') || '/'
  const returnTo = requestedPath.startsWith('/') && !requestedPath.startsWith('//') && !requestedPath.includes('\\') ? requestedPath : '/'
  const authSearch = params.has('returnTo') || kakaoStatePath.startsWith('/') ? `?returnTo=${encodeURIComponent(returnTo)}` : ''

  useEffect(() => {
    setShowPasswordLogin(false)
    setError('')
  }, [isSignup])

  useEffect(() => {
    if (isLoggedIn || isSignup || !kakaoCode) return
    if (kakaoError) {
      setError('카카오 로그인을 취소했거나 완료하지 못했어요.')
      navigate(`/login${authSearch}`, { replace: true })
      return
    }
    // Authorization codes are single-use; StrictMode remount must not exchange twice.
    if (!claimKakaoAuthorizationCode(kakaoCode)) return
    navigate(`/login${authSearch}`, { replace: true })
    void continueWithKakaoCode(kakaoCode)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once when Kakao redirects back with ?code=
  }, [kakaoCode])

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    if (submitting) return
    if (isSignup && !nickname.trim()) { setError('닉네임을 입력해 주세요.'); return }
    if (!email.trim()) { setError('이메일을 입력해 주세요.'); return }
    if (isSignup && !isValidSignupEmail(email)) { setError(EMAIL_MESSAGE); return }
    if (!password) { setError('비밀번호를 입력해 주세요.'); return }
    if (isSignup && password.length < 8) { setError('비밀번호는 8자 이상이어야 해요.'); return }
    if (isSignup && !agreed) { setError('회원 정보 저장 안내에 동의해 주세요.'); return }
    setSubmitting(true)
    try {
      if (isSignup) await signup({ email, password, nickname })
      else await login(email, password)
      setPassword('')
      navigate(returnTo, { replace: true })
    } catch (caught) {
      setError(describeAuthError(caught))
    } finally {
      setSubmitting(false)
    }
  }

  async function continueWithGoogle(credential: string, enteredEmail?: string) {
    if (submitting) return
    setSubmitting(true); setError('')
    try {
      if (await loginWithGoogle(credential, enteredEmail) === 'EMAIL_REQUIRED') {
        setSocialPending({ provider: 'google', credential })
        return
      }
      setSocialPending(null); setSocialEmail(''); setPassword('')
      navigate(returnTo, { replace: true })
    } catch (caught) {
      setError(describeAuthError(caught))
      if (caught instanceof ApiClientError && caught.status === 401) setSocialPending(null)
    } finally {
      setSubmitting(false)
    }
  }

  async function continueWithKakaoAccessToken(accessToken: string, enteredEmail?: string) {
    if (submitting) return
    setSubmitting(true); setError('')
    try {
      const result = await loginWithKakao(enteredEmail === undefined ? { accessToken } : { accessToken, email: enteredEmail })
      if (result.status === 'EMAIL_REQUIRED') {
        setSocialPending({ provider: 'kakao', accessToken: result.providerAccessToken || accessToken })
        return
      }
      setSocialPending(null); setSocialEmail(''); setPassword('')
      navigate(returnTo, { replace: true })
    } catch (caught) {
      setError(describeAuthError(caught))
      if (caught instanceof ApiClientError && caught.status === 401) setSocialPending(null)
    } finally {
      setSubmitting(false)
    }
  }

  async function continueWithKakaoCode(authorizationCode: string) {
    if (submitting) return
    setSubmitting(true); setError('')
    try {
      const redirectUri = kakaoRedirectUri()
      const result = await loginWithKakao({ authorizationCode, redirectUri })
      if (result.status === 'EMAIL_REQUIRED') {
        if (!result.providerAccessToken) {
          setError('카카오 계정 이메일을 확인하지 못했어요. 다시 시도해 주세요.')
          return
        }
        setSocialPending({ provider: 'kakao', accessToken: result.providerAccessToken })
        return
      }
      setSocialPending(null); setSocialEmail(''); setPassword('')
      navigate(returnTo, { replace: true })
    } catch (caught) {
      // A racing duplicate exchange can fail after the first already saved the session.
      if (loadAuthSession()) {
        navigate(returnTo, { replace: true })
        return
      }
      setError(describeAuthError(caught))
      navigate(`/login${authSearch}`, { replace: true })
    } finally {
      setSubmitting(false)
    }
  }

  function submitSocialEmail(event: React.FormEvent) {
    event.preventDefault()
    if (!socialPending) return
    if (!socialEmail.trim()) { setError('이메일을 입력해 주세요.'); return }
    if (!isValidSignupEmail(socialEmail)) { setError(EMAIL_MESSAGE); return }
    if (socialPending.provider === 'google') void continueWithGoogle(socialPending.credential, socialEmail)
    else void continueWithKakaoAccessToken(socialPending.accessToken, socialEmail)
  }

  function cancelSocialSignup() {
    setSocialPending(null); setSocialEmail(''); setError('')
  }

  const edit = (setter: (value: string) => void) => (event: React.ChangeEvent<HTMLInputElement>) => { setter(event.target.value); setError('') }

  const brandHeader = (
    <div className="auth-brand-block">
      <span className="auth-app-symbol" aria-hidden="true">
        <svg width="38" height="38" viewBox="0 0 40 40" fill="none">
          <path d="M20 8c-5.3 0-9 3.8-9 8.8 0 6.6 9 14.7 9 14.7s9-8.1 9-14.7c0-5-3.7-8.8-9-8.8Z" fill="#4790ff" />
          <circle cx="20" cy="16.8" r="3.2" fill="#fff" />
        </svg>
      </span>
      <div className="auth-brand-copy">
        <strong className="auth-brand-wordmark">LOST QUEST<span className="brand-dot">.</span></strong>
        <p className="auth-tagline">내 주변 분실·습득물 통합 탐색<br />잃어버린 순간에서, 다시 만나는 순간까지</p>
      </div>
    </div>
  )

  const secondaryLinks = (
    <nav className="auth-secondary-links" aria-label="계정 안내">
      {isSignup
        ? <Link to={`/login${authSearch}`}>로그인</Link>
        : <Link to={`/signup${authSearch}`}>회원가입</Link>}
      <Link to="/search">로그인 없이 물품 찾기</Link>
    </nav>
  )

  function openPolicyDoc(event: React.MouseEvent<HTMLAnchorElement>) {
    event.preventDefault()
    event.stopPropagation()
  }

  const passwordForm = (
    <form onSubmit={submit} className="auth-form auth-form-minimal" noValidate>
      {isSignup && <p className="auth-signup-helper">필수만 입력하면 바로 가입할 수 있어요</p>}
      {isSignup && <div className="form-field">
        <label className="sr-only" htmlFor="auth-nickname">닉네임</label>
        <div className="auth-input"><UserRound size={18} aria-hidden="true" /><input id="auth-nickname" value={nickname} onChange={edit(setNickname)} maxLength={20} autoComplete="nickname" placeholder="닉네임" /></div>
      </div>}
      <div className="form-field">
        <label className="sr-only" htmlFor="auth-email">이메일</label>
        <div className="auth-input"><Mail size={18} aria-hidden="true" /><input id="auth-email" type="email" value={email} onChange={edit(setEmail)} maxLength={254} autoComplete="email" placeholder="이메일" /></div>
      </div>
      <div className="form-field">
        <label className="sr-only" htmlFor="auth-password">비밀번호</label>
        <div className="auth-input"><LockKeyhole size={18} aria-hidden="true" /><input id="auth-password" type="password" value={password} onChange={edit(setPassword)} maxLength={64} autoComplete={isSignup ? 'new-password' : 'current-password'} placeholder={isSignup ? '비밀번호 (8자 이상)' : '비밀번호'} /></div>
        {isSignup && <p className="auth-password-hint">8자 이상 · 영문·숫자 포함 권장</p>}
      </div>
      {isSignup && (
        <label className="auth-agree">
          <input type="checkbox" checked={agreed} onChange={event => { setAgreed(event.target.checked); setError('') }} />
          <span className="auth-agree-copy">
            <span className="auth-agree-main">이메일과 닉네임 저장에 동의해요.</span>
            <span className="auth-agree-policies">
              <a className="auth-policy-link" href="#terms" onClick={openPolicyDoc}>이용약관</a>
              <span className="auth-policy-sep" aria-hidden="true">·</span>
              <a className="auth-policy-link" href="#privacy" onClick={openPolicyDoc}>개인정보 처리방침</a>
            </span>
          </span>
        </label>
      )}
      {error && <p className="field-error" role="alert" style={{ whiteSpace: 'pre-line' }}>{error}</p>}
      <button type="submit" className="button button-primary auth-submit" disabled={submitting} aria-busy={submitting}>{submitting ? '처리 중이에요…' : isSignup ? '가입하기' : '로그인'}</button>
    </form>
  )

  return <div className="page-container auth-page">
    <div className="auth-layout">
      <section className="auth-panel">
        {isLoggedIn ? <div className="auth-welcome">
          {brandHeader}
          <span className="auth-welcome-icon"><Check size={29} /></span>
          <h2>{profile.name}님,<br />다시 만나 반가워요!</h2>
          <p className="muted">{authUser?.email}</p>
          <Link className="button button-primary auth-submit" to={returnTo}>계속 둘러보기</Link>
        </div> : socialPending ? <>
          {brandHeader}
          <form onSubmit={submitSocialEmail} className="auth-form auth-form-minimal auth-google-email" noValidate>
            <div className="form-field">
              <label className="sr-only" htmlFor="auth-social-email">이메일</label>
              <div className="auth-input"><Mail size={18} aria-hidden="true" /><input id="auth-social-email" type="email" value={socialEmail} onChange={edit(setSocialEmail)} maxLength={254} autoComplete="email" placeholder="이메일" /></div>
            </div>
            {error && <p className="field-error" role="alert" style={{ whiteSpace: 'pre-line' }}>{error}</p>}
            <button type="submit" className="button button-primary auth-submit" disabled={submitting} aria-busy={submitting}>{submitting ? '처리 중이에요…' : '시작하기'}</button>
            <button type="button" className="button button-secondary auth-submit" disabled={submitting} onClick={cancelSocialSignup}>취소</button>
          </form>
        </> : isSignup ? <>
          {brandHeader}
          {passwordForm}
          {secondaryLinks}
        </> : showPasswordLogin ? <>
          {brandHeader}
          <button type="button" className="auth-step-back" onClick={() => { setShowPasswordLogin(false); setError('') }}>
            <ArrowLeft size={16} aria-hidden="true" /> 다른 방법으로
          </button>
          {passwordForm}
          {secondaryLinks}
        </> : <>
          {brandHeader}
          <div className="auth-entry-stack">
            <GoogleSignInButton variant="entry" mode="signin" disabled={submitting} onCredential={credential => void continueWithGoogle(credential)} />
            <KakaoSignInButton disabled={submitting} state={returnTo === '/' ? '' : returnTo} />
            <button
              type="button"
              className="auth-entry-btn auth-entry-general"
              disabled={submitting}
              onClick={() => { setShowPasswordLogin(true); setError('') }}
            >
              <Mail size={18} aria-hidden="true" />
              <span>일반 로그인</span>
            </button>
          </div>
          {error && <p className="field-error auth-entry-error" role="alert" style={{ whiteSpace: 'pre-line' }}>{error}</p>}
          {secondaryLinks}
        </>}
      </section>
    </div>
  </div>
}
