'use client'
import { useState, ChangeEvent } from 'react'
import { useRoomStore } from '@/store/roomStore'
import { supabase } from '@/lib/supabase'

type Props = {
    roomId: string
    userId: string
}

function formatTime(seconds: number): string {
    if (isNaN(seconds) || seconds < 0) return "0:00"
    const m = Math.floor(seconds / 60)
    const s = Math.floor(seconds % 60)
    return `${m}:${s.toString().padStart(2, '0')}`
}

export default function PlayerControls({ roomId, userId }: Props) {
    const { currentTrack, queue, isPlaying, setIsPlaying, setCurrentTrack, setQueue, currentTimestamp, duration, requestSeek } = useRoomStore()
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
        setIsPlaying(true)
        await broadcastUpdate(currentTrack, true)
    }

    async function handlePause() {
        setIsPlaying(false)
        await broadcastUpdate(currentTrack, false)
    }

    async function handleNext() {
        if (queue.length === 0) return

        // Mark lagu sekarang sebagai FINISHED di DB
        if (currentTrack) {
            await supabase
                .from('room_queue')
                .update({ status: 'FINISHED' })
                .eq('room_id', roomId)
                .eq('youtube_video_id', currentTrack.ytVideoId)
                .eq('status', 'PLAYING')
        }

        const next = queue[0]
        const remaining = queue.slice(1)

        // Mark lagu berikutnya sebagai PLAYING
        await supabase
            .from('room_queue')
            .update({ status: 'PLAYING' })
            .eq('room_id', roomId)
            .eq('youtube_video_id', next.ytVideoId)
            .eq('status', 'PENDING')

        setCurrentTrack(next)
        setQueue(remaining)
        await broadcastUpdate(next, true)

        // Broadcast queue update ke semua listener
        const ch = supabase.channel(`queue-notify:${roomId}`)
        ch.subscribe((status) => {
            if (status === 'SUBSCRIBED') {
                ch.send({ type: 'broadcast', event: 'queue_updated', payload: {} })
                setTimeout(() => supabase.removeChannel(ch), 1000)
            }
        })
    }

    async function handlePrev() {
        requestSeek(0)
        await broadcastUpdate(currentTrack, true, 0)
    }

    function handleSeekStart() {
        setIsSeeking(true)
        setSeekValue(currentTimestamp)
    }

    function handleSeekChange(e: ChangeEvent<HTMLInputElement>) {
        setSeekValue(Number(e.target.value))
    }

    async function handleSeekEnd() {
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
                <div className="pc-seek-bar-container">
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
                    />
                </div>
                <span className="pc-time">{formatTime(duration)}</span>
            </div>

            {/* Buttons */}
            <div className="pc-buttons">
                <button onClick={handlePrev} className="pc-btn" title="Ulang dari awal">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M6 6h2v12H6zm3.5 6l8.5 6V6z" /></svg>
                </button>

                {isPlaying ? (
                    <button onClick={handlePause} className="pc-btn pc-btn-main" title="Jeda">
                        <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M6 4h4v16H6zM14 4h4v16h-4z" /></svg>
                    </button>
                ) : (
                    <button onClick={handlePlay} className="pc-btn pc-btn-main" title="Putar">
                        <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z" /></svg>
                    </button>
                )}

                <button onClick={handleNext} className="pc-btn" title="Lagu berikutnya">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M6 18l8.5-6L6 6v12zM16 6v12h2V6h-2z" /></svg>
                </button>
            </div>

            <style jsx>{`
                .pc {
                    display: flex;
                    flex-direction: column;
                    gap: 8px;
                    padding: 8px 0 4px;
                }
                .pc-seek-wrap {
                    display: flex;
                    align-items: center;
                    gap: 10px;
                    padding: 0 4px;
                }
                .pc-time {
                    font-size: 11px;
                    color: #888;
                    font-variant-numeric: tabular-nums;
                    min-width: 32px;
                    text-align: center;
                    font-family: monospace;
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
                    background: rgba(255, 255, 255, 0.08);
                    border-radius: 4px;
                    overflow: hidden;
                }
                .pc-seek-bar-fill {
                    height: 100%;
                    background: linear-gradient(90deg, #5682B1, #7DA8D4);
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
                .pc-seek-slider::-webkit-slider-thumb {
                    -webkit-appearance: none;
                    width: 14px;
                    height: 14px;
                    border-radius: 50%;
                    background: #5682B1;
                    cursor: pointer;
                }
                .pc-seek-bar-container:hover .pc-seek-bar-bg {
                    height: 6px;
                }
                .pc-seek-bar-container:hover .pc-seek-slider {
                    opacity: 1;
                }
                .pc-buttons {
                    display: flex;
                    gap: 12px;
                    align-items: center;
                    justify-content: center;
                }
                .pc-btn {
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    width: 40px;
                    height: 40px;
                    background: rgba(255, 255, 255, 0.04);
                    border: 1px solid rgba(255, 255, 255, 0.06);
                    border-radius: 50%;
                    color: #aaa;
                    cursor: pointer;
                    transition: all 0.2s;
                }
                .pc-btn:hover {
                    background: rgba(86, 130, 177, 0.1);
                    color: #5682B1;
                    border-color: rgba(86, 130, 177, 0.2);
                    transform: scale(1.08);
                }
                .pc-btn-main {
                    width: 52px;
                    height: 52px;
                    background: linear-gradient(135deg, #5682B1, #4A72A0);
                    border: none;
                    color: #fff;
                    box-shadow: 0 4px 16px rgba(86, 130, 177, 0.3);
                }
                .pc-btn-main:hover {
                    background: linear-gradient(135deg, #6892C1, #5682B1);
                    color: #fff;
                    box-shadow: 0 6px 24px rgba(86, 130, 177, 0.4);
                }
            `}</style>
        </div>
    )
}