const S = ({ size = 16, children }) => (<svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
    {children}
  </svg>);
export const IconPlay = (p) => <S {...p}><path d="M7 4.5v15l12-7.5z" fill="currentColor" stroke="none"/></S>;
export const IconPause = (p) => <S {...p}><rect x="6" y="4.5" width="4" height="15" rx="1" fill="currentColor" stroke="none"/><rect x="14" y="4.5" width="4" height="15" rx="1" fill="currentColor" stroke="none"/></S>;
export const IconNext = (p) => <S {...p}><path d="M6 5l9 7-9 7z" fill="currentColor" stroke="none"/><path d="M18 5v14"/></S>;
export const IconPrev = (p) => <S {...p}><path d="M18 5l-9 7 9 7z" fill="currentColor" stroke="none"/><path d="M6 5v14"/></S>;
export const IconEnd = (p) => <S {...p}><path d="M4 5l7 7-7 7zM12 5l7 7-7 7z" fill="currentColor" stroke="none"/></S>;
export const IconReset = (p) => <S {...p}><path d="M4 12a8 8 0 1 0 2.5-5.8"/><path d="M4 4v4.5h4.5"/></S>;
export const IconDownload = (p) => <S {...p}><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></S>;
export const IconUpload = (p) => <S {...p}><path d="M12 20V9M7 13l5-5 5 5M5 4h14"/></S>;
export const IconSpark = (p) => <S {...p}><path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5L18 18M6 18l2.5-2.5M15.5 8.5L18 6"/></S>;
export const IconDice = (p) => <S {...p}><rect x="4" y="4" width="16" height="16" rx="3"/><circle cx="9" cy="9" r="1.2" fill="currentColor"/><circle cx="15" cy="15" r="1.2" fill="currentColor"/><circle cx="15" cy="9" r="1.2" fill="currentColor"/><circle cx="9" cy="15" r="1.2" fill="currentColor"/></S>;
export const IconMoon = (p) => <S {...p}><path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11z"/></S>;
export const IconSun = (p) => <S {...p}><circle cx="12" cy="12" r="4"/><path d="M12 2v2.5M12 19.5V22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M2 12h2.5M19.5 12H22M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8"/></S>;

export const LogoAxb = () => (
  <svg className="logo-svg" viewBox="0 0 44 44" fill="none" aria-hidden="true">
    {/* Matrix brackets [ A ] */}
    <path className="logo-bracket" d="M10 9H6.5v26H10" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
    <path className="logo-bracket" d="M25 9h3.5v26H25" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
    {/* 2x2 Matrix cells chasing around the matrix */}
    <rect className="logo-cell logo-pivot-1" x="11" y="13" width="5.5" height="5.5" rx="1.5" fill="#f59e0b"/>
    <rect className="logo-cell logo-off-1" x="18.5" y="13" width="5.5" height="5.5" rx="1.5" fill="currentColor" fillOpacity="0.65"/>
    <rect className="logo-cell logo-off-2" x="11" y="20.5" width="5.5" height="5.5" rx="1.5" fill="currentColor" fillOpacity="0.65"/>
    <rect className="logo-cell logo-pivot-2" x="18.5" y="20.5" width="5.5" height="5.5" rx="1.5" fill="#f59e0b"/>
    {/* "= b" vector indicator */}
    <path className="logo-eq" d="M31.5 19.5h5M31.5 24h5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"/>
    <circle className="logo-vec" cx="39" cy="14" r="2.2" fill="#38bdf8"/>
    <circle className="logo-vec logo-vec-2" cx="39" cy="29.5" r="2.2" fill="#f59e0b"/>
    {/* Subtle base Ax=b bar */}
    <path className="logo-scan" d="M13 31.5h9" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeOpacity="0.85"/>
  </svg>
);
