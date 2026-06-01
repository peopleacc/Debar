'use client'
import { useState, useEffect } from 'react'
import { signOut } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import FriendSystem from '@/app/components/FriendSystem'
import './dashboard.css'

type Props = {
    session: any
}

type Room = {
    id: string
    room_code: string
    room_name: string
    host_id: string
    is_playing: boolean
    has_password: boolean
    now_playing_title: string | null
    now_playing_artist: string | null
    created_at: string
    users?: {
        name: string
        image: string
    } | null
}

export default function DashboardClient({ session }: Props) {
    const isGuest = session.user?.id?.startsWith('guest_')
    const router = useRouter()
    const [rooms, setRooms] = useState<Room[]>([])
    const [loading, setLoading] = useState(false)
    const [loadingRooms, setLoadingRooms] = useState(true)

    // Modal Create Room
    const [showCreateModal, setShowCreateModal] = useState(false)
    const [roomName, setRoomName] = useState('')
    const [roomPassword, setRoomPassword] = useState('')
    const [isPublic, setIsPublic] = useState(true)

    // Modal Join Room via kode
    const [showJoinModal, setShowJoinModal] = useState(false)
    const [joinCode, setJoinCode] = useState('')
    const [joinError, setJoinError] = useState('')

    // Modal masuk room ber-password
    const [showPasswordModal, setShowPasswordModal] = useState(false)
    const [selectedRoom, setSelectedRoom] = useState<Room | null>(null)
    const [enterPassword, setEnterPassword] = useState('')
    const [passwordError, setPasswordError] = useState('')

    // Profile dropdown
    const [showProfile, setShowProfile] = useState(false)

    useEffect(() => {
        loadRooms()
    }, [])

    async function loadRooms() {
        setLoadingRooms(true)
        try {
            const res = await fetch('/api/rooms')
            const data = await res.json()
            if (Array.isArray(data)) setRooms(data)
        } catch { }
        setLoadingRooms(false)
    }

    async function handleCreateRoom() {
        if (!roomName.trim()) return
        setLoading(true)
        const res = await fetch('/api/rooms', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                hostId: session.user.id,
                roomName: roomName.trim(),
                roomPassword: roomPassword.trim() || undefined,
                isPublic,
            }),
        })
        const data = await res.json()
        if (data.id) {
            router.push(`/room/${data.id}`)
        } else {
            alert('Gagal membuat room!')
            setLoading(false)
        }
    }

    async function handleEnterRoom(room: Room) {
        // Host atau room tanpa password → akses langsung
        if (room.host_id === session.user.id || !room.has_password) {
            setLoading(true)
            const res = await fetch('/api/rooms/access', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ roomId: room.id }),
            })
            if (res.ok) {
                router.push(`/room/${room.id}`)
            } else {
                alert('Gagal masuk room!')
                setLoading(false)
            }
            return
        }
        // Room ber-password → tampilkan modal
        setSelectedRoom(room)
        setEnterPassword('')
        setPasswordError('')
        setShowPasswordModal(true)
    }

    async function handleSubmitPassword() {
        if (!selectedRoom) return
        setPasswordError('')
        setLoading(true)
        const res = await fetch('/api/rooms/access', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ roomId: selectedRoom.id, password: enterPassword }),
        })
        const data = await res.json()
        if (!res.ok) {
            setPasswordError(data.error || 'Password salah!')
            setLoading(false)
            return
        }
        router.push(`/room/${selectedRoom.id}`)
    }

    async function handleJoinRoom() {
        if (!joinCode.trim()) return
        setJoinError('')
        setLoading(true)
        // Bergabung via kode → tidak butuh password (kode = kunci)
        const res = await fetch('/api/rooms/join', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ roomCode: joinCode }),
        })
        const data = await res.json()
        if (data.error) {
            setJoinError('Room dengan kode tersebut tidak ditemukan!')
            setLoading(false)
            return
        }
        router.push(`/room/${data.id}`)
    }

    function formatTime(dateStr: string) {
        const d = new Date(dateStr)
        const now = new Date()
        const diff = now.getTime() - d.getTime()
        const mins = Math.floor(diff / 60000)
        if (mins < 1) return 'Baru saja'
        if (mins < 60) return `${mins} menit lalu`
        const hours = Math.floor(mins / 60)
        if (hours < 24) return `${hours} jam lalu`
        return `${Math.floor(hours / 24)} hari lalu`
    }

    return (
        <div className="dashboard-page">
            {/* ===== HEADER / NAVBAR ===== */}
            <header className="dash-header">
                <div className="dash-header-inner">
                    <div className="dash-logo">
                        <span className="dash-logo-icon">🎵</span>
                        <span className="dash-logo-text">Debar</span>
                    </div>

                    <div className="dash-profile-area">
                        <button
                            className="dash-profile-btn"
                            onClick={() => setShowProfile(!showProfile)}
                        >
                            <img
                                src={session.user.image || undefined}
                                alt={session.user.name}
                                className="dash-avatar"
                            />
                            <span className="dash-username">{session.user.name}</span>
                            <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                                <path d="M3 5L6 8L9 5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                            </svg>
                        </button>

                        {showProfile && (
                            <div className="dash-profile-dropdown">
                                <div className="dash-dropdown-info">
                                    <img src={session.user.image || undefined} alt="" className="dash-dropdown-avatar" />
                                    <div>
                                        <p className="dash-dropdown-name">{session.user.name}</p>
                                        <p className="dash-dropdown-email">{session.user.email}</p>
                                    </div>
                                </div>
                                <div className="dash-dropdown-divider" />
                                <button
                                    className="dash-dropdown-item"
                                    onClick={() => signOut({ callbackUrl: '/login' })}
                                >
                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                        <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><polyline points="16 17 21 12 16 7" /><line x1="21" y1="12" x2="9" y2="12" />
                                    </svg>
                                    Keluar
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            </header>

            {/* ===== MAIN CONTENT ===== */}
            <main className="dash-main">
                {/* LEFT COLUMN — Room list */}
                <section className="dash-content">
                    <div className="dash-content-header">
                        <h2 className="dash-section-title">Room Tersedia</h2>
                        <div className="dash-content-actions">
                            <button
                                className="dash-btn-join"
                                onClick={() => { setShowJoinModal(true); setJoinCode(''); setJoinError('') }}
                            >
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" /><polyline points="10 17 15 12 10 7" /><line x1="15" y1="12" x2="3" y2="12" />
                                </svg>
                                Join Room
                            </button>
                            {isGuest ? (
                                <button
                                    className="dash-btn-create"
                                    style={{ opacity: 0.5, cursor: 'not-allowed' }}
                                    title="Tamu tidak bisa membuat room"
                                >
                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                        <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
                                    </svg>
                                    Buat Room
                                </button>
                            ) : (
                                <button
                                    className="dash-btn-create"
                                    onClick={() => { setShowCreateModal(true); setRoomName(''); setRoomPassword(''); setIsPublic(true) }}
                                    disabled={loading}
                                >
                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                        <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
                                    </svg>
                                    Buat Room
                                </button>
                            )}
                        </div>
                    </div>

                    {/* Room Table */}
                    <div className="dash-room-table-wrap">
                        {loadingRooms ? (
                            <div className="dash-loading">
                                <div className="dash-spinner" />
                                <p>Memuat daftar room...</p>
                            </div>
                        ) : rooms.length === 0 ? (
                            <div className="dash-empty">
                                <span className="dash-empty-icon">🎧</span>
                                <h3>Belum ada Room</h3>
                                <p>Buat room pertamamu dan mulai dengarkan musik bersama!</p>
                            </div>
                        ) : (
                            <table className="dash-room-table">
                                <thead>
                                    <tr>
                                        <th>Room</th>
                                        <th>Host</th>
                                        <th>Sedang Diputar</th>
                                        <th>Status</th>
                                        <th>Waktu</th>
                                        <th></th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {rooms.map((room) => (
                                        <tr key={room.id} className="dash-room-row">
                                            <td>
                                                <div className="dash-room-info">
                                                    <span className="dash-room-name">{room.room_name || `Room ${room.room_code}`}</span>
                                                    <span className="dash-room-code">{room.room_code}</span>
                                                </div>
                                            </td>
                                            <td>
                                                <div className="dash-host-info">
                                                    {room.users?.image && (
                                                        <img src={room.users.image} alt="" className="dash-host-avatar" />
                                                    )}
                                                    <span>{room.users?.name || 'Unknown'}</span>
                                                </div>
                                            </td>
                                            <td>
                                                <span className="dash-now-playing">
                                                    {room.now_playing_title ? (
                                                        <>
                                                            {room.is_playing && <span className="dash-playing-dot" />}
                                                            {room.now_playing_title}
                                                        </>
                                                    ) : (
                                                        <span className="dash-no-track">—</span>
                                                    )}
                                                </span>
                                            </td>
                                            <td>
                                                <span className={`dash-status-badge ${room.is_playing ? 'playing' : 'idle'}`}>
                                                    {room.is_playing ? 'Aktif' : 'Menunggu'}
                                                </span>
                                            </td>
                                            <td>
                                                <span className="dash-time">{formatTime(room.created_at)}</span>
                                            </td>
                                            <td>
                                                <button
                                                    className="dash-btn-enter"
                                                    onClick={() => handleEnterRoom(room)}
                                                >
                                                    {room.has_password && room.host_id !== session.user.id ? '🔒 Masuk' : 'Masuk'}
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        )}
                    </div>
                </section>

                {/* RIGHT COLUMN — Friend list */}
                <aside className="dash-sidebar">
                    <div className="dash-sidebar-card">
                        <h3 className="dash-sidebar-title">
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M23 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" />
                            </svg>
                            Daftar Teman
                        </h3>
                        <FriendSystem userId={session.user.id} />
                    </div>
                </aside>
            </main>

            {/* ===== MODAL: CREATE ROOM ===== */}
            {showCreateModal && (
                <div className="dash-modal-overlay" onClick={() => setShowCreateModal(false)}>
                    <div className="dash-modal" onClick={(e) => e.stopPropagation()}>
                        <div className="dash-modal-header">
                            <h3>Buat Room Baru</h3>
                            <button className="dash-modal-close" onClick={() => setShowCreateModal(false)}>
                                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
                                </svg>
                            </button>
                        </div>
                        <div className="dash-modal-body">
                            <label className="dash-modal-label">Nama Room</label>
                            <input
                                type="text"
                                className="dash-modal-input"
                                placeholder="Contoh: Playlist Malam Minggu 🎶"
                                value={roomName}
                                onChange={(e) => setRoomName(e.target.value)}
                                maxLength={50}
                                autoFocus
                                onKeyDown={(e) => e.key === 'Enter' && handleCreateRoom()}
                            />
                            <label className="dash-modal-label" style={{ marginTop: '12px' }}>Password Room <span style={{ opacity: 0.5, fontWeight: 400 }}>(opsional)</span></label>
                            <input
                                type="password"
                                className="dash-modal-input"
                                placeholder="Kosongkan jika tidak ingin dikunci 🔓"
                                value={roomPassword}
                                onChange={(e) => setRoomPassword(e.target.value)}
                                maxLength={50}
                            />
                            <p className="dash-modal-hint">Jika diisi, tamu harus memasukkan password untuk masuk ke room ini.</p>
                            
                            <label className="dash-modal-label" style={{ marginTop: '16px' }}>Visibilitas Room</label>
                            <div className="room-visibility-toggle">
                                <button
                                    type="button"
                                    className={`visibility-option ${isPublic ? 'visibility-active' : ''}`}
                                    onClick={() => setIsPublic(true)}
                                >
                                    <span className="visibility-icon">🌐</span>
                                    <div className="visibility-text">
                                        <span className="visibility-title">Public</span>
                                        <span className="visibility-desc">Tampil di daftar room</span>
                                    </div>
                                </button>
                                <button
                                    type="button"
                                    className={`visibility-option ${!isPublic ? 'visibility-active visibility-private' : ''}`}
                                    onClick={() => setIsPublic(false)}
                                >
                                    <span className="visibility-icon">🔒</span>
                                    <div className="visibility-text">
                                        <span className="visibility-title">Private</span>
                                        <span className="visibility-desc">Hanya via kode rahasia</span>
                                    </div>
                                </button>
                            </div>
                            <style>{`
                                .room-visibility-toggle {
                                    display: flex;
                                    gap: 10px;
                                    margin-top: 8px;
                                    margin-bottom: 4px;
                                }
                                .visibility-option {
                                    flex: 1;
                                    display: flex;
                                    align-items: center;
                                    gap: 10px;
                                    padding: 12px 14px;
                                    background: rgba(255,255,255,0.03);
                                    border: 1.5px solid rgba(255,255,255,0.07);
                                    border-radius: 12px;
                                    cursor: pointer;
                                    transition: all 0.2s ease;
                                    text-align: left;
                                    font-family: inherit;
                                }
                                .visibility-option:hover {
                                    background: rgba(255,255,255,0.06);
                                    border-color: rgba(255,255,255,0.12);
                                }
                                .visibility-active {
                                    background: rgba(86,130,177,0.12) !important;
                                    border-color: #5682B1 !important;
                                    box-shadow: 0 0 0 1px rgba(86,130,177,0.2);
                                }
                                .visibility-private.visibility-active {
                                    background: rgba(239,68,68,0.1) !important;
                                    border-color: #ef4444 !important;
                                    box-shadow: 0 0 0 1px rgba(239,68,68,0.2);
                                }
                                .visibility-icon {
                                    font-size: 20px;
                                    line-height: 1;
                                    flex-shrink: 0;
                                }
                                .visibility-text {
                                    display: flex;
                                    flex-direction: column;
                                    gap: 2px;
                                }
                                .visibility-title {
                                    font-size: 13px;
                                    font-weight: 700;
                                    color: #ddd;
                                    line-height: 1;
                                }
                                .visibility-desc {
                                    font-size: 11px;
                                    color: #666;
                                    line-height: 1;
                                }
                                .visibility-active .visibility-title { color: #7DA8D4; }
                                .visibility-private.visibility-active .visibility-title { color: #f87171; }
                                .visibility-active .visibility-desc { color: #5682B1; }
                                .visibility-private.visibility-active .visibility-desc { color: #ef4444; }
                            `}</style>
                        </div>
                        <div className="dash-modal-footer">
                            <button className="dash-modal-cancel" onClick={() => setShowCreateModal(false)}>
                                Batal
                            </button>
                            <button
                                className="dash-modal-submit"
                                onClick={handleCreateRoom}
                                disabled={loading || !roomName.trim()}
                            >
                                {loading ? (
                                    <><span className="dash-spinner-sm" /> Membuat...</>
                                ) : (
                                    <>🎵 Buat Room</>
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* ===== MODAL: PASSWORD ROOM ===== */}
            {showPasswordModal && selectedRoom && (
                <div className="dash-modal-overlay" onClick={() => setShowPasswordModal(false)}>
                    <div className="dash-modal" onClick={(e) => e.stopPropagation()}>
                        <div className="dash-modal-header">
                            <h3>🔒 Room Dikunci</h3>
                            <button className="dash-modal-close" onClick={() => setShowPasswordModal(false)}>
                                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
                                </svg>
                            </button>
                        </div>
                        <div className="dash-modal-body">
                            <p style={{ marginBottom: '12px', opacity: 0.7, fontSize: '0.9rem' }}>Room <strong>{selectedRoom.room_name}</strong> memerlukan password untuk masuk.</p>
                            <label className="dash-modal-label">Password Room</label>
                            <input
                                type="password"
                                className="dash-modal-input"
                                placeholder="Masukkan password room"
                                value={enterPassword}
                                onChange={(e) => { setEnterPassword(e.target.value); setPasswordError('') }}
                                autoFocus
                                onKeyDown={(e) => e.key === 'Enter' && handleSubmitPassword()}
                            />
                            {passwordError && <p className="dash-modal-error">{passwordError}</p>}
                        </div>
                        <div className="dash-modal-footer">
                            <button className="dash-modal-cancel" onClick={() => setShowPasswordModal(false)}>Batal</button>
                            <button
                                className="dash-modal-submit"
                                onClick={handleSubmitPassword}
                                disabled={loading || !enterPassword.trim()}
                            >
                                {loading ? (
                                    <><span className="dash-spinner-sm" /> Memeriksa...</>
                                ) : (
                                    <>🔓 Masuk</>
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* ===== MODAL: JOIN ROOM ===== */}
            {showJoinModal && (
                <div className="dash-modal-overlay" onClick={() => setShowJoinModal(false)}>
                    <div className="dash-modal" onClick={(e) => e.stopPropagation()}>
                        <div className="dash-modal-header">
                            <h3>Gabung ke Room</h3>
                            <button className="dash-modal-close" onClick={() => setShowJoinModal(false)}>
                                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
                                </svg>
                            </button>
                        </div>
                        <div className="dash-modal-body">
                            <label className="dash-modal-label">Kode Room</label>
                            <input
                                type="text"
                                className="dash-modal-input dash-code-input"
                                placeholder="Masukkan 6 digit kode"
                                value={joinCode}
                                onChange={(e) => { setJoinCode(e.target.value.toUpperCase()); setJoinError('') }}
                                maxLength={6}
                                autoFocus
                                onKeyDown={(e) => e.key === 'Enter' && handleJoinRoom()}
                            />
                            {joinError && <p className="dash-modal-error">{joinError}</p>}
                            <p className="dash-modal-hint">Minta kode room dari Host untuk bergabung.</p>
                        </div>
                        <div className="dash-modal-footer">
                            <button className="dash-modal-cancel" onClick={() => setShowJoinModal(false)}>
                                Batal
                            </button>
                            <button
                                className="dash-modal-submit"
                                onClick={handleJoinRoom}
                                disabled={loading || joinCode.trim().length < 4}
                            >
                                {loading ? (
                                    <><span className="dash-spinner-sm" /> Mencari...</>
                                ) : (
                                    <>🔗 Gabung</>
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}