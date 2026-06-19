'use client'
import { useEffect, useRef, useState } from 'react'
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

type PlaylistFolder = {
    id: string
    name: string
    created_at: string
}

type PlaylistSong = {
    id: string
    youtube_video_id: string
    title: string
    artist: string
    cover_url: string
    position: number
}

type Props = {
    roomId: string
    isHost: boolean
    isCoHost?: boolean
    userId?: string
    userName?: string
}

export default function NextPlaylist({ roomId, isHost, isCoHost = false, userId = '', userName = '' }: Props) {
    const [tracks, setTracks] = useState<NextTrack[]>([])
    const [starting, setStarting] = useState(false)
    const { playlistStarted, setPlaylistStarted, setPlaylistVideoIds, setPlaylistIndex,
            setCurrentTrack, setIsPlaying, setCurrentTimestamp } = useRoomStore()

    // ── Modal State ──
    const [showModal, setShowModal] = useState(false)
    const [folders, setFolders] = useState<PlaylistFolder[]>([])
    const [loadingFolders, setLoadingFolders] = useState(false)
    const [selectedFolder, setSelectedFolder] = useState<PlaylistFolder | null>(null)
    const [songs, setSongs] = useState<PlaylistSong[]>([])
    const [loadingSongs, setLoadingSongs] = useState(false)
    const [addingIds, setAddingIds] = useState<Set<string>>(new Set())
    const [addingAll, setAddingAll] = useState(false)
    const [addedIds, setAddedIds] = useState<Set<string>>(new Set())
    const [requestedFolderIds, setRequestedFolderIds] = useState<Set<string>>(new Set()) // folder yg sudah di-request co-host
    const [requestingSongIds, setRequestingSongIds] = useState<Set<string>>(new Set()) // lagu individual yg sudah di-request
    const [requesting, setRequesting] = useState(false) // loading state request semua

    // ── Persistent broadcast channel ref ──
    const broadcastChRef = useRef<ReturnType<typeof supabase.channel> | null>(null)

    const fetchTracks = () => {
        fetch(`/api/next-playlist?roomId=${roomId}&_t=${Date.now()}`, { cache: 'no-store' })
            .then(res => res.json())
            .then(data => {
                if (Array.isArray(data)) setTracks(data)
            })
    }

    useEffect(() => {
        fetchTracks()

        // Channel 1: dengarkan perubahan DB (postgres_changes)
        const dbChannel = supabase
            .channel(`next-playlist-db:${roomId}`)
            .on('postgres_changes', {
                event: '*',
                schema: 'public',
                table: 'next_playlist',
                filter: `room_id=eq.${roomId}`
            }, () => { fetchTracks() })
            .subscribe()

        // Channel 2: broadcast — SATU channel untuk kirim & terima
        const notifyChannel = supabase
            .channel(`next-playlist-notify:${roomId}`)
            .on('broadcast', { event: 'next_playlist_updated' }, () => { fetchTracks() })
            .subscribe((status) => {
                if (status === 'SUBSCRIBED') {
                    broadcastChRef.current = notifyChannel
                }
            })

        return () => {
            supabase.removeChannel(dbChannel)
            supabase.removeChannel(notifyChannel)
            broadcastChRef.current = null
        }
    }, [roomId])

    // Sinkronisasi addedIds setiap kali tracks berubah
    useEffect(() => {
        setAddedIds(new Set(tracks.map(t => t.youtube_video_id)))
    }, [tracks])

    // Helper: kirim broadcast update ke semua user
    function broadcastUpdate() {
        broadcastChRef.current?.send({
            type: 'broadcast',
            event: 'next_playlist_updated',
            payload: {}
        })
    }

    // Helper: co-host kirim request playlist ke host via broadcast
    function broadcastPlaylistRequest(payload: {
        requestId: string
        coHostId: string
        coHostName: string
        folderName: string
        folderId: string
        tracks: { youtube_video_id: string; title: string; artist: string; cover_url: string }[]
    }) {
        broadcastChRef.current?.send({
            type: 'broadcast',
            event: 'playlist_request',
            payload
        })
    }

    async function handleStart() {
        if (tracks.length === 0) return
        setStarting(true)
        try {
            const res = await fetch('/api/playlist/start', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ roomId }),
            })
            
            if (!res.ok) {
                const errData = await res.json()
                alert(errData.error || 'Terjadi kesalahan saat memulai playlist')
                return
            }

            const data = await res.json()
            if (data.started) {
                setTracks([])
                setPlaylistVideoIds(data.videoIds)
                setPlaylistIndex(0)
                setPlaylistStarted(true)
                setIsPlaying(true)
                setCurrentTimestamp(0)
                if (data.firstTrack) setCurrentTrack(data.firstTrack)

                const ch = supabase.channel(`queue-notify:${roomId}`)
                // If already joined (by QueueList), send immediately. Otherwise subscribe and send.
                if (ch.state === 'joined') {
                    ch.send({ type: 'broadcast', event: 'queue_updated', payload: {} })
                } else {
                    ch.subscribe((status) => {
                        if (status === 'SUBSCRIBED') {
                            ch.send({ type: 'broadcast', event: 'queue_updated', payload: {} })
                        }
                    })
                }
            }
        } catch (err) {
            console.error('Failed to start playlist:', err)
        } finally {
            setStarting(false)
        }
    }

    async function handleDelete(id: string) {
        if (!isHost) return
        // Optimistic update — hapus dari UI langsung tanpa nunggu server
        setTracks(prev => prev.filter(t => t.id !== id))
        await fetch('/api/next-playlist', {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id }),
        })
        broadcastUpdate()
    }

    // ── Modal: Load folder playlist ──
    // Host → ambil playlist host (via host-folders)
    // Co-host → ambil playlist dirinya sendiri (via user-playlists/folders)
    async function openModal() {
        setShowModal(true)
        setSelectedFolder(null)
        setSongs([])
        setLoadingFolders(true)
        try {
            const endpoint = isCoHost
                ? '/api/user-playlists/folders'
                : `/api/user-playlists/host-folders?roomId=${roomId}`
            const res = await fetch(endpoint)
            const data = await res.json()
            if (Array.isArray(data)) setFolders(data)
        } catch {}
        setLoadingFolders(false)
    }

    async function handleSelectFolder(folder: PlaylistFolder) {
        setSelectedFolder(folder)
        setSongs([])
        setLoadingSongs(true)
        try {
            // Co-host load lagunya sendiri; host load dari host-songs
            const endpoint = isCoHost
                ? `/api/user-playlists/songs?playlistId=${folder.id}`
                : `/api/user-playlists/host-songs?playlistId=${folder.id}&roomId=${roomId}`
            const res = await fetch(endpoint)
            const data = await res.json()
            if (Array.isArray(data)) setSongs(data)
        } catch {}
        setLoadingSongs(false)
    }

    // ── Co-host: Request semua lagu dari folder ke host ──
    async function handleRequestAll() {
        if (!selectedFolder || !songs.length || requesting) return
        setRequesting(true)
        const requestId = `req-${Date.now()}-${selectedFolder.id}`
        broadcastPlaylistRequest({
            requestId,
            coHostId: userId,
            coHostName: userName,
            folderName: selectedFolder.name,
            folderId: selectedFolder.id,
            tracks: songs.map(s => ({
                youtube_video_id: s.youtube_video_id,
                title: s.title,
                artist: s.artist,
                cover_url: s.cover_url,
            })),
        })
        setRequestedFolderIds(prev => new Set(prev).add(selectedFolder.id))
        setRequesting(false)
    }

    // Tambah 1 lagu ke next_playlist
    async function handleAddSong(song: PlaylistSong) {
        if (addedIds.has(song.youtube_video_id)) return
        setAddingIds(prev => new Set(prev).add(song.youtube_video_id))

        // ✅ OPTIMISTIC UPDATE — langsung tampilkan di list tanpa tunggu server
        const tempId = `temp-${song.youtube_video_id}`
        const tempTrack: NextTrack = {
            id: tempId,
            youtube_video_id: song.youtube_video_id,
            title: song.title,
            artist: song.artist,
            cover_url: song.cover_url,
            position: tracks.length,
        }
        setTracks(prev => [...prev, tempTrack])
        setAddedIds(prev => new Set(prev).add(song.youtube_video_id))

        try {
            const res = await fetch('/api/next-playlist', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    roomId,
                    tracks: [{
                        youtube_video_id: song.youtube_video_id,
                        title: song.title,
                        artist: song.artist,
                        cover_url: song.cover_url,
                    }],
                    addedBy: userId || 'host',
                }),
            })
            const data = await res.json()

            // Ganti temp track dengan data asli dari server (dapat ID yang benar)
            if (Array.isArray(data) && data[0]) {
                setTracks(prev => prev.map(t => t.id === tempId ? data[0] : t))
            }

            // Broadcast realtime ke semua user di room
            broadcastUpdate()
        } catch {
            // Rollback jika request gagal
            setTracks(prev => prev.filter(t => t.id !== tempId))
            setAddedIds(prev => { const n = new Set(prev); n.delete(song.youtube_video_id); return n })
        }
        setAddingIds(prev => { const n = new Set(prev); n.delete(song.youtube_video_id); return n })
    }

    // Tambah semua lagu dari folder yang dipilih
    async function handleAddAll() {
        if (!songs.length || addingAll) return
        setAddingAll(true)
        const toAdd = songs.filter(s => !addedIds.has(s.youtube_video_id))
        if (toAdd.length === 0) { setAddingAll(false); return }

        // ✅ OPTIMISTIC UPDATE — langsung tampilkan semua di list
        const tempTracks: NextTrack[] = toAdd.map((s, i) => ({
            id: `temp-${s.youtube_video_id}`,
            youtube_video_id: s.youtube_video_id,
            title: s.title,
            artist: s.artist,
            cover_url: s.cover_url,
            position: tracks.length + i,
        }))
        setTracks(prev => [...prev, ...tempTracks])
        setAddedIds(prev => {
            const n = new Set(prev)
            toAdd.forEach(s => n.add(s.youtube_video_id))
            return n
        })

        try {
            const res = await fetch('/api/next-playlist', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    roomId,
                    tracks: toAdd.map(s => ({
                        youtube_video_id: s.youtube_video_id,
                        title: s.title,
                        artist: s.artist,
                        cover_url: s.cover_url,
                    })),
                    addedBy: userId || 'host',
                }),
            })
            const data = await res.json()

            // Ganti semua temp tracks dengan data asli dari server
            if (Array.isArray(data) && data.length > 0) {
                setTracks(prev => {
                    const withoutTemps = prev.filter(t => !t.id.startsWith('temp-'))
                    const existingIds = new Set(withoutTemps.map(t => t.youtube_video_id))
                    const newFromServer = data.filter((d: NextTrack) => !existingIds.has(d.youtube_video_id))
                    return [...withoutTemps, ...newFromServer]
                })
            }

            // Broadcast realtime ke semua user di room
            broadcastUpdate()
        } catch {
            // Rollback jika gagal
            setTracks(prev => prev.filter(t => !t.id.startsWith('temp-')))
            setAddedIds(new Set(tracks.map(t => t.youtube_video_id)))
        }
        setAddingAll(false)
    }

    const allAdded = songs.length > 0 && songs.every(s => addedIds.has(s.youtube_video_id))

    return (
        <div className="npl">
            <h3 className="npl-title">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="8" y1="6" x2="21" y2="6" /><line x1="8" y1="12" x2="21" y2="12" /><line x1="8" y1="18" x2="21" y2="18" /><line x1="3" y1="6" x2="3.01" y2="6" /><line x1="3" y1="12" x2="3.01" y2="12" /><line x1="3" y1="18" x2="3.01" y2="18" />
                </svg>
                Next Playlist <span className="npl-count">{tracks.length}</span>

                {/* Tombol + untuk buka modal playlist (host & co-host) */}
                {(isHost || isCoHost) && (
                    <button
                        className={`npl-add-btn ${isCoHost ? 'cohost' : ''}`}
                        onClick={openModal}
                        title={isCoHost ? 'Request playlist ke host' : 'Tambah dari playlist saya'}
                    >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                            <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
                        </svg>
                    </button>
                )}
            </h3>

            {isHost && tracks.length > 0 && (
                <button className="npl-start-btn" onClick={handleStart} disabled={starting}>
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
                        <p>Tambahkan lagu via Search, Spotify, atau Playlist kamu</p>
                    </div>
                )}
            </ul>

            {/* ═══════════════════════════════════════
                MODAL: Pilih dari Playlist Host
            ═══════════════════════════════════════ */}
            {showModal && (
                <div className="npl-modal-overlay" onClick={() => setShowModal(false)}>
                    <div className="npl-modal" onClick={e => e.stopPropagation()}>

                        {/* Modal Header */}
                        <div className="npl-modal-header">
                            <div className="npl-modal-title-row">
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#e0a030" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>
                                </svg>
                                <span>Tambah dari Playlist Saya</span>
                            </div>
                            <button className="npl-modal-close" onClick={() => setShowModal(false)}>
                                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                    <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
                                </svg>
                            </button>
                        </div>

                        {/* Modal Body: 2 kolom */}
                        <div className="npl-modal-body">

                            {/* Kolom Kiri: Daftar Playlist */}
                            <div className="npl-modal-col-left">
                                <p className="npl-modal-col-label">My Playlist</p>
                                {loadingFolders ? (
                                    <div className="npl-modal-loading"><span className="npl-spinner" /></div>
                                ) : folders.length === 0 ? (
                                    <div className="npl-modal-empty">
                                        <span>📁</span>
                                        <p>Belum ada playlist.<br/>Buat dulu di Edit Profil.</p>
                                    </div>
                                ) : (
                                    <div className="npl-folder-list">
                                        {folders.map(f => (
                                            <button
                                                key={f.id}
                                                className={`npl-folder-item ${selectedFolder?.id === f.id ? 'active' : ''}`}
                                                onClick={() => handleSelectFolder(f)}
                                            >
                                                <span className="npl-folder-icon">🎵</span>
                                                <span className="npl-folder-name">{f.name}</span>
                                                {selectedFolder?.id === f.id && (
                                                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                                        <polyline points="9 18 15 12 9 6"/>
                                                    </svg>
                                                )}
                                            </button>
                                        ))}
                                    </div>
                                )}
                            </div>

                            {/* Kolom Kanan: Lagu dalam Playlist */}
                            <div className="npl-modal-col-right">
                                {!selectedFolder ? (
                                    <div className="npl-modal-empty" style={{ height: '100%' }}>
                                        <span style={{ fontSize: 28, opacity: 0.3 }}>←</span>
                                        <p>Pilih playlist di sebelah kiri</p>
                                    </div>
                                ) : (
                                    <>
                                        {/* Sub-header dengan nama playlist + tombol "Tambah Semua" */}
                                        <div className="npl-modal-songs-header">
                                            <div>
                                                <p className="npl-modal-songs-title">{selectedFolder.name}</p>
                                                <p className="npl-modal-songs-count">
                                                    {loadingSongs ? 'Memuat...' : `${songs.length} lagu`}
                                                </p>
                                            </div>
                                            {songs.length > 0 && !loadingSongs && (
                                                <button
                                                    className={`npl-add-all-btn ${isCoHost ? (requestedFolderIds.has(selectedFolder.id) ? 'added' : '') : (allAdded ? 'added' : '')}`}
                                                    onClick={isCoHost ? handleRequestAll : handleAddAll}
                                                    disabled={(isCoHost ? requestedFolderIds.has(selectedFolder.id) : allAdded) || addingAll || requesting}
                                                >
                                                    {isCoHost ? (
                                                        requesting ? (
                                                            <><span className="npl-spinner" style={{ width: 12, height: 12 }} /> Requesting...</>
                                                        ) : requestedFolderIds.has(selectedFolder.id) ? (
                                                            <>✓ Request Terkirim</>
                                                        ) : (
                                                            <>Request Semua</>
                                                        )
                                                    ) : (
                                                        addingAll ? (
                                                            <><span className="npl-spinner" style={{ width: 12, height: 12 }} /> Menambahkan...</>
                                                        ) : allAdded ? (
                                                            <>✓ Semua Ditambahkan</>
                                                        ) : (
                                                            <>
                                                                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                                                    <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
                                                                </svg>
                                                                Tambah Semua
                                                            </>
                                                        )
                                                    )}
                                                </button>
                                            )}
                                        </div>

                                        <div className="npl-modal-song-list">
                                            {loadingSongs ? (
                                                <div className="npl-modal-loading"><span className="npl-spinner" /></div>
                                            ) : songs.length === 0 ? (
                                                <div className="npl-modal-empty">
                                                    <span>🎵</span>
                                                    <p>Playlist ini masih kosong.</p>
                                                </div>
                                            ) : (
                                                songs.map((song, idx) => {
                                                    const isAdded = addedIds.has(song.youtube_video_id)
                                                    const isAdding = addingIds.has(song.youtube_video_id)
                                                    const isRequested = requestingSongIds.has(song.youtube_video_id)
                                                    return (
                                                        <div key={song.id} className="npl-modal-song-item">
                                                            <span className="npl-modal-song-num">{idx + 1}</span>
                                                            <img src={song.cover_url || undefined} alt={song.title} className="npl-modal-song-thumb" />
                                                            <div className="npl-modal-song-info">
                                                                <p className="npl-modal-song-title">{song.title}</p>
                                                                <p className="npl-modal-song-artist">{song.artist}</p>
                                                            </div>
                                                            <button
                                                                className={`npl-modal-add-btn ${isAdded ? 'added' : ''}`}
                                                                onClick={() => handleAddSong(song)}
                                                                disabled={isAdded || isAdding}
                                                                title={isAdded ? 'Sudah ditambahkan' : 'Tambah ke Next Playlist'}
                                                            >
                                                                {isAdding ? (
                                                                    <span className="npl-spinner" style={{ width: 12, height: 12 }} />
                                                                ) : isAdded ? (
                                                                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                                                        <polyline points="20 6 9 17 4 12"/>
                                                                    </svg>
                                                                ) : (
                                                                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                                                        <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
                                                                    </svg>
                                                                )}
                                                            </button>
                                                        </div>
                                                    )
                                                })
                                            )}
                                        </div>
                                    </>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            )}

            <style jsx>{`
                .npl { font-family: inherit; }
                .npl-title {
                    display: flex; align-items: center; gap: 8px;
                    font-size: 13px; font-weight: 700; color: var(--text-white, #ffffff);
                    text-transform: uppercase; letter-spacing: 0.8px;
                    margin-bottom: 12px; padding-bottom: 10px;
                    border-bottom: 1px solid rgba(255,255,255,0.08);
                }
                .npl-title svg { color: var(--text-white, #ffffff); }
                .npl-count {
                    background: rgba(255, 255, 255, 0.15); color: var(--text-white, #ffffff);
                    padding: 2px 8px; border-radius: 100px;
                    font-size: 11px; font-weight: 700;
                }

                /* Tombol + di header */
                .npl-add-btn {
                    margin-left: auto;
                    width: 22px; height: 22px;
                    display: flex; align-items: center; justify-content: center;
                    background: transparent;
                    border: 1.5px solid var(--accent-mint, #2fd69e);
                    border-radius: 50%; color: var(--accent-mint, #2fd69e);
                    cursor: pointer; transition: all 0.2s; flex-shrink: 0;
                }
                .npl-add-btn:hover {
                    background: rgba(47, 214, 158, 0.1);
                    transform: scale(1.08);
                }

                .npl-start-btn {
                    display: flex; align-items: center; justify-content: center;
                    gap: 8px; width: 100%; padding: 10px 14px;
                    background: var(--accent-mint, #2fd69e);
                    border: none; border-radius: 8px;
                    color: #1a423f; font-size: 13px; font-weight: 700;
                    font-family: inherit; cursor: pointer;
                    transition: all 0.2s; margin-bottom: 12px;
                }
                .npl-start-btn:hover:not(:disabled) {
                    background: var(--accent-mint-hover, #34e2a8);
                    transform: translateY(-1px);
                    box-shadow: 0 4px 12px rgba(47, 214, 158, 0.25);
                }
                .npl-start-btn:disabled { opacity: 0.5; cursor: not-allowed; }
                .npl-spinner {
                    display: inline-block; width: 16px; height: 16px;
                    border: 2px solid rgba(26, 66, 63, 0.2);
                    border-top-color: #1a423f; border-radius: 50%;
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
                .npl-item:hover { background: rgba(255, 255, 255, 0.05); }
                .npl-item:hover .npl-delete-btn { opacity: 1; }
                .npl-num { font-size: 12px; font-weight: 700; color: rgba(255,255,255,0.4); min-width: 18px; text-align: center; }
                .npl-thumb { width: 36px; height: 36px; border-radius: 6px; object-fit: cover; flex-shrink: 0; border: 1px solid rgba(255,255,255,0.1); }
                .npl-info { flex: 1; min-width: 0; }
                .npl-item-title { font-size: 13px; font-weight: 600; color: var(--text-white, #ffffff); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
                .npl-item-artist { font-size: 11px; color: var(--text-muted-mint, #92c1bf); margin-top: 1px; }
                .npl-delete-btn {
                    width: 24px; height: 24px; display: flex;
                    align-items: center; justify-content: center;
                    background: none; border: none; color: rgba(255,255,255,0.6);
                    cursor: pointer; opacity: 0;
                    transition: opacity 0.15s, color 0.15s; padding: 0;
                }
                .npl-delete-btn:hover { color: #ef4444; }
                .npl-empty {
                    display: flex; flex-direction: column; align-items: center;
                    justify-content: center; padding: 48px 16px;
                    border: 2px dashed rgba(255, 255, 255, 0.15); border-radius: 12px;
                    color: var(--text-muted-mint, #92c1bf); text-align: center; gap: 8px;
                    margin-top: 8px;
                }
                .npl-empty span { font-size: 24px; opacity: 0.7; }

                /* ═══════════ MODAL ═══════════ */
                .npl-modal-overlay {
                    position: fixed; inset: 0;
                    background: rgba(15, 35, 33, 0.5);
                    backdrop-filter: blur(8px);
                    -webkit-backdrop-filter: blur(8px);
                    display: flex; align-items: center; justify-content: center;
                    z-index: 9999; padding: 16px;
                    animation: npl-fade-in 0.2s ease;
                }
                @keyframes npl-fade-in { from { opacity: 0; } to { opacity: 1; } }

                .npl-modal {
                    width: 100%; max-width: 680px; height: 500px;
                    background: #ffffff;
                    border: 1px solid var(--border-light, #e2e8f0);
                    border-radius: 16px;
                    box-shadow: 0 20px 50px rgba(15, 35, 33, 0.15);
                    display: flex; flex-direction: column; overflow: hidden;
                    animation: npl-scale-in 0.25s ease;
                    color: var(--text-dark, #1e3a38);
                }
                @keyframes npl-scale-in {
                    from { opacity: 0; transform: scale(0.94) translateY(10px); }
                    to { opacity: 1; transform: scale(1) translateY(0); }
                }

                /* Modal Header */
                .npl-modal-header {
                    display: flex; align-items: center; justify-content: space-between;
                    padding: 16px 20px;
                    background-color: var(--accent-teal, #31706e);
                    flex-shrink: 0;
                }
                .npl-modal-title-row {
                    display: flex; align-items: center; gap: 8px;
                    font-size: 14px; font-weight: 700; color: #ffffff;
                }
                .npl-modal-close {
                    width: 28px; height: 28px; display: flex; align-items: center;
                    justify-content: center; background: rgba(255,255,255,0.15);
                    border: none; border-radius: 50%; color: #ffffff;
                    cursor: pointer; transition: all 0.2s;
                }
                .npl-modal-close:hover { background: rgba(255,255,255,0.25); }

                /* Modal Body */
                .npl-modal-body {
                    display: grid;
                    grid-template-columns: 200px 1fr;
                    flex: 1; overflow: hidden;
                }

                /* Kolom Kiri */
                .npl-modal-col-left {
                    border-right: 1px solid var(--border-light, #e2e8f0);
                    display: flex; flex-direction: column;
                    background: #f8fafc; overflow: hidden;
                }
                .npl-modal-col-label {
                    font-size: 10px; font-weight: 700; color: var(--text-muted, #5a7d7a);
                    text-transform: uppercase; letter-spacing: 0.8px;
                    padding: 12px 14px 8px; flex-shrink: 0;
                }
                .npl-folder-list {
                    flex: 1; overflow-y: auto; padding: 6px;
                }
                .npl-folder-list::-webkit-scrollbar { width: 3px; }
                .npl-folder-list::-webkit-scrollbar-thumb { background: #cbd5e1; border-radius: 4px; }
                .npl-folder-item {
                    display: flex; align-items: center; gap: 8px;
                    width: 100%; padding: 9px 10px;
                    background: none; border: none;
                    border-radius: 8px; cursor: pointer;
                    transition: all 0.15s; text-align: left;
                    font-family: inherit; margin-bottom: 2px;
                }
                .npl-folder-item:hover { background: rgba(0,0,0,0.03); }
                .npl-folder-item.active {
                    background: rgba(49, 112, 110, 0.08);
                    border: 1px solid rgba(49, 112, 110, 0.15);
                }
                .npl-folder-icon { font-size: 14px; flex-shrink: 0; color: var(--text-muted, #5a7d7a); }
                .npl-folder-name {
                    flex: 1; font-size: 12px; font-weight: 600; color: var(--text-dark, #1e3a38);
                    white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
                }
                .npl-folder-item.active .npl-folder-name { color: var(--accent-teal, #31706e); }

                /* Kolom Kanan */
                .npl-modal-col-right {
                    display: flex; flex-direction: column; overflow: hidden;
                    background: #ffffff;
                }
                .npl-modal-songs-header {
                    display: flex; align-items: center; justify-content: space-between;
                    padding: 12px 16px 10px;
                    border-bottom: 1px solid var(--border-light, #e2e8f0);
                    flex-shrink: 0;
                }
                .npl-modal-songs-title {
                    font-size: 14px; font-weight: 700; color: var(--text-dark, #1e3a38);
                }
                .npl-modal-songs-count { font-size: 11px; color: var(--text-muted, #5a7d7a); margin-top: 2px; }

                .npl-add-all-btn {
                    display: flex; align-items: center; gap: 6px;
                    padding: 7px 12px;
                    background: var(--accent-mint, #2fd69e);
                    border: none;
                    border-radius: 8px; color: #1a423f;
                    font-size: 11px; font-weight: 700;
                    font-family: inherit; cursor: pointer;
                    transition: all 0.2s; flex-shrink: 0; white-space: nowrap;
                }
                .npl-add-all-btn:hover:not(:disabled) {
                    background: var(--accent-mint-hover, #34e2a8);
                }
                .npl-add-all-btn:disabled { opacity: 0.5; cursor: not-allowed; }
                .npl-add-all-btn.added {
                    background: rgba(74,222,128,0.1);
                    border: 1px solid rgba(74,222,128,0.2);
                    color: #15803d;
                }

                .npl-modal-song-list {
                    flex: 1; overflow-y: auto; padding: 6px 10px;
                }
                .npl-modal-song-list::-webkit-scrollbar { width: 3px; }
                .npl-modal-song-list::-webkit-scrollbar-thumb { background: #cbd5e1; border-radius: 4px; }

                .npl-modal-song-item {
                    display: flex; align-items: center; gap: 10px;
                    padding: 7px 8px; border-radius: 8px;
                    transition: background 0.15s; margin-bottom: 2px;
                }
                .npl-modal-song-item:hover { background: #f8fafc; }
                .npl-modal-song-num { font-size: 11px; color: var(--text-muted, #5a7d7a); min-width: 18px; text-align: center; flex-shrink: 0; }
                .npl-modal-song-thumb {
                    width: 38px; height: 28px; border-radius: 5px;
                    object-fit: cover; flex-shrink: 0; background: #f1f5f9; border: 1px solid var(--border-light, #e2e8f0);
                }
                .npl-modal-song-info { flex: 1; min-width: 0; }
                .npl-modal-song-title {
                    font-size: 12px; font-weight: 600; color: var(--text-dark, #1e3a38);
                    white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
                }
                .npl-modal-song-artist { font-size: 10px; color: var(--text-muted, #5a7d7a); margin-top: 2px; }

                .npl-modal-add-btn {
                    width: 26px; height: 26px; flex-shrink: 0;
                    display: flex; align-items: center; justify-content: center;
                    background: rgba(49, 112, 110, 0.08);
                    border: none;
                    border-radius: 6px; color: var(--accent-teal, #31706e);
                    cursor: pointer; transition: all 0.2s;
                }
                .npl-modal-add-btn:hover:not(:disabled) {
                    background: rgba(49, 112, 110, 0.15);
                    transform: scale(1.05);
                }
                .npl-modal-add-btn:disabled { cursor: default; }
                .npl-modal-add-btn.added {
                    background: rgba(74,222,128,0.1);
                    border: 1px solid rgba(74,222,128,0.2);
                    color: #15803d;
                }

                .npl-modal-loading {
                    display: flex; justify-content: center;
                    padding: 30px;
                }
                .npl-modal-empty {
                    display: flex; flex-direction: column; align-items: center;
                    justify-content: center; padding: 30px 16px;
                    color: var(--text-muted, #5a7d7a); font-size: 12px; text-align: center; gap: 6px;
                }
                .npl-modal-empty span { font-size: 28px; opacity: 0.5; }
            `}</style>
        </div>
    )
}
