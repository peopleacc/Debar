'use client'
import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useRoomStore } from '@/store/roomStore'

type NextTrack = {
    id: string
    youtube_video_id: string
    title: string
    artist: string
    cover_url: string
    position: number
}

export default function NextPlaylist({ roomId, isHost }: { roomId: string; isHost: boolean }) {
    const [tracks, setTracks] = useState<NextTrack[]>([])
    const [starting, setStarting] = useState(false)
    const { playlistStarted, setPlaylistStarted, setPlaylistVideoIds, setPlaylistIndex,
            setCurrentTrack, setIsPlaying, setCurrentTimestamp } = useRoomStore()

    const fetchTracks = () => {
        fetch(`/api/next-playlist?roomId=${roomId}&_t=${Date.now()}`, { cache: 'no-store' })
            .then(res => res.json())
            .then(data => {
                if (Array.isArray(data)) setTracks(data)
            })
    }

    useEffect(() => {
        fetchTracks()

        // Subscribe perubahan next_playlist via postgres_changes
        const dbChannel = supabase
            .channel(`next-playlist-db:${roomId}`)
            .on('postgres_changes', {
                event: '*',
                schema: 'public',
                table: 'next_playlist',
                filter: `room_id=eq.${roomId}`
            }, () => {
                fetchTracks()
            })
            .subscribe()

        // Subscribe broadcast untuk notifikasi manual
        const notifyChannel = supabase
            .channel(`next-playlist-notify:${roomId}`)
            .on('broadcast', { event: 'next_playlist_updated' }, () => {
                fetchTracks()
            })
            .subscribe()

        return () => {
            supabase.removeChannel(dbChannel)
            supabase.removeChannel(notifyChannel)
        }
    }, [roomId])

    async function handleStart() {
        if (tracks.length === 0) return
        setStarting(true)

        try {
            const res = await fetch('/api/playlist/start', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ roomId }),
            })

            const data = await res.json()

            if (data.started) {
                setTracks([]) // Langsung kosongkan UI tanpa menunggu sinkronisasi Realtime DB
                setPlaylistVideoIds(data.videoIds)
                setPlaylistIndex(0)
                setPlaylistStarted(true)
                setIsPlaying(true)
                setCurrentTimestamp(0)
                if (data.firstTrack) {
                    setCurrentTrack(data.firstTrack)
                }

                // Broadcast update ke semua user
                const ch = supabase.channel(`queue-notify:${roomId}`)
                ch.subscribe((status) => {
                    if (status === 'SUBSCRIBED') {
                        ch.send({ type: 'broadcast', event: 'queue_updated', payload: {} })
                        setTimeout(() => supabase.removeChannel(ch), 1000)
                    }
                })
            }
        } catch (err) {
            console.error('Failed to start playlist:', err)
        } finally {
            setStarting(false)
        }
    }

    async function handleDelete(id: string) {
        if (!isHost) return
        setTracks(prev => prev.filter(t => t.id !== id))

        await fetch('/api/next-playlist', {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id }),
        })

        // Broadcast update
        const ch = supabase.channel(`next-playlist-notify:${roomId}`)
        ch.subscribe((status) => {
            if (status === 'SUBSCRIBED') {
                ch.send({ type: 'broadcast', event: 'next_playlist_updated', payload: {} })
                setTimeout(() => supabase.removeChannel(ch), 1000)
            }
        })
    }

    return (
        <div className="npl">
            <h3 className="npl-title">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="8" y1="6" x2="21" y2="6" /><line x1="8" y1="12" x2="21" y2="12" /><line x1="8" y1="18" x2="21" y2="18" /><line x1="3" y1="6" x2="3.01" y2="6" /><line x1="3" y1="12" x2="3.01" y2="12" /><line x1="3" y1="18" x2="3.01" y2="18" />
                </svg>
                Next Playlist <span className="npl-count">{tracks.length}</span>
            </h3>

            {/* Tombol Start — hanya muncul jika belum ada playlist yang jalan */}
            {isHost && tracks.length > 0 && (
                <button
                    className="npl-start-btn"
                    onClick={handleStart}
                    disabled={starting}
                >
                    {starting ? (
                        <span className="npl-spinner" />
                    ) : (
                        <>
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>
                            {playlistStarted ? 'Ganti Playlist' : 'Start Playlist'}
                        </>
                    )}
                </button>
            )}

            <ul className="npl-list">
                {tracks.map((t, i) => (
                    <li key={t.id} className="npl-item">
                        <span className="npl-num">{i + 1}</span>
                        <img src={t.cover_url || undefined} alt={t.title} className="npl-thumb" />
                        <div className="npl-info">
                            <div className="npl-item-title">{t.title}</div>
                            <div className="npl-item-artist">{t.artist}</div>
                        </div>
                        {isHost && (
                            <button
                                className="npl-delete-btn"
                                onClick={(e) => { e.stopPropagation(); handleDelete(t.id) }}
                                title="Hapus"
                            >
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
                                </svg>
                            </button>
                        )}
                    </li>
                ))}
                {tracks.length === 0 && (
                    <div className="npl-empty">
                        <span>📋</span>
                        <p>Tambahkan lagu via Search atau Spotify</p>
                    </div>
                )}
            </ul>

            <style jsx>{`
                .npl { font-family: inherit; }
                .npl-title {
                    display: flex; align-items: center; gap: 8px;
                    font-size: 13px; font-weight: 700; color: #888;
                    text-transform: uppercase; letter-spacing: 0.8px;
                    margin-bottom: 12px; padding-bottom: 10px;
                    border-bottom: 1px solid rgba(255,255,255,0.04);
                }
                .npl-title svg { color: #e0a030; }
                .npl-count {
                    background: rgba(224, 160, 48, 0.12); color: #e0a030;
                    padding: 2px 8px; border-radius: 100px;
                    font-size: 11px; font-weight: 700; margin-left: auto;
                }
                .npl-start-btn {
                    display: flex; align-items: center; justify-content: center;
                    gap: 8px; width: 100%; padding: 12px;
                    background: linear-gradient(135deg, #e0a030, #c88a20);
                    border: none; border-radius: 12px;
                    color: #fff; font-size: 14px; font-weight: 700;
                    font-family: inherit; cursor: pointer;
                    transition: all 0.3s; margin-bottom: 12px;
                    box-shadow: 0 4px 16px rgba(224, 160, 48, 0.25);
                }
                .npl-start-btn:hover:not(:disabled) {
                    transform: translateY(-1px);
                    box-shadow: 0 6px 24px rgba(224, 160, 48, 0.35);
                }
                .npl-start-btn:disabled { opacity: 0.5; cursor: not-allowed; }
                .npl-spinner {
                    display: inline-block; width: 16px; height: 16px;
                    border: 2px solid rgba(255,255,255,0.3);
                    border-top-color: #fff; border-radius: 50%;
                    animation: npl-spin 0.7s linear infinite;
                }
                @keyframes npl-spin { to { transform: rotate(360deg); } }
                .npl-list {
                    list-style: none; padding: 0; margin: 0;
                    display: flex; flex-direction: column; gap: 4px;
                }
                .npl-item {
                    display: flex; gap: 10px; align-items: center;
                    padding: 8px; border-radius: 8px;
                    transition: background 0.15s;
                }
                .npl-item:hover { background: rgba(224, 160, 48, 0.04); }
                .npl-item:hover .npl-delete-btn { opacity: 1; }
                .npl-num {
                    font-size: 12px; font-weight: 700; color: #444;
                    min-width: 18px; text-align: center;
                }
                .npl-thumb {
                    width: 36px; height: 36px; border-radius: 6px;
                    object-fit: cover; flex-shrink: 0;
                }
                .npl-info { flex: 1; min-width: 0; }
                .npl-item-title {
                    font-size: 13px; font-weight: 600; color: #ddd;
                    white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
                }
                .npl-item-artist { font-size: 11px; color: #666; margin-top: 1px; }
                .npl-delete-btn {
                    width: 24px; height: 24px; display: flex;
                    align-items: center; justify-content: center;
                    background: none; border: none; color: #888;
                    cursor: pointer; opacity: 0;
                    transition: opacity 0.15s, color 0.15s; padding: 0;
                }
                .npl-delete-btn:hover { color: #ef4444; }
                .npl-empty {
                    display: flex; flex-direction: column; align-items: center;
                    padding: 24px 16px; color: #444;
                    font-size: 13px; text-align: center; gap: 4px;
                }
            `}</style>
        </div>
    )
}
