'use client'
import { useState, useEffect } from 'react'
import { signOut } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import FriendSystem from '@/app/components/FriendSystem'
import ProfileModal from '@/app/components/ProfileModal'
import LogoSVG from '@/app/components/LogoSVG'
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
    const [searchQuery, setSearchQuery] = useState('')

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

    // Profile modal
    const [showProfileModal, setShowProfileModal] = useState(false)
    const [profileModalTab, setProfileModalTab] = useState<'profile' | 'playlist'>('profile')
    const [currentName, setCurrentName] = useState(session.user?.name || '')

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

    const filteredRooms = rooms.filter((room) => {
        const query = searchQuery.toLowerCase();
        return (
            room.room_name?.toLowerCase().includes(query) ||
            room.room_code?.toLowerCase().includes(query) ||
            (room.now_playing_title && room.now_playing_title.toLowerCase().includes(query)) ||
            (room.users?.name && room.users.name.toLowerCase().includes(query))
        );
    });

    return (
        <div className="dashboard-page">
            {/* ===== HEADER / NAVBAR ===== */}
            <header className="dash-header">
                <div className="dash-header-inner">
                    <div className="dash-logo">
                        <LogoSVG className="w-8 h-8" />
                    </div>

                    <div className="dash-nav-links">
                        <a href="#playlist" onClick={(e) => {
                            e.preventDefault();
                            setProfileModalTab('playlist');
                            setShowProfileModal(true);
                        }}>Playlist</a>
                        <a href="#setting" onClick={(e) => {
                            e.preventDefault();
                            setProfileModalTab('profile');
                            setShowProfileModal(true);
                        }}>Setting</a>
                        <a href="#help">Help</a>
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
                        </button>

                        {showProfile && (
                            <div className="dash-profile-dropdown">
                                <div className="dash-dropdown-info">
                                    <img src={session.user.image || undefined} alt="" className="dash-dropdown-avatar" />
                                    <div>
                                        <p className="dash-dropdown-name">{currentName}</p>
                                        <p className="dash-dropdown-email">{session.user.email}</p>
                                    </div>
                                </div>
                                <div className="dash-dropdown-divider" />
                                <button
                                    className="dash-dropdown-item"
                                    onClick={() => {
                                        setProfileModalTab('profile');
                                        setShowProfileModal(true);
                                        setShowProfile(false);
                                    }}
                                >
                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ color: 'var(--accent-teal)' }}>
                                        <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" />
                                    </svg>
                                    Edit Profil & Playlist
                                </button>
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
                        <div className="dash-search-container">
                            <div className="dash-search-wrapper">
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                    <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
                                </svg>
                                <input
                                    type="text"
                                    className="dash-search-input"
                                    placeholder="Cari room atau genre..."
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                />
                            </div>
                            <button className="dash-filter-btn" title="Filter">
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                    <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/>
                                </svg>
                            </button>
                            {rooms.length > 0 && (
                                <button
                                    className="dash-filter-btn"
                                    title="Buat Room"
                                    onClick={() => { setShowCreateModal(true); setRoomName(''); setRoomPassword(''); setIsPublic(true) }}
                                    disabled={loading || isGuest}
                                    style={{ backgroundColor: 'var(--accent-mint)', borderColor: 'var(--accent-mint)', color: '#1a423f' }}
                                >
                                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                                        <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
                                    </svg>
                                </button>
                            )}
                        </div>
                    </div>

                    {/* Room Table or Empty State Card */}
                    {loadingRooms ? (
                        <div className="dash-loading">
                            <div className="dash-spinner" />
                            <p>Memuat daftar room...</p>
                        </div>
                    ) : filteredRooms.length === 0 ? (
                        <div className="dash-hero-card">
                            <div className="dash-hero-badge-circle">
                                <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                    <path d="M3 18v-6a9 9 0 0 1 18 0v6" />
                                    <path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z" />
                                </svg>
                            </div>
                            <h3>Belum ada Room</h3>
                            <p>Sepertinya saat ini belum ada room musik yang aktif. Mengapa tidak menjadi yang pertama memulai keseruan?</p>
                            <div className="dash-hero-actions">
                                <button
                                    className="btn-hero-join"
                                    onClick={() => { setShowJoinModal(true); setJoinCode(''); setJoinError('') }}
                                >
                                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ transform: 'rotate(180deg)' }}>
                                        <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><polyline points="16 17 21 12 16 7" /><line x1="21" y1="12" x2="9" y2="12" />
                                    </svg>
                                    Join Room
                                </button>
                                <button
                                    className="btn-hero-create"
                                    onClick={() => {
                                        if (isGuest) {
                                            alert('Tamu tidak bisa membuat room');
                                        } else {
                                            setShowCreateModal(true); setRoomName(''); setRoomPassword(''); setIsPublic(true);
                                        }
                                    }}
                                    disabled={loading}
                                    style={isGuest ? { opacity: 0.5, cursor: 'not-allowed' } : {}}
                                >
                                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                        <circle cx="12" cy="12" r="10" /><line x1="8" y1="12" x2="16" y2="12" /><line x1="12" y1="8" x2="12" y2="16" />
                                    </svg>
                                    Buat Room
                                </button>
                            </div>
                        </div>
                    ) : (
                        <div className="dash-room-table-wrap">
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
                                    {filteredRooms.map((room) => (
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
                                                            {room.is_playing && <div className="dash-playing-dot" />}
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
                        </div>
                    )}

                    {/* Bottom Features Cards */}
                    <div className="dash-bottom-cards">
                        <div className="dash-mini-card">
                            <div className="dash-mini-icon-box">
                                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                    <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>
                                </svg>
                            </div>
                            <div className="dash-mini-info">
                                <h4>Quick Start</h4>
                                <p>Mulai sesi jam instan dengan playlist rekomendasi AI berdasarkan mood Anda.</p>
                            </div>
                        </div>
                        <div className="dash-mini-card">
                            <div className="dash-mini-icon-box">
                                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M23 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" />
                                </svg>
                            </div>
                            <div className="dash-mini-info">
                                <h4>Community Rooms</h4>
                                <p>Temukan komunitas baru dan diskusikan album terbaru bersama para ahli.</p>
                            </div>
                        </div>
                    </div>
                </section>

                {/* RIGHT COLUMN — Friend list */}
                <aside className="dash-sidebar">
                    <div className="dash-sidebar-card">
                        <h3 className="dash-sidebar-title">Daftar Teman</h3>
                        <FriendSystem userId={session.user.id} />

                        <div className="dash-sidebar-share-box">
                            <p>Bagikan room ke temanmu!</p>
                            <button
                                className="btn-sidebar-share"
                                onClick={() => {
                                    navigator.clipboard.writeText(window.location.origin);
                                    alert('Link aplikasi disalin ke clipboard!');
                                }}
                            >
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                    <circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" />
                                    <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" /><line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
                                </svg>
                                Undang Teman
                            </button>
                        </div>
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
                                    className={`visibility-option ${!isPublic ? 'visibility-active' : ''}`}
                                    onClick={() => setIsPublic(false)}
                                >
                                    <span className="visibility-icon">🔒</span>
                                    <div className="visibility-text">
                                        <span className="visibility-title">Private</span>
                                        <span className="visibility-desc">Hanya via kode rahasia</span>
                                    </div>
                                </button>
                            </div>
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
                                    <>Buat Room</>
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
                                    <>Gabung</>
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* ===== MODAL: EDIT PROFIL & PLAYLIST ===== */}
            {showProfileModal && (
                <ProfileModal
                    session={session}
                    onClose={() => setShowProfileModal(false)}
                    onNameUpdated={(name) => setCurrentName(name)}
                    initialTab={profileModalTab}
                />
            )}
        </div>
    )
}