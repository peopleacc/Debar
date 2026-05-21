'use client'
import { useRoomStore } from '@/store/roomStore'

export default function NowPlaying() {
    const { currentTrack, isPlaying } = useRoomStore()

    if (!currentTrack) {
        return (
            <div className="np-empty">
                <div className="np-empty-icon">🎵</div>
                <p className="np-empty-text">Belum ada lagu yang diputar</p>
                <style jsx>{`
                    .np-empty {
                        display: flex;
                        flex-direction: column;
                        align-items: center;
                        justify-content: center;
                        padding: 40px 20px;
                        text-align: center;
                    }
                    .np-empty-icon {
                        font-size: 40px;
                        margin-bottom: 12px;
                        opacity: 0.4;
                    }
                    .np-empty-text {
                        font-size: 14px;
                        color: #555;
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
            <div className="np-title">{currentTrack.title}</div>
            <div className="np-artist">{currentTrack.artist}</div>
            <div className={`np-status ${isPlaying ? 'playing' : ''}`}>
                {isPlaying ? '▶ Sedang diputar' : '⏸ Dijeda'}
            </div>

            <style jsx>{`
                .np {
                    display: flex;
                    flex-direction: column;
                    align-items: center;
                    padding: 24px 16px 16px;
                }
                .np-cover-wrap {
                    position: relative;
                    margin-bottom: 16px;
                }
                .np-cover {
                    width: 180px;
                    height: 180px;
                    border-radius: 14px;
                    object-fit: cover;
                    box-shadow: 0 8px 32px rgba(0, 0, 0, 0.5);
                    border: 2px solid rgba(86, 130, 177, 0.15);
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
                    background: #5682B1;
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
                    font-size: 18px;
                    font-weight: 700;
                    color: #fff;
                    text-align: center;
                    margin-bottom: 4px;
                    max-width: 100%;
                    overflow: hidden;
                    text-overflow: ellipsis;
                    white-space: nowrap;
                }
                .np-artist {
                    font-size: 14px;
                    color: #888;
                    margin-bottom: 8px;
                }
                .np-status {
                    font-size: 12px;
                    padding: 4px 12px;
                    border-radius: 100px;
                    background: rgba(255, 255, 255, 0.05);
                    color: #666;
                }
                .np-status.playing {
                    background: rgba(86, 130, 177, 0.1);
                    color: #5682B1;
                }
            `}</style>
        </div>
    )
}