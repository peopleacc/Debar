'use client'
import { useState } from 'react'
import { supabase } from '@/lib/supabase'

export default function SpotifyImport({ roomId, userId }: { roomId: string; userId: string }) {
    const [url, setUrl] = useState('')
    const [loading, setLoading] = useState(false)
    const [status, setStatus] = useState('')

    async function handleImport() {
        if (!url.trim()) return
        setLoading(true)
        setStatus('Mengekstrak lagu dari Spotify...')

        const extracted = await fetch('/api/spotify/extract', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ url }),
        }).then((r) => r.json())

        setStatus(`Menambahkan ${extracted.length} lagu ke antrean...`)

        await fetch('/api/next-playlist', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ roomId, addedBy: userId, tracks: extracted }),
        })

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

        setStatus(`✅ ${extracted.length} lagu berhasil ditambahkan!`)
        setUrl('')
        setLoading(false)
    }

    return (
        <div className="spotify-import">
            <div className="spotify-input-row">
                <input
                    value={url}
                    onChange={(e) => setUrl(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleImport()}
                    placeholder="Paste link Spotify..."
                    className="spotify-input"
                />
                <button onClick={handleImport} disabled={loading} className="spotify-btn">
                    {loading ? (
                        <span className="spotify-spinner" />
                    ) : (
                        'Import'
                    )}
                </button>
            </div>
            {status && <p className="spotify-status">{status}</p>}

            <style jsx>{`
                .spotify-import {
                    font-family: inherit;
                }
                .spotify-input-row {
                    display: flex;
                    gap: 8px;
                }
                .spotify-input {
                    flex: 1;
                    min-width: 0; /* Prevents flex item from overflowing */
                    box-sizing: border-box;
                    padding: 10px 14px;
                    background: #111;
                    border: 1.5px solid rgba(86, 130, 177, 0.12);
                    border-radius: 10px;
                    color: #fff;
                    font-size: 13px;
                    font-family: inherit;
                    outline: none;
                    transition: border-color 0.3s;
                }
                .spotify-input:focus {
                    border-color: #5682B1;
                }
                .spotify-input::placeholder {
                    color: #555;
                }
                .spotify-btn {
                    padding: 10px 16px;
                    background: rgba(86, 130, 177, 0.12);
                    border: 1px solid rgba(86, 130, 177, 0.2);
                    border-radius: 10px;
                    color: #5682B1;
                    font-size: 13px;
                    font-weight: 600;
                    font-family: inherit;
                    cursor: pointer;
                    transition: all 0.2s;
                    flex-shrink: 0;
                }
                .spotify-btn:hover:not(:disabled) {
                    background: rgba(86, 130, 177, 0.2);
                }
                .spotify-btn:disabled {
                    opacity: 0.4;
                    cursor: not-allowed;
                }
                .spotify-spinner {
                    display: inline-block;
                    width: 14px;
                    height: 14px;
                    border: 2px solid rgba(86, 130, 177, 0.2);
                    border-top-color: #5682B1;
                    border-radius: 50%;
                    animation: spin 0.7s linear infinite;
                }
                @keyframes spin { to { transform: rotate(360deg); } }
                .spotify-status {
                    font-size: 12px;
                    color: #888;
                    margin-top: 8px;
                    line-height: 1.5;
                }
            `}</style>
        </div>
    )
}