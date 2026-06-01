'use client'
import { useEffect, useState, useRef } from 'react'
import { supabase } from '@/lib/supabase'
import { useRoomStore } from '@/store/roomStore'
import SearchBar from '@/app/components/SearchBar'
import SpotifyImport from '@/app/components/SpotifyImport'
import QueueList from '@/app/components/QueueList'
import NextPlaylist from '@/app/components/NextPlaylist'
import HiddenPlayer from '@/app/components/HiddenPlayer'
import PlayerControls from '@/app/components/PlayerControl'
import NowPlaying from '@/app/components/NowPlaying'
import LiveChat from '@/app/components/LiveChat'
import './room.css'

type Props = {
    roomId: string
    roomCode: string
    roomName: string
    userId: string
    userName: string
    isHost: boolean
    initialRoomData: any
}

export default function RoomClient({ roomId, roomCode, roomName, userId, userName, isHost, initialRoomData }: Props) {
    const { setCurrentTrack, setIsPlaying, setCurrentTimestamp, isLocalMuted, setIsLocalMuted,
            setPlaylistVideoIds, setPlaylistIndex, setPlaylistStarted } = useRoomStore()
    const [showMembers, setShowMembers] = useState(false)
    const [members, setMembers] = useState<{ id: string; name: string; image: string }[]>([])
    const [coHostIds, setCoHostIds] = useState<string[]>([])
    const [promotingId, setPromotingId] = useState<string | null>(null)
    const [audioUnlocked, setAudioUnlocked] = useState(false)
    const silenceAudioRef = useRef<HTMLAudioElement | null>(null)

    // Fungsi untuk membuka kunci audio lewat klik user (User Gesture)
    function handleUnlockAudio() {
        // Mainkan silence.mp3 lewat klik user agar browser memberikan izin autoplay
        const audio = new Audio('/silence.mp3')
        audio.loop = true
        audio.volume = 0.01
        audio.play().catch(() => {})
        silenceAudioRef.current = audio
        setAudioUnlocked(true)
    }

    const isCoHost = coHostIds.includes(userId)
    const canManageMusic = isHost || isCoHost

    useEffect(() => {
        // Gunakan data awal dari server (bypasses RLS) untuk menghindari error PGRST116 saat reload
        if (initialRoomData) {
            setIsPlaying(initialRoomData.is_playing ?? false)
            let ts = initialRoomData.playback_position ?? 0
            if (!isHost) {
                ts += 2 // kompensasi latency 2 detik
                setCurrentTimestamp(ts)
            }
            const newCoHosts = initialRoomData.co_host_ids || []
            setCoHostIds(prev => JSON.stringify(prev) !== JSON.stringify(newCoHosts) ? newCoHosts : prev)

            // Playlist state
            const currentPlaylist = useRoomStore.getState().playlistVideoIds || []
            const newPlaylist = initialRoomData.playlist_video_ids || []
            if (JSON.stringify(currentPlaylist) !== JSON.stringify(newPlaylist)) {
                setPlaylistVideoIds(newPlaylist)
            }
            
            setPlaylistIndex(initialRoomData.playlist_index ?? 0)
            setPlaylistStarted(initialRoomData.playlist_started ?? false)
            if (initialRoomData.now_playing_yt_id) {
                setCurrentTrack({
                    ytVideoId: initialRoomData.now_playing_yt_id,
                    title: initialRoomData.now_playing_title ?? '',
                    artist: initialRoomData.now_playing_artist ?? '',
                    coverUrl: initialRoomData.now_playing_cover ?? '',
                })
            }
        }

        // Subscribe Realtime ke perubahan tabel rooms (Now Playing state + co_host_ids)
        const channel = supabase
            .channel(`room:${roomId}`)
            .on('postgres_changes', {
                event: 'UPDATE',
                schema: 'public',
                table: 'rooms',
                filter: `id=eq.${roomId}`
            }, (payload) => {
                const data = payload.new
                setIsPlaying(data.is_playing)
                let ts = data.playback_position ?? 0
                if (!isHost) {
                    ts += 2 // kompensasi latency 2 detik
                    setCurrentTimestamp(ts)
                }
                // Update co_host_ids secara realtime
                const newCoHosts = data.co_host_ids || []
                setCoHostIds(prev => JSON.stringify(prev) !== JSON.stringify(newCoHosts) ? newCoHosts : prev)
                
                // Update playlist state secara realtime
                const currentPlaylist = useRoomStore.getState().playlistVideoIds || []
                const newPlaylist = data.playlist_video_ids || []
                if (JSON.stringify(currentPlaylist) !== JSON.stringify(newPlaylist)) {
                    setPlaylistVideoIds(newPlaylist)
                }
                
                setPlaylistIndex(data.playlist_index ?? 0)
                setPlaylistStarted(data.playlist_started ?? false)
                if (data.now_playing_yt_id) {
                    setCurrentTrack({
                        ytVideoId: data.now_playing_yt_id,
                        title: data.now_playing_title ?? '',
                        artist: data.now_playing_artist ?? '',
                        coverUrl: data.now_playing_cover ?? '',
                    })
                }
            })
            .subscribe()

        // Track presence (siapa yang online)
        const presenceChannel = supabase.channel(`presence:${roomId}`)
        presenceChannel
            .on('presence', { event: 'sync' }, () => {
                const state = presenceChannel.presenceState()
                const rawMembers = Object.values(state).flat().map((p: any) => ({
                    id: p.userId,
                    name: p.userName,
                    image: p.userImage || '',
                }))
                
                // Hapus duplikat (jika 1 user buka 2 tab, dia akan terhitung 2x di presence)
                const uniqueMembers = Array.from(new Map(rawMembers.map(m => [m.id, m])).values())
                
                setMembers(uniqueMembers)
            })
            .subscribe(async (status) => {
                if (status === 'SUBSCRIBED') {
                    await presenceChannel.track({
                        userId,
                        userName,
                        userImage: '',
                        online_at: new Date().toISOString(),
                    })
                }
            })

        return () => {
            supabase.removeChannel(channel)
            supabase.removeChannel(presenceChannel)
        }
    }, [roomId, isHost, userId, userName])

    // Heartbeat — kirim ping setiap 10 detik agar backend tahu user masih aktif
    useEffect(() => {
        const sendHeartbeat = () => {
            fetch('/api/rooms/heartbeat', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ roomId, userId }),
            }).catch(() => {}) // silent fail
        }
        sendHeartbeat() // kirim pertama kali langsung saat masuk room
        const interval = setInterval(sendHeartbeat, 10_000) // setiap 10 detik
        return () => clearInterval(interval)
    }, [roomId, userId])

    // Silent Audio Loop (Bypass Background Throttling)
    useEffect(() => {
        // Trik memainkan audio kosong 1 detik secara berulang 
        // agar browser menganggap tab ini sedang memutar media,
        // sehingga tidak ditidurkan (throttle) saat pindah tab.
        const silentAudioWav = "data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA"
        const audio = new Audio(silentAudioWav)
        audio.loop = true
        audio.volume = 0.01 
        
        const playSilentAudio = () => {
            audio.play().catch(() => {})
            // Lepas event listener setelah berhasil jalan
            window.removeEventListener('click', playSilentAudio)
            window.removeEventListener('touchstart', playSilentAudio)
        }

        window.addEventListener('click', playSilentAudio)
        window.addEventListener('touchstart', playSilentAudio)

        // Coba langsung play (siapa tahu browser sudah mengizinkan autoplay)
        audio.play().catch(() => {})

        return () => {
            audio.pause()
            audio.src = ""
            window.removeEventListener('click', playSilentAudio)
            window.removeEventListener('touchstart', playSilentAudio)
        }
    }, [])

    // Saat user close tab / navigasi pergi → kirim leave ke backend
    useEffect(() => {
        const handleUnload = () => {
            navigator.sendBeacon(
                '/api/rooms/leave',
                JSON.stringify({ roomId, userId })
            )
        }
        window.addEventListener('beforeunload', handleUnload)
        window.addEventListener('pagehide', handleUnload)
        return () => {
            window.removeEventListener('beforeunload', handleUnload)
            window.removeEventListener('pagehide', handleUnload)
        }
    }, [roomId, userId])

    const handleLeaveRoom = () => {
        // Kirim leave request saat klik tombol keluar
        navigator.sendBeacon(
            '/api/rooms/leave',
            JSON.stringify({ roomId, userId })
        )
        // Biarkan link <a> melanjutkan navigasi bawaannya
    }

    // Angkat atau turunkan Co-Host
    async function handleCoHostAction(targetUserId: string, action: 'promote' | 'demote') {
        setPromotingId(targetUserId)
        try {
            await fetch('/api/rooms/cohost', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ roomId, targetUserId, action }),
            })
        } catch (err) {
            console.error('Gagal mengubah peran Co-Host:', err)
        } finally {
            setPromotingId(null)
        }
    }

    // Tentukan label role untuk badge
    const roleBadge = isHost ? '👑 Host' : isCoHost ? '⭐ Co-Host' : '🎧 Listener'

    // Modal: Minta user klik dulu sebelum musik diputar
    if (!audioUnlocked) {
        return (
            <div className="room-page">
                <div className="audio-unlock-overlay">
                    <div className="audio-unlock-modal">
                        <div className="audio-unlock-icon">
                            <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M9 18V5l12-2v13" />
                                <circle cx="6" cy="18" r="3" />
                                <circle cx="18" cy="16" r="3" />
                            </svg>
                        </div>
                        <h2 className="audio-unlock-title">Siap Mendengarkan Musik?</h2>
                        <p className="audio-unlock-desc">
                            Klik tombol di bawah untuk mengaktifkan pemutaran audio.
                            Setelah diaktifkan, musik akan terus berjalan meskipun Anda
                            berpindah tab atau meminimalkan browser.
                        </p>
                        <div className="audio-unlock-warning">
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
                            <span>Jangan tutup tab ini agar musik tetap berjalan di background</span>
                        </div>
                        <button className="audio-unlock-btn" onClick={handleUnlockAudio}>
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>
                            Mulai Mendengarkan
                        </button>
                        <p className="audio-unlock-room-info">🎵 {roomName || `Room ${roomCode}`}</p>
                    </div>
                </div>

                <style jsx>{`
                    .audio-unlock-overlay {
                        position: fixed;
                        inset: 0;
                        background: #000000;
                        display: flex;
                        align-items: center;
                        justify-content: center;
                        z-index: 9999;
                        padding: 24px;
                    }
                    .audio-unlock-modal {
                        text-align: center;
                        max-width: 420px;
                        width: 100%;
                        padding: 48px 32px;
                        background: rgba(255, 255, 255, 0.03);
                        border: 1px solid rgba(86, 130, 177, 0.15);
                        border-radius: 24px;
                        backdrop-filter: blur(40px);
                        animation: modalFadeIn 0.5s ease-out;
                    }
                    @keyframes modalFadeIn {
                        from { opacity: 0; transform: translateY(20px) scale(0.95); }
                        to { opacity: 1; transform: translateY(0) scale(1); }
                    }
                    .audio-unlock-icon {
                        display: inline-flex;
                        align-items: center;
                        justify-content: center;
                        width: 100px;
                        height: 100px;
                        background: linear-gradient(135deg, rgba(86, 130, 177, 0.15), rgba(86, 130, 177, 0.05));
                        border-radius: 50%;
                        margin-bottom: 24px;
                        color: #5682B1;
                        animation: iconPulse 2s ease-in-out infinite;
                    }
                    @keyframes iconPulse {
                        0%, 100% { box-shadow: 0 0 0 0 rgba(86, 130, 177, 0.2); }
                        50% { box-shadow: 0 0 0 20px rgba(86, 130, 177, 0); }
                    }
                    .audio-unlock-title {
                        font-size: 22px;
                        font-weight: 700;
                        color: #fff;
                        margin: 0 0 12px;
                        letter-spacing: -0.3px;
                    }
                    .audio-unlock-desc {
                        font-size: 14px;
                        color: #888;
                        line-height: 1.6;
                        margin: 0 0 20px;
                    }
                    .audio-unlock-warning {
                        display: flex;
                        align-items: center;
                        gap: 10px;
                        padding: 12px 16px;
                        background: rgba(255, 180, 50, 0.08);
                        border: 1px solid rgba(255, 180, 50, 0.15);
                        border-radius: 12px;
                        margin-bottom: 28px;
                        color: #e0a030;
                        font-size: 12px;
                        text-align: left;
                        line-height: 1.5;
                    }
                    .audio-unlock-warning svg {
                        flex-shrink: 0;
                    }
                    .audio-unlock-btn {
                        display: inline-flex;
                        align-items: center;
                        gap: 10px;
                        padding: 16px 40px;
                        background: linear-gradient(135deg, #5682B1, #4A72A0);
                        border: none;
                        border-radius: 16px;
                        color: #fff;
                        font-size: 16px;
                        font-weight: 600;
                        cursor: pointer;
                        transition: all 0.3s;
                        box-shadow: 0 8px 32px rgba(86, 130, 177, 0.3);
                        letter-spacing: 0.3px;
                    }
                    .audio-unlock-btn:hover {
                        transform: translateY(-2px) scale(1.03);
                        box-shadow: 0 12px 40px rgba(86, 130, 177, 0.45);
                        background: linear-gradient(135deg, #6892C1, #5682B1);
                    }
                    .audio-unlock-btn:active {
                        transform: translateY(0) scale(0.98);
                    }
                    .audio-unlock-room-info {
                        margin-top: 24px;
                        font-size: 13px;
                        color: #555;
                    }
                `}</style>
            </div>
        )
    }

    return (
        <div className="room-page">
            {/* Hidden Audio Engine (hanya aktif setelah user klik 'Mulai Mendengarkan') */}
            <HiddenPlayer isHost={isHost} roomId={roomId} />

            {/* Silent Audio: Menjaga tab tetap aktif di background (User Gesture sudah diberikan lewat modal) */}
            <audio src="/silence.mp3" loop autoPlay playsInline style={{ display: 'none' }} />

            {/* ===== TOP BAR ===== */}
            <header className="room-topbar">
                <div className="room-topbar-left">
                    <a href="/protected" className="room-back-btn" onClick={handleLeaveRoom}>
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <polyline points="15 18 9 12 15 6" />
                        </svg>
                    </a>
                    <div className="room-info">
                        <h1 className="room-title">{roomName || `Room ${roomCode}`}</h1>
                        <span className="room-code-badge">{roomCode}</span>
                    </div>
                </div>
                <div className="room-topbar-right">
                    <span className={`room-role-badge ${isHost ? 'host' : isCoHost ? 'cohost' : ''}`}>{roleBadge}</span>
                </div>
            </header>

            {/* ===== MAIN 3-COLUMN LAYOUT ===== */}
            <main className="room-main">

                {/* LEFT COLUMN — Search & Spotify */}
                <aside className="room-col-left">
                    {canManageMusic && (
                        <>
                            <div className="room-panel">
                                <h3 className="room-panel-title">
                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10" /><path d="M8 14.5c1 1 2.5 2 4 2s3-1 4-2" /><path d="M9 9h.01" /><path d="M15 9h.01" /></svg>
                                    Import Spotify
                                </h3>
                                <SpotifyImport roomId={roomId} userId={userId} />
                            </div>

                            <div className="room-panel room-panel-grow">
                                <h3 className="room-panel-title">
                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" /></svg>
                                    Cari Musik
                                </h3>
                                <SearchBar roomId={roomId} userId={userId} />
                            </div>

                            <div className="room-panel room-panel-grow">
                                <NextPlaylist roomId={roomId} isHost={isHost} />
                            </div>
                        </>
                    )}

                    {!canManageMusic && (
                        <div className="room-panel room-panel-grow">
                            <div className="room-listener-msg">
                                <span className="room-listener-icon">🎧</span>
                                <h3>Mode Listener</h3>
                                <p>Nikmati musik yang sedang diputar oleh Host. Kamu bisa mengobrol di Live Chat!</p>
                            </div>
                        </div>
                    )}
                </aside>

                <section className="room-col-center">
                    <div className="room-panel room-now-playing-panel room-panel-grow">
                        <NowPlaying />
                        {isHost && <PlayerControls roomId={roomId} userId={userId} />}
                        <div style={{ display: 'flex', justifyContent: 'center', marginTop: '16px' }}>
                            <button
                                onClick={() => setIsLocalMuted(!isLocalMuted)}
                                className="room-cohost-btn"
                                style={{
                                    padding: '8px 16px',
                                    fontSize: '14px',
                                    backgroundColor: isLocalMuted ? 'rgba(255, 80, 80, 0.1)' : 'rgba(255, 255, 255, 0.05)',
                                    color: isLocalMuted ? '#f87171' : '#ccc',
                                    border: `1px solid ${isLocalMuted ? 'rgba(255, 80, 80, 0.2)' : 'rgba(255, 255, 255, 0.1)'}`,
                                    borderRadius: '8px',
                                    cursor: 'pointer',
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '8px',
                                    transition: 'all 0.2s'
                                }}
                            >
                                {isLocalMuted ? (
                                    <>
                                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><line x1="23" y1="9" x2="17" y2="15"></line><line x1="17" y1="9" x2="23" y2="15"></line></svg>
                                        Unmute Music
                                    </>
                                ) : (
                                    <>
                                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07"></path></svg>
                                        Mute Music
                                    </>
                                )}
                            </button>
                        </div>
                    </div>
                </section>

                {/* RIGHT COLUMN — Queue + Members + Chat */}
                <aside className="room-col-right">
                    <div className="room-panel room-queue-panel">
                        <QueueList roomId={roomId} isHost={isHost} />
                    </div>

                    {/* Members Button */}
                    <button
                        className="room-members-toggle"
                        onClick={() => setShowMembers(!showMembers)}
                    >
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M23 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" />
                        </svg>
                        Anggota Online ({members.length})
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className={`room-chevron ${showMembers ? 'open' : ''}`}>
                            <polyline points="6 9 12 15 18 9" />
                        </svg>
                    </button>

                    {showMembers && (
                        <div className="room-members-list">
                            {members.length === 0 ? (
                                <p className="room-members-empty">Tidak ada anggota online</p>
                            ) : (
                                members.map((m) => {
                                    const memberIsCoHost = coHostIds.includes(m.id)
                                    const memberIsHost = m.id === userId && isHost
                                    return (
                                        <div key={m.id} className="room-member-item">
                                            <div className="room-member-dot" />
                                            <span className="room-member-name">
                                                {m.name}
                                                {memberIsHost && <span className="room-member-role-tag host-tag">👑</span>}
                                                {memberIsCoHost && !memberIsHost && <span className="room-member-role-tag cohost-tag">⭐</span>}
                                            </span>
                                            {/* Tombol Co-Host hanya muncul untuk Host, dan bukan untuk dirinya sendiri, serta bukan untuk akun Guest */}
                                            {isHost && m.id !== userId && !m.id.startsWith('guest_') && (
                                                <button
                                                    className={`room-cohost-btn ${memberIsCoHost ? 'demote' : 'promote'}`}
                                                    onClick={() => handleCoHostAction(m.id, memberIsCoHost ? 'demote' : 'promote')}
                                                    disabled={promotingId === m.id}
                                                    title={memberIsCoHost ? 'Turunkan dari Co-Host' : 'Jadikan Co-Host'}
                                                >
                                                    {promotingId === m.id ? '...' : memberIsCoHost ? '✕' : '⭐'}
                                                </button>
                                            )}
                                        </div>
                                    )
                                })
                            )}
                        </div>
                    )}

                    <div className="room-panel room-chat-panel" style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', padding: '16px' }}>
                        <LiveChat roomId={roomId} userId={userId} userName={userName} />
                    </div>
                </aside>
            </main>
        </div>
    )
}

