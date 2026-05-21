'use client'
import { signIn } from 'next-auth/react'

export default function LoginPage() {
    return (
        <div style={{
            minHeight: '100vh',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            background: '#0f0f0f',
            color: '#fff'
        }}>
            <h1 style={{ fontSize: 32, fontWeight: 700, marginBottom: 8 }}>🎵 Debar</h1>
            <p style={{ opacity: 0.5, marginBottom: 32 }}>Denger Bareng — Listen Together</p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <button
                    onClick={() => signIn('google', { callbackUrl: '/protected' })}
                    style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 10,
                        padding: '12px 24px',
                        background: '#fff',
                        color: '#000',
                        border: 'none',
                        borderRadius: 8,
                        fontSize: 15,
                        fontWeight: 500,
                        cursor: 'pointer',
                        width: '240px',
                        justifyContent: 'center'
                    }}
                >
                    <img src="https://www.google.com/favicon.ico" width={18} height={18} alt="Google" />
                    Masuk dengan Google
                </button>

                <button
                    onClick={() => signIn('credentials', { callbackUrl: '/protected' })}
                    style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 10,
                        padding: '12px 24px',
                        background: 'rgba(255, 255, 255, 0.1)',
                        color: '#fff',
                        border: '1px solid rgba(255, 255, 255, 0.2)',
                        borderRadius: 8,
                        fontSize: 15,
                        fontWeight: 500,
                        cursor: 'pointer',
                        width: '240px',
                        justifyContent: 'center',
                        transition: 'background 0.2s'
                    }}
                    onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(255, 255, 255, 0.15)'}
                    onMouseLeave={(e) => e.currentTarget.style.background = 'rgba(255, 255, 255, 0.1)'}
                >
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>
                    </svg>
                    Masuk sebagai Tamu
                </button>
            </div>
        </div>
    )
}