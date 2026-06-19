'use client'
import { signIn } from 'next-auth/react'
import LogoSVG from '@/app/components/LogoSVG'

export default function LoginPage() {
    return (
        <div className="login-page">
            <header className="login-nav">
                <span className="brand-name" style={{ display: 'inline-flex', alignItems: 'center' }}>
                    <LogoSVG className="w-8 h-8" />
                </span>
                <a href="#" className="help-link">Help</a>
            </header>

            {/* ===== LOGIN CARD ===== */}
            <div className="login-card-wrapper">
                <div className="login-card">
                    <div className="circular-music-badge">
                        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" xmlns="http://www.w3.org/2000/svg">
                            <path d="M9 18V5l12-2v13" />
                            <circle cx="6" cy="18" r="3" />
                            <circle cx="18" cy="16" r="3" />
                        </svg>
                    </div>
                    <h2>Debar</h2>
                    <p className="subtitle">Denger Bareng — Listen Together</p>

                    <button
                        onClick={() => signIn('google', { callbackUrl: '/protected' })}
                        className="btn-login-google"
                    >
                        <svg width="18" height="18" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                            <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
                            <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                            <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" fill="#FBBC05"/>
                            <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
                        </svg>
                        Masuk dengan Google
                    </button>

                    <button
                        onClick={() => signIn('credentials', { callbackUrl: '/protected' })}
                        className="btn-login-guest"
                    >
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" xmlns="http://www.w3.org/2000/svg">
                            <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>
                        </svg>
                        Masuk sebagai Tamu
                    </button>

                    <div className="login-divider">
                        <div className="login-divider-line" />
                        <span className="login-divider-text">Professional Music Discovery</span>
                        <div className="login-divider-line" />
                    </div>
                </div>
            </div>

            {/* ===== FOOTER ===== */}
            <footer className="login-footer">
                <div className="login-footer-left">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" xmlns="http://www.w3.org/2000/svg" style={{ color: '#2a6f6d' }}>
                        <path d="M9 18V5l12-2v13" />
                        <circle cx="6" cy="18" r="3" />
                        <circle cx="18" cy="16" r="3" />
                    </svg>
                    <span>Debar</span>
                </div>
                <div className="login-footer-center">
                    © 2024 Debar Music Platform. All rights reserved.
                </div>
                <div className="login-footer-right">
                    <a href="#">Privacy Policy</a>
                    <a href="#">Terms of Service</a>
                    <a href="#">Contact Support</a>
                </div>
            </footer>
        </div>
    )
}