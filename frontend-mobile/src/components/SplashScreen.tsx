export default function SplashScreen() {
  return (
    <div className="app-splash" role="status" aria-live="polite" aria-label="LOST QUEST 앱을 시작하는 중">
      <span className="app-splash-mark" aria-hidden="true">
        <svg width="38" height="38" viewBox="0 0 40 40" fill="none">
          <path d="M20 8c-5.3 0-9 3.8-9 8.8 0 6.6 9 14.7 9 14.7s9-8.1 9-14.7c0-5-3.7-8.8-9-8.8Z" fill="#4790ff" />
          <circle cx="20" cy="16.8" r="3.2" fill="#fff" />
        </svg>
      </span>
      <strong className="app-splash-title">
        LOST QUEST<span className="brand-dot">.</span>
      </strong>
      <p className="app-splash-sub">다시 만나는 여정을 준비하고 있어요</p>
      <span className="app-splash-loader" aria-hidden="true">
        <span />
      </span>
    </div>
  );
}
