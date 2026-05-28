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
        // Fetch playlist aktif (room_queue status PLAYING)
        const fetchActive = () => {
            supabase
                .from('room_queue')
                .select('*')
                .eq('room_id', roomId)
                .eq('status', 'PLAYING')
                .order('created_at')
                .then(({ data }) => {
                    if (data) setTracks(data)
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
                    font-size: 13px; font-weight: 700; color: #888;
                    text-transform: uppercase; letter-spacing: 0.8px;
                    margin-bottom: 12px; padding-bottom: 10px;
                    border-bottom: 1px solid rgba(255,255,255,0.04);
                }
                .plq-title svg { color: #5682B1; }
                .plq-count {
                    background: rgba(86, 130, 177, 0.12); color: #5682B1;
                    padding: 2px 8px; border-radius: 100px;
                    font-size: 11px; font-weight: 700; margin-left: auto;
                }
                .plq-list {
                    list-style: none; padding: 0; margin: 0;
                    display: flex; flex-direction: column; gap: 2px;
                }
                .plq-item {
                    display: flex; gap: 10px; align-items: center;
                    padding: 8px; border-radius: 8px;
                    transition: background 0.15s;
                }
                .plq-item:hover { background: rgba(86, 130, 177, 0.04); }
                .plq-clickable { cursor: pointer; }
                .plq-clickable:hover { background: rgba(86, 130, 177, 0.08); }
                .plq-active {
                    background: rgba(86, 130, 177, 0.08) !important;
                    border-left: 3px solid #5682B1;
                }
                .plq-num {
                    font-size: 12px; font-weight: 700; color: #444;
                    min-width: 18px; text-align: center;
                }
                .plq-num-active { color: #5682B1; }
                .plq-thumb {
                    width: 36px; height: 36px; border-radius: 6px;
                    object-fit: cover; flex-shrink: 0;
                }
                .plq-info { flex: 1; min-width: 0; }
                .plq-item-title {
                    font-size: 13px; font-weight: 600; color: #ddd;
                    white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
                }
                .plq-title-active { color: #5682B1 !important; }
                .plq-item-artist { font-size: 11px; color: #666; margin-top: 1px; }
                .plq-empty {
                    display: flex; flex-direction: column; align-items: center;
                    padding: 24px 16px; color: #444;
                    font-size: 13px; text-align: center; gap: 4px;
                }
            `}</style>
        </div>
    )
}