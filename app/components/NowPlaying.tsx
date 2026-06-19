'use client'
import { useRoomStore } from '@/store/roomStore'

export default function NowPlaying() {
    const { currentTrack, isPlaying } = useRoomStore()

    if (!currentTrack) {
        return (
            <div className="np-empty">
                <div className="np-empty-box">
                    <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ opacity: 0.8 }}>
                        <path d="M9 18V5l12-2v13" />
                        <circle cx="6" cy="18" r="3" />
                        <circle cx="18" cy="16" r="3" />
                    </svg>
                </div>
                <h2 className="np-empty-title">Belum ada lagu yang diputar</h2>
                <p className="np-empty-subtitle">Antrean playlist kosong</p>

                <style jsx>{`
                    .np-empty {
                        display: flex;
                        flex-direction: column;
                        align-items: center;
                        justify-content: center;
                        padding: 32px 16px 20px;
                        text-align: center;
                    }
                    .np-empty-box {
                        width: 180px;
                        height: 180px;
                        border-radius: 16px;
                        background: #357370;
                        display: flex;
                        align-items: center;
                        justify-content: center;
                        color: rgba(255, 255, 255, 0.4);
                        margin-bottom: 24px;
                        box-shadow: 0 8px 32px rgba(0, 0, 0, 0.08);
                    }
                    .np-empty-title {
                        font-size: 22px;
                        font-weight: 700;
                        color: #ffffff;
                        margin-bottom: 6px;
                        font-family: inherit;
                    }
                    .np-empty-subtitle {
                        font-size: 13px;
                        color: var(--text-muted-mint, #92c1bf);
                        font-family: inherit;
                    }
                `}</style>
            </div>
        )
    }

    return (
        <div className="np">
            <div className="np-cover-wrap">
                <img
                    src={currentTrack.coverUrl || undefined}
                    alt={currentTrack.title}
                    className="np-cover"
                />
                {isPlaying && (
                    <div className="np-eq">
                        <span className="np-eq-bar" /><span className="np-eq-bar" /><span className="np-eq-bar" /><span className="np-eq-bar" />
                    </div>
                )}
            </div>
            <div className="np-title" title={currentTrack.title}>{currentTrack.title}</div>
            <div className="np-artist">{currentTrack.artist}</div>

            <style jsx>{`
                .np {
                    display: flex;
                    flex-direction: column;
                    align-items: center;
                    padding: 32px 16px 20px;
                }
                .np-cover-wrap {
                    position: relative;
                    margin-bottom: 24px;
                }
                .np-cover {
                    width: 180px;
                    height: 180px;
                    border-radius: 16px;
                    object-fit: cover;
                    box-shadow: 0 8px 32px rgba(0, 0, 0, 0.15);
                    border: none;
                    background: #357370;
                }
                .np-eq {
                    position: absolute;
                    bottom: 8px;
                    left: 50%;
                    transform: translateX(-50%);
                    display: flex;
                    align-items: flex-end;
                    gap: 3px;
                    height: 20px;
                }
                .np-eq-bar {
                    width: 3px;
                    background: var(--accent-mint, #2fd69e);
                    border-radius: 2px;
                    animation: eq-dance 0.6s ease-in-out infinite;
                }
                .np-eq-bar:nth-child(1) { height: 8px; animation-delay: 0s; }
                .np-eq-bar:nth-child(2) { height: 16px; animation-delay: 0.15s; }
                .np-eq-bar:nth-child(3) { height: 10px; animation-delay: 0.3s; }
                .np-eq-bar:nth-child(4) { height: 14px; animation-delay: 0.1s; }
                @keyframes eq-dance {
                    0%, 100% { height: 6px; }
                    50% { height: 18px; }
                }
                .np-title {
                    font-size: 22px;
                    font-weight: 700;
                    color: #ffffff;
                    text-align: center;
                    margin-bottom: 6px;
                    max-width: 100%;
                    overflow: hidden;
                    text-overflow: ellipsis;
                    white-space: nowrap;
                }
                .np-artist {
                    font-size: 13px;
                    color: var(--text-muted-mint, #92c1bf);
                    margin-bottom: 0px;
                }
            `}</style>
        </div>
    )
}