'use client'
import { useState, ChangeEvent } from 'react'
import { useRoomStore } from '@/store/roomStore'
import { supabase } from '@/lib/supabase'

type Props = {
    roomId: string
    userId: string
    canManageMusic?: boolean
}

function formatTime(seconds: number): string {
    if (isNaN(seconds) || seconds < 0) return "0:00"
    const m = Math.floor(seconds / 60)
    const s = Math.floor(seconds % 60)
    return `${m}:${s.toString().padStart(2, '0')}`
}

export default function PlayerControls({ roomId, userId, canManageMusic = false }: Props) {
    const { currentTrack, isPlaying, setIsPlaying, currentTimestamp, duration, requestSeek, playlistVideoIds, playlistIndex } = useRoomStore()
    const [isSeeking, setIsSeeking] = useState(false)
    const [seekValue, setSeekValue] = useState(0)

    async function broadcastUpdate(track: typeof currentTrack, playing: boolean, ts?: number) {
        await fetch('/api/rooms/update', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ roomId, track, isPlaying: playing, currentTimestamp: ts ?? currentTimestamp }),
        })
    }

    async function handlePlay() {
        if (!canManageMusic) return
        setIsPlaying(true)
        await broadcastUpdate(currentTrack, true)
    }

    async function handlePause() {
        if (!canManageMusic) return
        setIsPlaying(false)
        await broadcastUpdate(currentTrack, false)
    }

    async function handleNext() {
        if (!canManageMusic) return
        if (playlistIndex < playlistVideoIds.length - 1) {
            window.dispatchEvent(new Event('player-next'))
        }
    }

    async function handlePrev() {
        if (!canManageMusic) return
        if (currentTimestamp > 3 || playlistIndex === 0) {
            // Jika sudah lebih dari 3 detik, kembali ke awal lagu
            requestSeek(0)
            await broadcastUpdate(currentTrack, true, 0)
        } else {
            // Jika kurang dari 3 detik dan ada lagu sebelumnya, kembali ke lagu sebelumnya
            window.dispatchEvent(new Event('player-prev'))
        }
    }

    function handleSeekStart() {
        if (!canManageMusic) return
        setIsSeeking(true)
        setSeekValue(currentTimestamp)
    }

    function handleSeekChange(e: ChangeEvent<HTMLInputElement>) {
        if (!canManageMusic) return
        setSeekValue(Number(e.target.value))
    }

    async function handleSeekEnd() {
        if (!canManageMusic) return
        setIsSeeking(false)
        requestSeek(seekValue)
        // Broadcast ke semua listener
        await broadcastUpdate(currentTrack, isPlaying, seekValue)
    }

    const displayTime = isSeeking ? seekValue : currentTimestamp
    const progress = duration > 0 ? (displayTime / duration) * 100 : 0

    return (
        <div className="pc">
            {/* Seek Bar */}
            <div className="pc-seek-wrap">
                <span className="pc-time">{formatTime(displayTime)}</span>
                <div className={`pc-seek-bar-container ${!canManageMusic ? 'disabled' : ''}`}>
                    <div className="pc-seek-bar-bg">
                        <div className="pc-seek-bar-fill" style={{ width: `${progress}%` }} />
                    </div>
                    <input
                        type="range"
                        min={0}
                        max={duration || 100}
                        value={isNaN(displayTime) ? 0 : displayTime}
                        onMouseDown={handleSeekStart}
                        onTouchStart={handleSeekStart}
                        onChange={handleSeekChange}
                        onMouseUp={handleSeekEnd}
                        onTouchEnd={handleSeekEnd}
                        className="pc-seek-slider"
                        disabled={!canManageMusic}
                    />
                </div>
                <span className="pc-time">{formatTime(duration)}</span>
            </div>

            {/* Buttons */}
            <div className="pc-buttons">
                <button onClick={handlePrev} className="pc-btn" title="Ulang dari awal" disabled={!canManageMusic}>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M6 6h2v12H6zm3.5 6l8.5 6V6z" /></svg>
                </button>

                {isPlaying ? (
                    <button onClick={handlePause} className="pc-btn pc-btn-main" title="Jeda" disabled={!canManageMusic}>
                        <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M6 4h4v16H6zM14 4h4v16h-4z" /></svg>
                    </button>
                ) : (
                    <button onClick={handlePlay} className="pc-btn pc-btn-main" title="Putar" disabled={!canManageMusic}>
                        <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z" /></svg>
                    </button>
                )}

                <button onClick={handleNext} className="pc-btn" title="Lagu berikutnya" disabled={!canManageMusic}>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M6 18l8.5-6L6 6v12zM16 6v12h2V6h-2z" /></svg>
                </button>
            </div>

            <style jsx>{`
                .pc {
                    display: flex;
                    flex-direction: column;
                    gap: 8px;
                    padding: 8px 0 4px;
                    width: 100%;
                }
                .pc-seek-wrap {
                    display: flex;
                    align-items: center;
                    gap: 10px;
                    padding: 0 4px;
                    width: 100%;
                }
                .pc-time {
                    font-size: 11px;
                    color: var(--text-white, #ffffff);
                    font-variant-numeric: tabular-nums;
                    min-width: 32px;
                    text-align: center;
                    font-family: monospace;
                    opacity: 0.7;
                }
                .pc-seek-bar-container {
                    flex: 1;
                    position: relative;
                    height: 18px;
                    display: flex;
                    align-items: center;
                }
                .pc-seek-bar-bg {
                    width: 100%;
                    height: 4px;
                    background: var(--bg-input-dark, #275553);
                    border-radius: 4px;
                    overflow: hidden;
                }
                .pc-seek-bar-fill {
                    height: 100%;
                    background: var(--accent-mint, #2fd69e);
                    border-radius: 4px;
                    transition: width 0.15s linear;
                }
                .pc-seek-slider {
                    position: absolute;
                    top: 0;
                    left: 0;
                    width: 100%;
                    height: 100%;
                    opacity: 0;
                    cursor: pointer;
                    margin: 0;
                    -webkit-appearance: none;
                    appearance: none;
                }
                .pc-seek-slider:disabled {
                    cursor: not-allowed;
                }
                .pc-seek-slider::-webkit-slider-thumb {
                    -webkit-appearance: none;
                    width: 14px;
                    height: 14px;
                    border-radius: 50%;
                    background: var(--accent-mint, #2fd69e);
                    cursor: pointer;
                }
                .pc-seek-bar-container:not(.disabled):hover .pc-seek-bar-bg {
                    height: 6px;
                }
                .pc-seek-bar-container:not(.disabled):hover .pc-seek-slider {
                    opacity: 1;
                }
                .pc-buttons {
                    display: flex;
                    gap: 16px;
                    align-items: center;
                    justify-content: center;
                }
                .pc-btn {
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    width: 40px;
                    height: 40px;
                    background: rgba(255, 255, 255, 0.05);
                    border: 1px solid rgba(255, 255, 255, 0.1);
                    border-radius: 50%;
                    color: var(--text-white, #ffffff);
                    cursor: pointer;
                    transition: all 0.2s;
                }
                .pc-btn:hover:not(:disabled) {
                    background: rgba(255, 255, 255, 0.15);
                    color: var(--text-white, #ffffff);
                    border-color: rgba(255, 255, 255, 0.25);
                    transform: scale(1.08);
                }
                .pc-btn:disabled {
                    opacity: 0.35;
                    cursor: not-allowed;
                }
                .pc-btn-main {
                    width: 52px;
                    height: 52px;
                    background: var(--accent-mint, #2fd69e);
                    border: none;
                    color: #1a423f;
                    box-shadow: 0 4px 16px rgba(47, 214, 158, 0.25);
                }
                .pc-btn-main:hover:not(:disabled) {
                    background: var(--accent-mint-hover, #34e2a8);
                    color: #1a423f;
                    box-shadow: 0 6px 24px rgba(47, 214, 158, 0.4);
                }
            `}</style>
        </div>
    )
}