'use client'
import { useState, useEffect, useRef } from 'react'
import { supabase } from '@/lib/supabase'

type Props = {
    roomId: string
    userId: string
    userName: string
}

type ChatMessage = {
    id: string
    user_id: string
    user_name: string
    message: string
    created_at: string
}

export default function LiveChat({ roomId, userId, userName }: Props) {
    const [messages, setMessages] = useState<ChatMessage[]>([])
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
                setMessages((prev) => [...prev, {
                    id: m.id,
                    user_id: m.user_id,
                    user_name: m.user_name || 'Anonim',
                    message: m.message,
                    created_at: m.created_at,
                }])
            })
            .subscribe()

        return () => { supabase.removeChannel(channel) }
    }, [roomId])

    // Auto-scroll ke pesan terbaru
    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
    }, [messages])

    async function handleSend() {
        if (!input.trim() || sending) return
        setSending(true)

        try {
            const res = await fetch('/api/chat', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    roomId,
                    userId,
                    userName,
                    message: input.trim(),
                }),
            })

            if (!res.ok) {
                const text = await res.text()
                console.error('Gagal kirim chat, status:', res.status, 'response:', text)
            }
        } catch (err) {
            console.error('Gagal kirim chat (network):', err)
        }

        setInput('')
        setSending(false)
    }

    function formatTime(dateStr: string) {
        const d = new Date(dateStr)
        return d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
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
                {messages.length === 0 && (
                    <div className="live-chat-empty">
                        <p>💬 Belum ada pesan. Mulai ngobrol!</p>
                    </div>
                )}
                {messages.map((m) => (
                    <div
                        key={m.id}
                        className={`live-chat-msg ${m.user_id === userId ? 'own' : ''}`}
                    >
                        <div className="live-chat-msg-header">
                            <span className="live-chat-msg-name">{m.user_name}</span>
                            <span className="live-chat-msg-time">{formatTime(m.created_at)}</span>
                        </div>
                        <p className="live-chat-msg-text">{m.message}</p>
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
                    color: #888;
                    text-transform: uppercase;
                    letter-spacing: 0.8px;
                    margin-bottom: 12px;
                    padding-bottom: 10px;
                    border-bottom: 1px solid rgba(255, 255, 255, 0.04);
                    flex-shrink: 0;
                }
                .live-chat-title svg {
                    color: #5682B1;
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
                    background: rgba(86, 130, 177, 0.15);
                    border-radius: 3px;
                }
                .live-chat-empty {
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    height: 100%;
                    color: #444;
                    font-size: 13px;
                }
                .live-chat-msg {
                    padding: 8px 12px;
                    background: rgba(255, 255, 255, 0.03);
                    border-radius: 10px;
                    border: 1px solid rgba(255, 255, 255, 0.03);
                    transition: background 0.15s;
                }
                .live-chat-msg:hover {
                    background: rgba(255, 255, 255, 0.05);
                }
                .live-chat-msg.own {
                    background: rgba(86, 130, 177, 0.08);
                    border-color: rgba(86, 130, 177, 0.1);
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
                    color: #5682B1;
                }
                .live-chat-msg.own .live-chat-msg-name {
                    color: #7DA8D4;
                }
                .live-chat-msg-time {
                    font-size: 10px;
                    color: #555;
                }
                .live-chat-msg-text {
                    font-size: 13px;
                    color: #ddd;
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
                    background: #111;
                    border: 1.5px solid rgba(86, 130, 177, 0.12);
                    border-radius: 10px;
                    color: #fff;
                    font-size: 13px;
                    font-family: inherit;
                    outline: none;
                    transition: border-color 0.3s;
                }
                .live-chat-input:focus {
                    border-color: #5682B1;
                }
                .live-chat-input::placeholder {
                    color: #555;
                }
                .live-chat-send {
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    width: 38px;
                    height: 38px;
                    background: linear-gradient(135deg, #5682B1, #4A72A0);
                    border: none;
                    border-radius: 10px;
                    color: #fff;
                    cursor: pointer;
                    transition: all 0.2s;
                    flex-shrink: 0;
                }
                .live-chat-send:hover:not(:disabled) {
                    background: linear-gradient(135deg, #6892C1, #5682B1);
                    transform: scale(1.05);
                }
                .live-chat-send:disabled {
                    opacity: 0.3;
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
            `}</style>
        </div>
    )
}
