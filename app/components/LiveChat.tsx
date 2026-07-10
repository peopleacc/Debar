'use client'
import { useState, useEffect, useRef } from 'react'
import { supabase } from '@/lib/supabase'

type Props = {
    roomId: string
    userId: string
    userName: string
    isHost?: boolean
    gameModeActive?: boolean
    correctGuessers?: string[]
    correctAnswer?: string | null
}

type PlaylistRequest = {
    requestId: string
    coHostId: string
    coHostName: string
    folderName: string
    folderId: string
    tracks: { youtube_video_id: string; title: string; artist: string; cover_url: string }[]
    status?: 'pending' | 'accepted' | 'rejected'
}

type ChatMessage = {
    id: string
    user_id: string
    user_name: string
    message: string
    created_at: string
}



export default function LiveChat({
    roomId,
    userId,
    userName,
    isHost = false,
    gameModeActive = false,
    correctGuessers = [],
    correctAnswer = null
}: Props) {
    const [messages, setMessages] = useState<ChatMessage[]>([])
    const [playlistRequests, setPlaylistRequests] = useState<PlaylistRequest[]>([])
    const [input, setInput] = useState('')
    const [sending, setSending] = useState(false)
    const messagesEndRef = useRef<HTMLDivElement>(null)

    useEffect(() => {
        // Load pesan awal
        supabase
            .from('room_chats')
            .select('*')
            .eq('room_id', roomId)
            .order('created_at', { ascending: true })
            .limit(50)
            .then(({ data }) => {
                if (data) {
                    setMessages(data.map((m: any) => ({
                        id: m.id,
                        user_id: m.user_id,
                        user_name: m.user_name || 'Anonim',
                        message: m.message,
                        created_at: m.created_at,
                    })))
                }
            })

        // Subscribe ke pesan baru
        const channel = supabase
            .channel(`chat:${roomId}`)
            .on('postgres_changes', {
                event: 'INSERT',
                schema: 'public',
                table: 'room_chats',
                filter: `room_id=eq.${roomId}`
            }, (payload) => {
                const m = payload.new
                setMessages((prev) => {
                    if (prev.some(x => x.id === m.id)) return prev
                    return [...prev, {
                        id: m.id,
                        user_id: m.user_id,
                        user_name: m.user_name || 'Anonim',
                        message: m.message,
                        created_at: m.created_at,
                    }]
                })
            })
            .subscribe()

        // Subscribe ke playlist request (dari co-host)
        const notifyChannel = supabase
            .channel(`next-playlist-notify:${roomId}`) // Harus sama persis dengan channel di NextPlaylist
            .on('broadcast', { event: 'playlist_request' }, (payload) => {
                const req = payload.payload as PlaylistRequest
                setPlaylistRequests(prev => {
                    if (prev.some(p => p.requestId === req.requestId)) return prev
                    return [...prev, { ...req, status: 'pending' }]
                })
            })
            .subscribe()

        return () => {
            supabase.removeChannel(channel)
            supabase.removeChannel(notifyChannel)
        }
    }, [roomId])

    // Auto-scroll ke pesan terbaru
    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
    }, [messages, playlistRequests])

    async function handleSend() {
        if (!input.trim() || sending) return
        


        setSending(true)
        const typedMessage = input.trim()
        setInput('') // reset input box segera untuk instant feedback

        try {
            const res = await fetch('/api/chat', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    roomId,
                    userId,
                    userName,
                    message: typedMessage,
                }),
            })

            if (res.ok) {
                const newMsg = await res.json()
                setMessages((prev) => {
                    if (prev.some(x => x.id === newMsg.id)) return prev
                    return [...prev, {
                        id: newMsg.id,
                        user_id: newMsg.user_id,
                        user_name: newMsg.user_name || 'Anonim',
                        message: newMsg.message,
                        created_at: newMsg.created_at,
                    }]
                })
            } else {
                const text = await res.text()
                console.error('Gagal kirim chat, status:', res.status, 'response:', text)
            }
        } catch (err) {
            console.error('Gagal kirim chat (network):', err)
        } finally {
            setSending(false)
        }
    }

    function formatTime(dateStr: string) {
        const d = new Date(dateStr)
        return d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
    }

    async function handleAcceptRequest(req: PlaylistRequest) {
        if (!isHost) return
        setPlaylistRequests(prev => prev.map(p => p.requestId === req.requestId ? { ...p, status: 'accepted' } : p))
        try {
            await fetch('/api/next-playlist', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    roomId,
                    tracks: req.tracks,
                    addedBy: userId || 'host', // pakai userId host
                }),
            })
            // Broadcast ke semua user bahwa ada lagu baru
            supabase.channel(`next-playlist-notify:${roomId}`).send({
                type: 'broadcast',
                event: 'next_playlist_updated',
                payload: {}
            })
        } catch (err) {
            console.error('Failed to accept request', err)
            setPlaylistRequests(prev => prev.map(p => p.requestId === req.requestId ? { ...p, status: 'pending' } : p))
        }
    }

    function handleRejectRequest(requestId: string) {
        if (!isHost) return
        setPlaylistRequests(prev => prev.map(p => p.requestId === requestId ? { ...p, status: 'rejected' } : p))
    }

    return (
        <div className="live-chat">
            <h3 className="live-chat-title">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                </svg>
                Live Chat
            </h3>

            <div className="live-chat-messages">
                {messages.length === 0 && playlistRequests.length === 0 && (
                    <div className="live-chat-empty">
                        <p>Belum ada pesan. Mulai ngobrol!</p>
                    </div>
                )}

                {/* Gabungkan dan urutkan kalau mau, tapi karena ini list sederhana kita render berurutan saja: pesan lalu requests di bawahnya (atau requests di sela-sela)
                    Cara termudah: Tampilkan messages, lalu playlistRequests di bagian bawah sebelum input
                */}

                {messages.map((m) => {
                    const isSystem = m.user_id === 'SYSTEM'
                    
                    return (
                        <div
                            key={m.id}
                            className={`live-chat-msg ${m.user_id === userId ? 'own' : ''} ${isSystem ? 'system-msg' : ''}`}
                        >
                            <div className="live-chat-msg-header">
                                <span className="live-chat-msg-name">
                                    {m.user_name}
                                </span>
                                <span className="live-chat-msg-time">{formatTime(m.created_at)}</span>
                            </div>
                            <p className="live-chat-msg-text">{m.message}</p>
                        </div>
                    )
                })}

                {/* Render Playlist Requests */}
                {playlistRequests.map((req) => (
                    <div key={req.requestId} className="live-chat-request">
                        <div className="live-chat-msg-header">
                            <span className="live-chat-msg-name" style={{ color: '#e0a030' }}>
                                ⭐ {req.coHostName} (Co-Host)
                            </span>
                            <span className="live-chat-msg-time">Request Playlist</span>
                        </div>
                        <p className="live-chat-msg-text">
                            Ingin menambahkan <strong>{req.tracks.length > 1 ? `Playlist "${req.folderName}" (${req.tracks.length} lagu)` : `lagu "${req.tracks[0].title}"`}</strong> ke Next Playlist.
                        </p>
                        {req.status === 'pending' ? (
                            isHost ? (
                                <div className="live-chat-request-actions">
                                    <button className="req-btn accept" onClick={() => handleAcceptRequest(req)}>✓ Accept</button>
                                    <button className="req-btn reject" onClick={() => handleRejectRequest(req.requestId)}>✗ Tolak</button>
                                </div>
                            ) : (
                                <div className="live-chat-request-status pending">Menunggu persetujuan Host...</div>
                            )
                        ) : req.status === 'accepted' ? (
                            <div className="live-chat-request-status accepted">✓ Diterima</div>
                        ) : (
                            <div className="live-chat-request-status rejected">✗ Ditolak</div>
                        )}
                    </div>
                ))}

                <div ref={messagesEndRef} />
            </div>

            {userId.startsWith('guest_') ? (
                <div className="live-chat-guest-warning">
                    ⚠️ Tamu tidak dapat mengirim pesan. Silakan login untuk ikut mengobrol.
                </div>
            ) : (
                <div className="live-chat-input-wrap">
                    <input
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && handleSend()}
                        placeholder="Ketik pesan..."
                        className="live-chat-input"
                        maxLength={500}
                        disabled={sending}
                    />
                    <button
                        onClick={handleSend}
                        disabled={sending || !input.trim()}
                        className="live-chat-send"
                    >
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                            <line x1="22" y1="2" x2="11" y2="13" /><polygon points="22 2 15 22 11 13 2 9 22 2" />
                        </svg>
                    </button>
                </div>
            )}

            <style jsx>{`
                .live-chat {
                    display: flex;
                    flex-direction: column;
                    height: 100%;
                    min-height: 0;
                }
                .live-chat-title {
                    display: flex;
                    align-items: center;
                    gap: 8px;
                    font-size: 13px;
                    font-weight: 700;
                    color: var(--text-white, #ffffff);
                    text-transform: uppercase;
                    letter-spacing: 0.8px;
                    margin-bottom: 12px;
                    padding-bottom: 10px;
                    border-bottom: 1px solid rgba(255, 255, 255, 0.08);
                    flex-shrink: 0;
                }
                .live-chat-title svg {
                    color: var(--accent-mint, #2fd69e);
                }
                .live-chat-messages {
                    flex: 1;
                    overflow-y: auto;
                    display: flex;
                    flex-direction: column;
                    gap: 6px;
                    margin-bottom: 12px;
                    padding-right: 4px;
                }
                .live-chat-messages::-webkit-scrollbar {
                    width: 3px;
                }
                .live-chat-messages::-webkit-scrollbar-thumb {
                    background: rgba(255, 255, 255, 0.15);
                    border-radius: 3px;
                }
                .live-chat-empty {
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    height: 100%;
                    color: var(--text-muted-mint, #92c1bf);
                    font-size: 13px;
                }
                .live-chat-msg {
                    padding: 8px 12px;
                    background: rgba(255, 255, 255, 0.06);
                    border-radius: 10px;
                    border: 1px solid rgba(255, 255, 255, 0.04);
                    transition: background 0.15s;
                }
                .live-chat-msg:hover {
                    background: rgba(255, 255, 255, 0.1);
                }
                .live-chat-msg.own {
                    background: rgba(47, 214, 158, 0.08);
                    border-color: rgba(47, 214, 158, 0.15);
                }
                .live-chat-msg-header {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    margin-bottom: 4px;
                }
                .live-chat-msg-name {
                    font-size: 12px;
                    font-weight: 700;
                    color: var(--accent-mint, #2fd69e);
                }
                .live-chat-msg.own .live-chat-msg-name {
                    color: var(--text-white, #ffffff);
                }
                .live-chat-msg-time {
                    font-size: 10px;
                    color: rgba(255, 255, 255, 0.4);
                }
                .live-chat-msg-text {
                    font-size: 13px;
                    color: var(--text-white, #ffffff);
                    line-height: 1.5;
                    word-break: break-word;
                }
                .live-chat-input-wrap {
                    display: flex;
                    gap: 8px;
                    flex-shrink: 0;
                }
                .live-chat-input {
                    flex: 1;
                    padding: 10px 14px;
                    background: var(--bg-input-dark, #275553);
                    border: 1.5px solid transparent;
                    border-radius: 10px;
                    color: var(--text-white, #ffffff);
                    font-size: 13px;
                    font-family: inherit;
                    outline: none;
                    transition: border-color 0.3s;
                }
                .live-chat-input:focus {
                    border-color: rgba(255, 255, 255, 0.15);
                }
                .live-chat-input::placeholder {
                    color: var(--text-muted-mint, #92c1bf);
                }
                .live-chat-send {
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    width: 38px;
                    height: 38px;
                    background: var(--accent-mint, #2fd69e);
                    border: none;
                    border-radius: 10px;
                    color: #1a423f;
                    cursor: pointer;
                    transition: all 0.2s;
                    flex-shrink: 0;
                }
                .live-chat-send:hover:not(:disabled) {
                    background: var(--accent-mint-hover, #34e2a8);
                    transform: scale(1.05);
                }
                .live-chat-send:disabled {
                    opacity: 0.35;
                    cursor: not-allowed;
                }
                .live-chat-guest-warning {
                    background: rgba(255, 193, 7, 0.08);
                    border: 1px solid rgba(255, 193, 7, 0.2);
                    color: #FFC107;
                    padding: 12px;
                    border-radius: 10px;
                    font-size: 13px;
                    text-align: center;
                    line-height: 1.5;
                    flex-shrink: 0;
                }
                
                /* CSS untuk Request Card */
                .live-chat-request {
                    padding: 10px 12px;
                    background: var(--bg-input-dark, #275553);
                    border-radius: 10px;
                    border: 1px solid rgba(255, 255, 255, 0.1);
                    margin-bottom: 6px;
                }
                .live-chat-request-actions {
                    display: flex; gap: 8px; margin-top: 10px;
                }
                .req-btn {
                    padding: 6px 12px; border-radius: 6px; font-size: 11px; font-weight: bold; cursor: pointer; border: none; flex: 1; transition: all 0.2s;
                }
                .req-btn.accept { background: var(--accent-mint, #2fd69e); color: #1a423f; }
                .req-btn.accept:hover { background: var(--accent-mint-hover, #34e2a8); }
                .req-btn.reject { background: rgba(248, 113, 113, 0.15); color: #f87171; border: 1px solid rgba(248, 113, 113, 0.3); }
                .req-btn.reject:hover { background: rgba(248, 113, 113, 0.25); }
                .live-chat-request-status { font-size: 11px; margin-top: 8px; font-weight: bold; }
                .live-chat-request-status.pending { color: var(--accent-mint, #2fd69e); opacity: 0.8; }
                .live-chat-request-status.accepted { color: var(--accent-mint, #2fd69e); }
                .live-chat-request-status.rejected { color: #f87171; }

                /* System Messages (Game Answer Notifications) */
                .live-chat-msg.system-msg {
                    background: rgba(255, 215, 0, 0.08);
                    border: 1px solid rgba(255, 215, 0, 0.2);
                    border-left: 3px solid #ffd700;
                }
                .live-chat-msg.system-msg .live-chat-msg-name {
                    color: #ffd700;
                }
                .live-chat-msg.system-msg .live-chat-msg-text {
                    color: #fde68a;
                    font-weight: 600;
                }

            `}</style>
        </div>
    )
}
