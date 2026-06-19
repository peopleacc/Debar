'use client'
import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useRoomStore } from '@/store/roomStore'

type PlaylistTrack = {
    id: string
    youtube_video_id: string
    title: string
    artist: string
    cover_url: string
}

export default function QueueList({ roomId, isHost }: { roomId: string; isHost: boolean }) {
    const [tracks, setTracks] = useState<PlaylistTrack[]>([])
    const { playlistIndex, playlistVideoIds } = useRoomStore()
    const playerRef = useRoomStore((s) => s.currentTrack)

    const fetchPlaylistTracks = () => {
        // Ambil semua lagu dari room_queue yang berstatus PLAYING (playlist aktif)
        fetch(`/api/queue?roomId=${roomId}&_t=${Date.now()}`, { cache: 'no-store' })
            .then(res => res.json())
            .then(data => {
                if (Array.isArray(data)) setTracks(data)
            })
    }

    useEffect(() => {
        let abortController = new AbortController()

        const fetchActive = () => {
            abortController.abort() // Cancel previous request
            abortController = new AbortController()

            fetch(`/api/queue?roomId=${roomId}&status=PLAYING&_t=${Date.now()}`, { 
                cache: 'no-store',
                signal: abortController.signal
            })
                .then(res => {
                    if (!res.ok) throw new Error('Network response was not ok')
                    return res.json()
                })
                .then(data => {
                    if (Array.isArray(data)) setTracks(data)
                })
                .catch(err => {
                    if (err.name !== 'AbortError') console.error('Error fetching queue:', err)
                })
        }
        fetchActive()

        // Subscribe perubahan queue
        const dbChannel = supabase
            .channel(`queue-db:${roomId}`)
            .on('postgres_changes', {
                event: '*',
                schema: 'public',
                table: 'room_queue',
                filter: `room_id=eq.${roomId}`
            }, () => {
                fetchActive()
            })
            .subscribe()

        const notifyChannel = supabase
            .channel(`queue-notify:${roomId}`)
            .on('broadcast', { event: 'queue_updated' }, () => {
                fetchActive()
            })
            .subscribe()

        return () => {
            abortController.abort()
            supabase.removeChannel(dbChannel)
            supabase.removeChannel(notifyChannel)
        }
    }, [roomId])

    // Handle playVideoAt saat klik lagu di playlist
    function handlePlayAt(index: number) {
        if (!isHost) return
        // Akan di-broadcast lewat onStateChange di HiddenPlayer
        // Kita hanya perlu memanggil YouTube API secara langsung
        // Tapi karena playerRef ada di HiddenPlayer, kita gunakan store event
        // Untuk saat ini, kita gunakan custom event
        window.dispatchEvent(new CustomEvent('playlist-play-at', { detail: { index } }))
    }

    return (
        <div className="plq">
            <h3 className="plq-title">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <polygon points="5 3 19 12 5 21 5 3" />
                </svg>
                Playlist Play <span className="plq-count">{tracks.length}</span>
            </h3>
            <ul className="plq-list">
                {tracks.map((item, i) => {
                    const isActive = i === playlistIndex
                    return (
                        <li
                            key={item.id || item.youtube_video_id + i}
                            className={`plq-item ${isActive ? 'plq-active' : ''} ${isHost ? 'plq-clickable' : ''}`}
                            onClick={() => isHost && handlePlayAt(i)}
                            title={isHost ? `Lompat ke "${item.title}"` : ''}
                        >
                            <span className={`plq-num ${isActive ? 'plq-num-active' : ''}`}>
                                {isActive ? (
                                    <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>
                                ) : (
                                    i + 1
                                )}
                            </span>
                            <img src={item.cover_url || undefined} alt={item.title} className="plq-thumb" />
                            <div className="plq-info">
                                <div className={`plq-item-title ${isActive ? 'plq-title-active' : ''}`}>{item.title}</div>
                                <div className="plq-item-artist">{item.artist}</div>
                            </div>
                        </li>
                    )
                })}
                {tracks.length === 0 && (
                    <div className="plq-empty">
                        <span>🎶</span>
                        <p>Belum ada playlist aktif</p>
                    </div>
                )}
            </ul>

            <style jsx>{`
                .plq { font-family: inherit; }
                .plq-title {
                    display: flex; align-items: center; gap: 8px;
                    font-size: 13px; font-weight: 700; color: var(--text-white, #ffffff);
                    text-transform: uppercase; letter-spacing: 0.8px;
                    margin-bottom: 12px; padding-bottom: 10px;
                    border-bottom: 1px solid rgba(255,255,255,0.08);
                }
                .plq-title svg { color: var(--accent-mint, #2fd69e); }
                .plq-count {
                    background: rgba(255, 255, 255, 0.15); color: var(--text-white, #ffffff);
                    padding: 2px 8px; border-radius: 100px;
                    font-size: 11px; font-weight: 700; margin-left: auto;
                }
                .plq-list {
                    list-style: none; padding: 0; margin: 0;
                    display: flex; flex-direction: column; gap: 4px;
                }
                .plq-item {
                    display: flex; gap: 10px; align-items: center;
                    padding: 8px; border-radius: 8px;
                    transition: background 0.15s;
                }
                .plq-item:hover { background: rgba(255, 255, 255, 0.05); }
                .plq-clickable { cursor: pointer; }
                .plq-clickable:hover { background: rgba(255, 255, 255, 0.08); }
                .plq-active {
                    background: rgba(47, 214, 158, 0.08) !important;
                    border-left: 3px solid var(--accent-mint, #2fd69e);
                }
                .plq-num {
                    font-size: 12px; font-weight: 700; color: rgba(255, 255, 255, 0.4);
                    min-width: 18px; text-align: center;
                }
                .plq-num-active { color: var(--accent-mint, #2fd69e); }
                .plq-thumb {
                    width: 36px; height: 36px; border-radius: 6px;
                    object-fit: cover; flex-shrink: 0;
                    border: 1px solid rgba(255, 255, 255, 0.1);
                }
                .plq-info { flex: 1; min-width: 0; }
                .plq-item-title {
                    font-size: 13px; font-weight: 600; color: var(--text-white, #ffffff);
                    white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
                }
                .plq-title-active { color: var(--accent-mint, #2fd69e) !important; }
                .plq-item-artist { font-size: 11px; color: var(--text-muted-mint, #92c1bf); margin-top: 1px; }
                .plq-empty {
                    display: flex; flex-direction: column; align-items: center;
                    justify-content: center; padding: 32px 16px;
                    border: 2px dashed rgba(255, 255, 255, 0.15); border-radius: 12px;
                    color: var(--text-muted-mint, #92c1bf); text-align: center; gap: 8px;
                    margin-top: 8px;
                }
                .plq-empty span { font-size: 24px; opacity: 0.7; }
            `}</style>
        </div>
    )
}