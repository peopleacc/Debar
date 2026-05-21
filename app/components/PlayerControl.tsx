'use client'
import { useRoomStore } from '@/store/roomStore'
import { supabase } from '@/lib/supabase'

type Props = {
    roomId: string
    userId: string
}

export default function PlayerControls({ roomId, userId }: Props) {
    const { currentTrack, queue, isPlaying, setIsPlaying, setCurrentTrack, setQueue, currentTimestamp } = useRoomStore()

    async function broadcastUpdate(track: typeof currentTrack, playing: boolean) {
        await fetch('/api/rooms/update', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ roomId, track, isPlaying: playing, currentTimestamp }),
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
        await fetch('/api/rooms/update', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ roomId, track: currentTrack, isPlaying: true, currentTimestamp: 0 }),
        })
    }

    return (
        <div className="pc">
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

            <style jsx>{`
                .pc {
                    display: flex;
                    gap: 12px;
                    align-items: center;
                    justify-content: center;
                    padding: 8px 0 4px;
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