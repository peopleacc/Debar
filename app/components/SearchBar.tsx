'use client'
import { useState } from 'react'
import { supabase } from '@/lib/supabase'

type Track = {
    videoId: string
    title: string
    author: string
    thumbnail: string
    duration: string
}

export default function SearchBar({ roomId, userId }: { roomId: string; userId: string }) {
    const [query, setQuery] = useState('')
    const [results, setResults] = useState<Track[]>([])
    const [loading, setLoading] = useState(false)

    async function handleSearch() {
        if (!query.trim()) return
        setLoading(true)
        const res = await fetch(`/api/youtube/search?q=${encodeURIComponent(query)}`)
        const data = await res.json()
        setResults(data)
        setLoading(false)
    }

    async function addToQueue(track: Track) {
        try {
            const res = await fetch('/api/next-playlist', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    roomId,
                    addedBy: userId,
                    tracks: [{
                        youtube_video_id: track.videoId,
                        title: track.title,
                        artist: track.author,
                        cover_url: track.thumbnail,
                    }],
                }),
            })
            
            if (!res.ok) {
                const errorData = await res.json()
                console.error("Gagal menambahkan lagu:", errorData)
                alert("Gagal menambahkan ke antrean. Periksa Database/Console!")
                return
            }

            const channel = supabase.channel(`next-playlist-notify:${roomId}`)
            channel.subscribe((status) => {
                if (status === 'SUBSCRIBED') {
                    channel.send({
                        type: 'broadcast',
                        event: 'next_playlist_updated',
                        payload: {}
                    })
                    setTimeout(() => supabase.removeChannel(channel), 1000)
                }
            })

            alert(`"${track.title}" ditambahkan ke Next Playlist!`)
        } catch (err) {
            console.error(err)
            alert("Terjadi kesalahan jaringan.")
        }
    }

    return (
        <div className="search-bar">
            <div className="search-input-row">
                <input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                    placeholder="Cari lagu di YouTube..."
                    className="search-input"
                />
                <button onClick={handleSearch} disabled={loading} className="search-btn">
                    {loading ? (
                        <span className="search-spinner" />
                    ) : (
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                            <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
                        </svg>
                    )}
                </button>
            </div>

            <ul className="search-results">
                {results.map((track) => (
                    <li key={track.videoId} className="search-result-item">
                        <img src={track.thumbnail || undefined} alt={track.title} className="search-thumb" />
                        <div className="search-track-info">
                            <div className="search-track-title">{track.title}</div>
                            <div className="search-track-meta">{track.author} • {track.duration}</div>
                        </div>
                        <button onClick={() => addToQueue(track)} className="search-add-btn">+</button>
                    </li>
                ))}
            </ul>

            <style jsx>{`
                .search-bar {
                    font-family: inherit;
                }
                .search-input-row {
                    display: flex;
                    position: relative;
                    align-items: center;
                }
                .search-input {
                    width: 100%;
                    box-sizing: border-box;
                    padding: 10px 40px 10px 14px;
                    background: var(--bg-input-dark, #275553);
                    border: 1.5px solid rgba(255, 255, 255, 0.15);
                    border-radius: 10px;
                    color: #fff;
                    font-size: 13px;
                    font-family: inherit;
                    outline: none;
                    transition: border-color 0.3s;
                }
                .search-input:focus {
                    border-color: var(--accent-mint, #2fd69e);
                }
                .search-input::placeholder {
                    color: var(--text-muted-mint, #92c1bf);
                }
                .search-btn {
                    position: absolute;
                    right: 8px;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    width: 28px;
                    height: 28px;
                    background: transparent;
                    border: none;
                    color: var(--text-muted-mint, #92c1bf);
                    cursor: pointer;
                    transition: all 0.2s;
                }
                .search-btn:hover:not(:disabled) {
                    color: #ffffff;
                }
                .search-btn:disabled {
                    opacity: 0.4;
                }
                .search-spinner {
                    display: inline-block;
                    width: 14px;
                    height: 14px;
                    border: 2px solid rgba(255, 255, 255, 0.2);
                    border-top-color: var(--accent-mint, #2fd69e);
                    border-radius: 50%;
                    animation: spin 0.7s linear infinite;
                }
                @keyframes spin { to { transform: rotate(360deg); } }
                .search-results {
                    list-style: none;
                    padding: 0;
                    margin: 10px 0 0;
                    display: flex;
                    flex-direction: column;
                    gap: 4px;
                }
                .search-result-item {
                    display: flex;
                    gap: 10px;
                    align-items: center;
                    padding: 8px;
                    border-radius: 8px;
                    transition: background 0.15s;
                    cursor: default;
                }
                .search-result-item:hover {
                    background: rgba(255, 255, 255, 0.05);
                }
                .search-thumb {
                    width: 48px;
                    height: 36px;
                    border-radius: 6px;
                    object-fit: cover;
                    flex-shrink: 0;
                }
                .search-track-info {
                    flex: 1;
                    min-width: 0;
                }
                .search-track-title {
                    font-size: 13px;
                    font-weight: 600;
                    color: var(--text-white, #ffffff);
                    white-space: nowrap;
                    overflow: hidden;
                    text-overflow: ellipsis;
                }
                .search-track-meta {
                    font-size: 11px;
                    color: var(--text-muted-mint, #92c1bf);
                    margin-top: 2px;
                }
                .search-add-btn {
                    width: 28px;
                    height: 28px;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    background: rgba(255, 255, 255, 0.1);
                    border: 1px solid rgba(255, 255, 255, 0.15);
                    border-radius: 8px;
                    color: var(--text-white, #ffffff);
                    font-size: 16px;
                    font-weight: 700;
                    cursor: pointer;
                    transition: all 0.2s;
                    flex-shrink: 0;
                }
                .search-add-btn:hover {
                    background: rgba(255, 255, 255, 0.2);
                    transform: scale(1.05);
                }
            `}</style>
        </div>
    )
}