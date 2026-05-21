'use client'
import { useEffect } from 'react'
import { supabase } from '@/lib/supabase'

type QueueItem = {
    id: string
    youtube_video_id: string
    title: string
    artist: string
    cover_url: string
    status: string
}

import { useRoomStore } from '@/store/roomStore'

export default function QueueList({ roomId, isHost }: { roomId: string; isHost: boolean }) {
    const { queue, setQueue, currentTrack, playNow } = useRoomStore()

    useEffect(() => {
        const fetchQueue = () => {
            fetch(`/api/queue?roomId=${roomId}&_t=${Date.now()}`, { cache: 'no-store' })
                .then(res => res.json())
                .then(data => {
                    if (Array.isArray(data)) {
                        const tracks = data.map(t => ({
                            id: t.id,
                            ytVideoId: t.youtube_video_id,
                            title: t.title,
                            artist: t.artist,
                            coverUrl: t.cover_url
                        }))
                        setQueue(tracks)
                    }
                })
        }

        // Ambil data awal via API (bypass RLS)
        fetchQueue()

        // Subscribe perubahan queue via postgres_changes
        const dbChannel = supabase
            .channel(`queue-db:${roomId}`)
            .on('postgres_changes', {
                event: '*',
                schema: 'public',
                table: 'room_queue',
                filter: `room_id=eq.${roomId}`
            }, () => {
                fetchQueue()
            })
            .subscribe()

        // Subscribe broadcast channel untuk notifikasi manual dari SearchBar/SpotifyImport/HiddenPlayer
        const notifyChannel = supabase
            .channel(`queue-notify:${roomId}`)
            .on('broadcast', { event: 'queue_updated' }, () => {
                fetchQueue()
            })
            .subscribe()

        return () => {
            supabase.removeChannel(dbChannel)
            supabase.removeChannel(notifyChannel)
        }
    }, [roomId])

    async function handlePlayNow(index: number) {
        if (!isHost) return
        const track = queue[index]
        if (!track) return

        // Mark lagu sekarang sebagai FINISHED di DB
        if (currentTrack) {
            await supabase
                .from('room_queue')
                .update({ status: 'FINISHED' })
                .eq('room_id', roomId)
                .eq('youtube_video_id', currentTrack.ytVideoId)
                .eq('status', 'PLAYING')
        }

        // Mark lagu yang dipilih sebagai PLAYING
        await supabase
            .from('room_queue')
            .update({ status: 'PLAYING' })
            .eq('room_id', roomId)
            .eq('youtube_video_id', track.ytVideoId)
            .eq('status', 'PENDING')

        // Update state lokal (pindahkan lagu ke atas)
        playNow(index)

        // Broadcast Now Playing ke semua listener
        await fetch('/api/rooms/update', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ roomId, track, isPlaying: true, currentTimestamp: 0 }),
        })

        // Broadcast queue updated
        const ch = supabase.channel(`queue-notify:${roomId}`)
        ch.subscribe((status) => {
            if (status === 'SUBSCRIBED') {
                ch.send({ type: 'broadcast', event: 'queue_updated', payload: {} })
                setTimeout(() => supabase.removeChannel(ch), 1000)
            }
        })
    }

    async function handleDelete(index: number) {
        if (!isHost) return
        const track = queue[index]
        if (!track || !track.id) return

        // Update state lokal instan
        const newQueue = [...queue]
        newQueue.splice(index, 1)
        setQueue(newQueue)

        // Panggil API delete
        await fetch('/api/rooms/delete-track', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ roomId, trackId: track.id }),
        })

        // Broadcast queue updated
        const ch = supabase.channel(`queue-notify:${roomId}`)
        ch.subscribe((status) => {
            if (status === 'SUBSCRIBED') {
                ch.send({ type: 'broadcast', event: 'queue_updated', payload: {} })
                setTimeout(() => supabase.removeChannel(ch), 1000)
            }
        })
    }


    return (
        <div className="queue">
            <h3 className="queue-title">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="8" y1="6" x2="21" y2="6" /><line x1="8" y1="12" x2="21" y2="12" /><line x1="8" y1="18" x2="21" y2="18" /><line x1="3" y1="6" x2="3.01" y2="6" /><line x1="3" y1="12" x2="3.01" y2="12" /><line x1="3" y1="18" x2="3.01" y2="18" />
                </svg>
                Antrean <span className="queue-count">{queue.length}</span>
            </h3>
            <ul className="queue-list">
                {queue.map((item, i) => (
                    <li
                        key={item.ytVideoId + i}
                        className={`queue-item ${isHost ? 'queue-item-clickable' : ''}`}
                        onClick={() => isHost && handlePlayNow(i)}
                        title={isHost ? `Putar "${item.title}" sekarang` : ''}
                    >
                        <span className="queue-num">{i + 1}</span>
                        <img src={item.coverUrl || undefined} alt={item.title} className="queue-thumb" />
                        <div className="queue-info">
                            <div className="queue-item-title">{item.title}</div>
                            <div className="queue-item-artist">{item.artist}</div>
                        </div>
                        {isHost && (
                            <>
                                <button
                                    className="queue-play-btn"
                                    onClick={(e) => { e.stopPropagation(); handlePlayNow(i) }}
                                    title="Putar sekarang"
                                >
                                    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                                        <path d="M8 5v14l11-7z" />
                                    </svg>
                                </button>
                                <button
                                    className="queue-delete-btn"
                                    onClick={(e) => { e.stopPropagation(); handleDelete(i) }}
                                    title="Hapus dari antrean"
                                >
                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                        <polyline points="3 6 5 6 21 6"></polyline>
                                        <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                                    </svg>
                                </button>
                            </>
                        )}
                    </li>
                ))}
                {queue.length === 0 && (
                    <div className="queue-empty">
                        <span>📋</span>
                        <p>Antrean kosong</p>
                    </div>
                )}
            </ul>

            <style jsx>{`
                .queue {
                    font-family: inherit;
                }
                .queue-title {
                    display: flex;
                    align-items: center;
                    gap: 8px;
                    font-size: 13px;
                    font-weight: 700;
                    color: #888;
                    text-transform: uppercase;
                    letter-spacing: 0.8px;
                    margin-bottom: 12px;
                    padding-bottom: 10px;
                    border-bottom: 1px solid rgba(255, 255, 255, 0.04);
                }
                .queue-title svg {
                    color: #5682B1;
                }
                .queue-count {
                    background: rgba(86, 130, 177, 0.12);
                    color: #5682B1;
                    padding: 2px 8px;
                    border-radius: 100px;
                    font-size: 11px;
                    font-weight: 700;
                    margin-left: auto;
                }
                .queue-list {
                    list-style: none;
                    padding: 0;
                    margin: 0;
                    display: flex;
                    flex-direction: column;
                    gap: 4px;
                }
                .queue-item {
                    display: flex;
                    gap: 10px;
                    align-items: center;
                    padding: 8px;
                    border-radius: 8px;
                    transition: background 0.15s;
                    position: relative;
                }
                .queue-item:hover {
                    background: rgba(86, 130, 177, 0.04);
                }
                .queue-item-clickable {
                    cursor: pointer;
                }
                .queue-item-clickable:hover {
                    background: rgba(86, 130, 177, 0.08);
                }
                .queue-item-clickable:hover .queue-num {
                    opacity: 0;
                }
                .queue-item-clickable:hover .queue-play-btn {
                    opacity: 1;
                }
                .queue-num {
                    font-size: 12px;
                    font-weight: 700;
                    color: #444;
                    min-width: 18px;
                    text-align: center;
                    transition: opacity 0.15s;
                }
                .queue-thumb {
                    width: 36px;
                    height: 36px;
                    border-radius: 6px;
                    object-fit: cover;
                    flex-shrink: 0;
                }
                .queue-info {
                    flex: 1;
                    min-width: 0;
                }
                .queue-item-title {
                    font-size: 13px;
                    font-weight: 600;
                    color: #ddd;
                    white-space: nowrap;
                    overflow: hidden;
                    text-overflow: ellipsis;
                }
                .queue-item-artist {
                    font-size: 11px;
                    color: #666;
                    margin-top: 1px;
                }
                .queue-play-btn {
                    position: absolute;
                    left: 8px;
                    width: 18px;
                    height: 18px;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    background: none;
                    border: none;
                    color: #5682B1;
                    cursor: pointer;
                    opacity: 0;
                    transition: opacity 0.15s, transform 0.15s;
                    padding: 0;
                }
                .queue-play-btn:hover {
                    transform: scale(1.2);
                    color: #7BA2D1;
                }
                .queue-delete-btn {
                    width: 24px;
                    height: 24px;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    background: none;
                    border: none;
                    color: #888;
                    cursor: pointer;
                    opacity: 0;
                    transition: opacity 0.15s, color 0.15s;
                    padding: 0;
                    margin-left: auto;
                }
                .queue-delete-btn:hover {
                    color: #ef4444;
                }
                .queue-item-clickable:hover .queue-delete-btn {
                    opacity: 1;
                }
                .queue-empty {
                    display: flex;
                    flex-direction: column;
                    align-items: center;
                    padding: 24px 16px;
                    color: #444;
                    font-size: 13px;
                    text-align: center;
                    gap: 4px;
                }
            `}</style>
        </div>
    )
}