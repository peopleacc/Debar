'use client'
import { useState, useEffect } from 'react'
import { createPortal } from 'react-dom'

type YTTrack = {
    videoId: string
    title: string
    author: string
    thumbnail: string
    duration: string
}

type PlaylistFolder = {
    id: string
    name: string
    created_at: string
}

type PlaylistSong = {
    id: string
    playlist_id: string
    youtube_video_id: string
    title: string
    artist: string
    cover_url: string
    position: number
}

type Props = {
    session: any
    onClose: () => void
    onNameUpdated: (name: string) => void
    initialTab?: 'profile' | 'playlist'
}

export default function ProfileModal({ session, onClose, onNameUpdated, initialTab }: Props) {
    const isGuest = session.user?.id?.startsWith('guest_')

    // ─── Tabs ───
    const [activeTab, setActiveTab] = useState<'profile' | 'playlist'>(initialTab || 'profile')

    // ─── Profile ───
    const [displayName, setDisplayName] = useState(session.user?.name || '')
    const [savingName, setSavingName] = useState(false)
    const [nameMsg, setNameMsg] = useState('')
    const [nameError, setNameError] = useState('')

    // ─── Playlist Folders (kiri) ───
    const [folders, setFolders] = useState<PlaylistFolder[]>([])
    const [loadingFolders, setLoadingFolders] = useState(false)
    const [selectedFolder, setSelectedFolder] = useState<PlaylistFolder | null>(null)
    const [showNewFolder, setShowNewFolder] = useState(false)
    const [newFolderName, setNewFolderName] = useState('')
    const [creatingFolder, setCreatingFolder] = useState(false)
    const [deletingFolderId, setDeletingFolderId] = useState<string | null>(null)

    // ─── Songs (tengah) ───
    const [songs, setSongs] = useState<PlaylistSong[]>([])
    const [loadingSongs, setLoadingSongs] = useState(false)
    const [deletingSongId, setDeletingSongId] = useState<string | null>(null)

    // ─── Search (kanan) ───
    const [searchQuery, setSearchQuery] = useState('')
    const [searchResults, setSearchResults] = useState<YTTrack[]>([])
    const [searching, setSearching] = useState(false)
    const [addingId, setAddingId] = useState<string | null>(null)
    const [addMsg, setAddMsg] = useState('')

    // Load folders saat tab playlist aktif
    useEffect(() => {
        if (activeTab === 'playlist') loadFolders()
    }, [activeTab])

    // Load songs saat folder dipilih
    useEffect(() => {
        if (selectedFolder) loadSongs(selectedFolder.id)
        else setSongs([])
    }, [selectedFolder])

    async function loadFolders() {
        setLoadingFolders(true)
        try {
            const res = await fetch('/api/user-playlists/folders')
            const data = await res.json()
            if (Array.isArray(data)) setFolders(data)
        } catch { }
        setLoadingFolders(false)
    }

    async function loadSongs(playlistId: string) {
        setLoadingSongs(true)
        try {
            const res = await fetch(`/api/user-playlists/songs?playlistId=${playlistId}`)
            const data = await res.json()
            if (Array.isArray(data)) setSongs(data)
        } catch { }
        setLoadingSongs(false)
    }

    async function handleCreateFolder() {
        if (!newFolderName.trim()) return
        setCreatingFolder(true)
        const res = await fetch('/api/user-playlists/folders', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: newFolderName }),
        })
        const data = await res.json()
        if (!res.ok) {
            alert(data.error || 'Gagal membuat playlist')
        } else {
            setFolders(prev => [...prev, data])
            setSelectedFolder(data)
            setNewFolderName('')
            setShowNewFolder(false)
        }
        setCreatingFolder(false)
    }

    async function handleDeleteFolder(folder: PlaylistFolder, e: React.MouseEvent) {
        e.stopPropagation()
        if (!confirm(`Hapus playlist "${folder.name}" dan semua lagunya?`)) return
        setDeletingFolderId(folder.id)
        await fetch('/api/user-playlists/folders', {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id: folder.id }),
        })
        setFolders(prev => prev.filter(f => f.id !== folder.id))
        if (selectedFolder?.id === folder.id) setSelectedFolder(null)
        setDeletingFolderId(null)
    }

    async function handleSearch() {
        if (!searchQuery.trim()) return
        setSearching(true)
        setSearchResults([])
        setAddMsg('')
        try {
            const res = await fetch(`/api/youtube/search?q=${encodeURIComponent(searchQuery)}`)
            const data = await res.json()
            if (Array.isArray(data)) setSearchResults(data)
        } catch { }
        setSearching(false)
    }

    async function handleAddSong(track: YTTrack) {
        if (!selectedFolder) { setAddMsg('⚠️ Pilih playlist dulu!'); return }
        setAddingId(track.videoId)
        setAddMsg('')
        const res = await fetch('/api/user-playlists/songs', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                playlistId: selectedFolder.id,
                youtube_video_id: track.videoId,
                title: track.title,
                artist: track.author,
                cover_url: track.thumbnail,
            }),
        })
        const data = await res.json()
        if (res.status === 409) {
            setAddMsg(`⚠️ "${track.title}" sudah ada.`)
        } else if (!res.ok) {
            setAddMsg(`❌ ${data.error}`)
        } else {
            setAddMsg(`✅ Ditambahkan ke "${selectedFolder.name}"`)
            setSongs(prev => [...prev, data])
        }
        setAddingId(null)
    }

    async function handleDeleteSong(id: string) {
        setDeletingSongId(id)
        await fetch('/api/user-playlists/songs', {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id }),
        })
        setSongs(prev => prev.filter(s => s.id !== id))
        setDeletingSongId(null)
    }

    async function handleSaveName() {
        if (!displayName.trim() || displayName.trim() === session.user?.name) return
        setSavingName(true)
        setNameMsg(''); setNameError('')
        const res = await fetch('/api/profile/update', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: displayName }),
        })
        const data = await res.json()
        if (!res.ok) setNameError(data.error || 'Gagal menyimpan')
        else { setNameMsg('✅ Nama berhasil diperbarui!'); onNameUpdated(data.name) }
        setSavingName(false)
    }

    // ──────────────────────────────────────────────────────────────────────────
    const content = (
        <>
            <style>{`
                /* ── Overlay & Modal ── */
                .pm-overlay {
                    position: fixed; inset: 0;
                    background: rgba(15, 35, 33, 0.5);
                    backdrop-filter: blur(8px);
                    -webkit-backdrop-filter: blur(8px);
                    display: flex; align-items: center; justify-content: center;
                    z-index: 9999; padding: 16px;
                    animation: pmFadeIn 0.2s ease;
                }
                @keyframes pmFadeIn { from{opacity:0} to{opacity:1} }

                .pm-modal {
                    width: 100%; max-width: 950px; height: 600px;
                    background: #ffffff;
                    border: 1px solid var(--border-light, #e2e8f0);
                    border-radius: 16px;
                    box-shadow: 0 20px 50px rgba(15, 35, 33, 0.15);
                    display: flex; flex-direction: column; overflow: hidden;
                    animation: pmScaleIn 0.25s ease;
                }
                @keyframes pmScaleIn {
                    from{opacity:0;transform:scale(0.95) translateY(12px)}
                    to{opacity:1;transform:scale(1) translateY(0)}
                }

                /* ── Header ── */
                .pm-header {
                    background-color: var(--accent-teal, #31706e);
                    display: flex; align-items: center; justify-content: space-between;
                    padding: 20px 24px;
                    flex-shrink: 0;
                }
                .pm-header-info { display: flex; align-items: center; gap: 14px; }
                .pm-avatar {
                    width: 48px; height: 48px; border-radius: 50%; object-fit: cover;
                    border: 2px solid var(--accent-mint, #2fd69e);
                }
                .pm-header-name { font-size: 18px; font-weight: 700; color: #fff; }
                .pm-header-email { font-size: 12px; color: rgba(255, 255, 255, 0.7); margin-top: 2px; }
                .pm-close {
                    width: 32px; height: 32px; display: flex; align-items: center;
                    justify-content: center; background: rgba(255, 255, 255, 0.15);
                    border: none; border-radius: 50%; color: #ffffff;
                    cursor: pointer; transition: all 0.2s;
                }
                .pm-close:hover { background: rgba(255, 255, 255, 0.25); }

                /* ── Tabs Bar ── */
                .pm-tabs-bar {
                    display: flex; padding: 0 24px; gap: 4px;
                    flex-shrink: 0;
                    transition: background-color 0.2s, border-color 0.2s;
                }
                .pm-tabs-bar.theme-profile {
                    background-color: #ffffff;
                    border-bottom: 1px solid var(--border-light, #e2e8f0);
                }
                .pm-tabs-bar.theme-playlist {
                    background-color: var(--accent-teal, #31706e);
                    border-bottom: 1px solid rgba(255, 255, 255, 0.1);
                }

                .pm-tab {
                    display: flex; align-items: center; gap: 8px;
                    padding: 14px 20px; background: none; border: none;
                    border-bottom: 2px solid transparent; 
                    font-size: 13px; font-weight: 600; font-family: inherit;
                    cursor: pointer; transition: all 0.2s; margin-bottom: -1px;
                }
                .pm-tabs-bar.theme-profile .pm-tab {
                    color: var(--text-muted, #5a7d7a);
                }
                .pm-tabs-bar.theme-profile .pm-tab:hover {
                    color: var(--text-dark, #1e3a38);
                }
                .pm-tabs-bar.theme-profile .pm-tab.active {
                    color: var(--text-dark, #1e3a38);
                    border-bottom-color: var(--accent-mint, #2fd69e);
                }

                .pm-tabs-bar.theme-playlist .pm-tab {
                    color: rgba(255, 255, 255, 0.6);
                }
                .pm-tabs-bar.theme-playlist .pm-tab:hover {
                    color: #ffffff;
                }
                .pm-tabs-bar.theme-playlist .pm-tab.active {
                    color: #ffffff;
                    border-bottom-color: var(--accent-mint, #2fd69e);
                }

                /* ── Content ── */
                .pm-content { flex: 1; overflow: hidden; display: flex; flex-direction: column; background: #ffffff; }

                /* ── Profile Tab ── */
                .pm-profile-body {
                    padding: 40px; overflow-y: auto; height: 100%; box-sizing: border-box;
                    display: flex; flex-direction: column; justify-content: space-between;
                }
                .pm-profile-form {
                    display: flex; flex-direction: column; gap: 8px;
                    max-width: 540px;
                }
                .pm-label {
                    display: block; font-size: 11px; font-weight: 700; color: var(--text-muted, #5a7d7a);
                    text-transform: uppercase; letter-spacing: 0.8px; margin-bottom: 4px;
                }
                .pm-input {
                    width: 100%; box-sizing: border-box; padding: 14px 18px;
                    background: #ffffff; border: 1.5px solid var(--border-light, #e2e8f0);
                    border-radius: 8px; color: var(--text-dark, #1e3a38); font-size: 14px;
                    font-family: inherit; outline: none;
                    transition: border-color 0.2s, box-shadow 0.2s;
                }
                .pm-input:focus {
                    border-color: var(--text-muted, #5a7d7a);
                    box-shadow: 0 0 0 3px rgba(90, 125, 122, 0.1);
                }
                .pm-input::placeholder { color: #cbd5e1; }
                .pm-input-hint { font-size: 11px; color: var(--text-muted, #5a7d7a); margin-top: 4px; text-align: right; }
                .pm-save-btn {
                    display: inline-flex; align-items: center; justify-content: center; gap: 8px;
                    margin-top: 16px; padding: 12px 28px;
                    background: var(--accent-mint, #2fd69e);
                    color: #1a423f; border: none; border-radius: 8px;
                    font-size: 14px; font-weight: 700; font-family: inherit;
                    cursor: pointer; transition: all 0.2s;
                    align-self: flex-start;
                }
                .pm-save-btn:hover:not(:disabled) {
                    background: var(--accent-mint-hover, #34e2a8);
                    transform: translateY(-1px);
                    box-shadow: 0 4px 12px rgba(47, 214, 158, 0.3);
                }
                .pm-save-btn:disabled { opacity: 0.4; cursor: not-allowed; }
                .pm-success-msg { font-size: 13px; color: #10b981; margin-top: 10px; }
                .pm-error-msg { font-size: 13px; color: #ef4444; margin-top: 10px; }
                .pm-guest-notice {
                    display: flex; gap: 16px; padding: 20px;
                    background: #f8fafc; border: 1px solid var(--border-light, #e2e8f0);
                    border-radius: 12px; max-width: 540px;
                }
                .pm-guest-title { font-size: 15px; font-weight: 700; color: var(--text-dark, #1e3a38); }
                .pm-guest-desc { font-size: 13px; color: var(--text-muted, #5a7d7a); margin-top: 6px; line-height: 1.5; }

                .pm-profile-footer {
                    font-size: 11px; color: var(--text-muted, #5a7d7a);
                    opacity: 0.7; padding-top: 20px;
                }

                /* ── Playlist Layout ── */
                .pm-playlist-layout {
                    display: grid;
                    grid-template-columns: 240px 1fr 280px;
                    height: 100%;
                    overflow: hidden;
                }

                /* ── Left Column: Playlist folders ── */
                .pm-col-left {
                    background: #f8fafc;
                    border-right: 1px solid var(--border-light, #e2e8f0);
                    display: flex; flex-direction: column; overflow: hidden;
                    padding: 20px;
                }
                .pm-col-left-header {
                    display: flex; flex-direction: column; gap: 12px; margin-bottom: 16px;
                    flex-shrink: 0;
                }
                .pm-col-title {
                    font-size: 11px; font-weight: 700; color: var(--text-muted, #5a7d7a);
                    text-transform: uppercase; letter-spacing: 0.8px;
                }
                .pm-add-folder-btn {
                    display: flex; align-items: center; justify-content: center; gap: 8px; width: 100%;
                    padding: 10px;
                    background: var(--accent-teal, #31706e); border: none;
                    border-radius: 8px; color: #ffffff; font-size: 12px; font-weight: 700;
                    font-family: inherit; cursor: pointer; transition: all 0.2s;
                }
                .pm-add-folder-btn:hover { background: #245452; }

                .pm-new-folder-form {
                    padding: 12px; background: #ffffff; border: 1px solid var(--border-light, #e2e8f0);
                    border-radius: 8px; margin-bottom: 12px; flex-shrink: 0;
                    box-shadow: 0 4px 6px rgba(0,0,0,0.02);
                }
                .pm-new-folder-input {
                    width: 100%; box-sizing: border-box; padding: 8px 10px;
                    background: #ffffff; border: 1px solid var(--border-light, #e2e8f0);
                    border-radius: 6px; color: var(--text-dark, #1e3a38); font-size: 12px;
                    font-family: inherit; outline: none; margin-bottom: 8px;
                }
                .pm-new-folder-input:focus { border-color: var(--text-muted, #5a7d7a); }
                .pm-new-folder-actions { display: flex; gap: 6px; }
                .pm-btn-sm {
                    flex: 1; padding: 6px 0; border: none; border-radius: 6px;
                    font-size: 11px; font-weight: 600; font-family: inherit; cursor: pointer; transition: all 0.2s;
                }
                .pm-btn-confirm { background: var(--accent-teal, #31706e); color: #fff; }
                .pm-btn-confirm:hover:not(:disabled) { background: #245452; }
                .pm-btn-confirm:disabled { opacity: 0.5; }
                .pm-btn-cancel { background: #f1f5f9; color: var(--text-dark, #1e3a38); border: 1px solid var(--border-light, #e2e8f0); }
                .pm-btn-cancel:hover { background: #e2e8f0; }

                .pm-folder-list { flex: 1; overflow-y: auto; display: flex; flex-direction: column; gap: 2px; }
                .pm-folder-empty {
                    padding: 32px 12px; text-align: center; color: var(--text-muted, #5a7d7a);
                    font-size: 12px; line-height: 1.6;
                    display: flex; flex-direction: column; align-items: center; gap: 10px;
                }
                .pm-folder-empty-icon {
                    width: 40px; height: 40px; border-radius: 8px; background: #e2e8f0;
                    display: flex; align-items: center; justify-content: center; color: var(--text-muted, #5a7d7a);
                    font-size: 18px;
                }
                .pm-folder-item {
                    display: flex; align-items: center; gap: 8px;
                    padding: 10px 12px; border-radius: 8px; cursor: pointer;
                    transition: all 0.15s; position: relative;
                }
                .pm-folder-item:hover { background: rgba(0, 0, 0, 0.03); }
                .pm-folder-item.active { background: rgba(49, 112, 110, 0.08); }
                .pm-folder-icon { font-size: 14px; flex-shrink: 0; color: var(--text-muted, #5a7d7a); }
                .pm-folder-item.active .pm-folder-icon { color: var(--accent-teal, #31706e); }
                .pm-folder-name {
                    font-size: 13px; font-weight: 600; color: var(--text-dark, #1e3a38);
                    flex: 1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
                }
                .pm-folder-item.active .pm-folder-name { color: var(--accent-teal, #31706e); }
                .pm-folder-del {
                    width: 24px; height: 24px; border: none; background: none;
                    color: var(--text-muted, #5a7d7a); cursor: pointer; border-radius: 6px;
                    display: flex; align-items: center; justify-content: center;
                    opacity: 0; transition: all 0.15s; flex-shrink: 0;
                }
                .pm-folder-item:hover .pm-folder-del { opacity: 1; }
                .pm-folder-del:hover { color: #ef4444; background: rgba(239, 68, 68, 0.08); }

                /* ── Middle Column: Songs list ── */
                .pm-col-mid {
                    background: #ffffff;
                    border-right: 1px solid var(--border-light, #e2e8f0);
                    display: flex; flex-direction: column; overflow: hidden;
                    padding: 20px;
                }
                .pm-col-mid-header {
                    border-bottom: 1px solid var(--border-light, #e2e8f0);
                    padding-bottom: 14px; margin-bottom: 16px;
                    flex-shrink: 0;
                }
                .pm-col-playlist-name {
                    font-size: 16px; font-weight: 700; color: var(--text-dark, #1e3a38);
                    white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
                }
                .pm-col-playlist-count { font-size: 12px; color: var(--text-muted, #5a7d7a); margin-top: 4px; }
                .pm-song-list { flex: 1; overflow-y: auto; display: flex; flex-direction: column; gap: 4px; }
                .pm-song-empty {
                    display: flex; flex-direction: column; align-items: center;
                    justify-content: center; height: 100%; gap: 12px;
                    color: var(--text-muted, #5a7d7a); font-size: 13px; text-align: center; padding: 20px;
                }
                .pm-song-empty-icon { font-size: 48px; color: #cbd5e1; }
                .pm-no-folder {
                    display: flex; flex-direction: column; align-items: center;
                    justify-content: center; height: 100%; gap: 16px;
                    color: var(--text-muted, #5a7d7a); font-size: 13px; text-align: center; padding: 20px;
                }
                .pm-no-folder-arrow {
                    font-size: 32px; color: var(--accent-teal, #31706e);
                    animation: pmArrowPulse 1.5s ease-in-out infinite;
                }
                @keyframes pmArrowPulse {
                    0%, 100% { transform: translateX(0); }
                    50% { transform: translateX(-6px); }
                }
                .pm-song-item {
                    display: flex; align-items: center; gap: 12px;
                    padding: 10px; border-radius: 8px; transition: background 0.15s;
                    border: 1px solid transparent;
                }
                .pm-song-item:hover { background: #f8fafc; border-color: var(--border-light, #e2e8f0); }
                .pm-song-num { width: 18px; text-align: right; font-size: 11px; color: var(--text-muted, #5a7d7a); flex-shrink: 0; }
                .pm-song-thumb {
                    width: 48px; height: 36px; border-radius: 6px; object-fit: cover;
                    flex-shrink: 0; background: #f1f5f9; border: 1px solid var(--border-light, #e2e8f0);
                }
                .pm-song-info { flex: 1; min-width: 0; }
                .pm-song-title {
                    font-size: 13px; font-weight: 600; color: var(--text-dark, #1e3a38);
                    white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
                }
                .pm-song-artist { font-size: 11px; color: var(--text-muted, #5a7d7a); margin-top: 2px; }
                .pm-song-del {
                    width: 28px; height: 28px; flex-shrink: 0; display: flex;
                    align-items: center; justify-content: center;
                    background: transparent; border: none;
                    border-radius: 6px; color: var(--text-muted, #5a7d7a); cursor: pointer;
                    transition: all 0.15s; opacity: 0;
                }
                .pm-song-item:hover .pm-song-del { opacity: 1; }
                .pm-song-del:hover { background: rgba(239, 68, 68, 0.08); color: #ef4444; }
                .pm-song-del:disabled { opacity: 0.5; }

                /* ── Right Column: Youtube Search ── */
                .pm-col-right {
                    background: #ffffff;
                    display: flex; flex-direction: column; overflow: hidden;
                    padding: 20px;
                }
                .pm-col-right-header {
                    margin-bottom: 16px;
                    flex-shrink: 0;
                }
                .pm-search-row { display: flex; align-items: center; position: relative; margin-top: 12px; }
                .pm-search-row svg {
                    position: absolute; left: 12px; color: var(--text-muted, #5a7d7a); pointer-events: none;
                }
                .pm-search-input {
                    width: 100%; padding: 10px 14px 10px 38px; background: #ffffff;
                    border: 1px solid var(--border-light, #e2e8f0); border-radius: 8px;
                    color: var(--text-dark, #1e3a38); font-size: 13px; font-family: inherit; outline: none;
                    transition: border-color 0.2s, box-shadow 0.2s;
                }
                .pm-search-input:focus { border-color: var(--text-muted, #5a7d7a); box-shadow: 0 0 0 3px rgba(90, 125, 122, 0.1); }
                .pm-search-input::placeholder { color: #cbd5e1; }

                .pm-add-msg {
                    font-size: 11px; margin-top: 8px; padding: 4px 8px;
                    border-radius: 6px; background: #f8fafc;
                    color: var(--accent-teal, #31706e); line-height: 1.4;
                    border: 1px solid var(--border-light, #e2e8f0);
                }
                .pm-add-msg.warn { color: #ef4444; background: #fef2f2; border-color: #fee2e2; }

                .pm-result-list {
                    flex: 1; overflow-y: auto; display: flex; flex-direction: column; gap: 4px;
                }
                .pm-result-empty {
                    border: 2px dashed var(--border-light, #e2e8f0); border-radius: 12px;
                    padding: 32px 16px; text-align: center; color: var(--text-muted, #5a7d7a);
                    font-size: 12px; line-height: 1.6;
                    display: flex; flex-direction: column; align-items: center; gap: 12px;
                    margin-top: 8px;
                }
                .pm-result-empty-icon {
                    width: 48px; height: 48px; border-radius: 50%; background: #f1f5f9;
                    display: flex; align-items: center; justify-content: center; color: var(--text-muted, #5a7d7a);
                    font-size: 20px;
                }
                .pm-result-placeholder-card {
                    height: 52px; background: #f8fafc; border: 1.5px solid #f1f5f9; border-radius: 8px;
                    margin-top: 8px; opacity: 0.8;
                }
                .pm-result-item {
                    display: flex; align-items: center; gap: 10px;
                    padding: 8px; border-radius: 8px; transition: background 0.15s;
                    border: 1px solid transparent;
                }
                .pm-result-item:hover { background: #f8fafc; border-color: var(--border-light, #e2e8f0); }
                .pm-result-thumb {
                    width: 48px; height: 36px; border-radius: 6px; object-fit: cover;
                    flex-shrink: 0; background: #f1f5f9; border: 1px solid var(--border-light, #e2e8f0);
                }
                .pm-result-info { flex: 1; min-width: 0; }
                .pm-result-title {
                    font-size: 12px; font-weight: 600; color: var(--text-dark, #1e3a38);
                    white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
                }
                .pm-result-meta { font-size: 10px; color: var(--text-muted, #5a7d7a); margin-top: 2px; }
                .pm-result-add {
                    width: 26px; height: 26px; flex-shrink: 0; display: flex;
                    align-items: center; justify-content: center;
                    background: rgba(49, 112, 110, 0.08); border: none;
                    border-radius: 6px; color: var(--accent-teal, #31706e); font-size: 16px; font-weight: 700;
                    cursor: pointer; transition: all 0.2s;
                }
                .pm-result-add:hover:not(:disabled) { background: rgba(49, 112, 110, 0.15); transform: scale(1.05); }
                .pm-result-add:disabled { opacity: 0.4; }

                /* ── Modal Footer ── */
                .pm-footer-bar {
                    background-color: #f1f5f9;
                    border-top: 1px solid var(--border-light, #e2e8f0);
                    padding: 12px 20px;
                    display: flex; align-items: center;
                    font-size: 11px; color: var(--text-muted, #5a7d7a);
                    font-weight: 600; flex-shrink: 0;
                }
                .pm-status-dot {
                    width: 6px; height: 6px; border-radius: 50%;
                    background-color: var(--accent-mint, #2fd69e);
                    margin-right: 8px;
                    display: inline-block;
                }

                /* ── Spinner ── */
                .pm-spinner {
                    display: inline-block; width: 14px; height: 14px;
                    border: 2px solid rgba(49, 112, 110, 0.2); border-top-color: var(--accent-teal, #31706e);
                    border-radius: 50%; animation: pmSpin 0.7s linear infinite; flex-shrink: 0;
                }
                @keyframes pmSpin { to { transform: rotate(360deg); } }

                /* ── Scrollbar ── */
                .pm-folder-list::-webkit-scrollbar,
                .pm-song-list::-webkit-scrollbar,
                .pm-result-list::-webkit-scrollbar { width: 5px; }
                .pm-folder-list::-webkit-scrollbar-track,
                .pm-song-list::-webkit-scrollbar-track,
                .pm-result-list::-webkit-scrollbar-track { background: transparent; }
                .pm-folder-list::-webkit-scrollbar-thumb,
                .pm-song-list::-webkit-scrollbar-thumb,
                .pm-result-list::-webkit-scrollbar-thumb { background: #cbd5e1; border-radius: 4px; }
            `}</style>

            <div className="pm-overlay" onClick={onClose}>
                <div className="pm-modal" onClick={e => e.stopPropagation()}>

                    {/* ── Header ── */}
                    <div className="pm-header">
                        <div className="pm-header-info">
                            <img
                                src={session.user?.image || `https://ui-avatars.com/api/?name=${encodeURIComponent(session.user?.name || 'U')}&background=31706e&color=fff`}
                                alt="" className="pm-avatar"
                            />
                            <div>
                                <p className="pm-header-name">{session.user?.name}</p>
                                <p className="pm-header-email">{session.user?.email}</p>
                            </div>
                        </div>
                        <button className="pm-close" onClick={onClose} title="Tutup">
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
                            </svg>
                        </button>
                    </div>

                    {/* ── Tabs Bar ── */}
                    <div className={`pm-tabs-bar theme-${activeTab}`}>
                        <button
                            className={`pm-tab ${activeTab === 'profile' ? 'active' : ''}`}
                            onClick={() => setActiveTab('profile')}
                        >
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" />
                            </svg>
                            Profil
                        </button>
                        <button
                            className={`pm-tab ${activeTab === 'playlist' ? 'active' : ''}`}
                            onClick={() => setActiveTab('playlist')}
                        >
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M9 18V5l12-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="18" cy="16" r="3" />
                            </svg>
                            My Playlist
                            {folders.length > 0 && (
                                <span style={{
                                    fontSize: 10,
                                    background: activeTab === 'playlist' ? 'rgba(255,255,255,0.15)' : 'rgba(49,112,110,0.1)',
                                    color: activeTab === 'playlist' ? '#ffffff' : 'var(--accent-teal, #31706e)',
                                    padding: '1px 6px',
                                    borderRadius: 100,
                                    fontWeight: 700,
                                    marginLeft: 6
                                }}>
                                    {folders.length}
                                </span>
                            )}
                        </button>
                    </div>

                    {/* ── Content ── */}
                    <div className="pm-content">

                        {/* ════ TAB: PROFILE ════ */}
                        {activeTab === 'profile' && (
                            <div className="pm-profile-body">
                                <div className="pm-profile-form">
                                    {isGuest ? (
                                        <div className="pm-guest-notice">
                                            <span style={{ fontSize: 22 }}>👤</span>
                                            <div>
                                                <p className="pm-guest-title">Mode Tamu</p>
                                                <p className="pm-guest-desc">Login dengan Google untuk mengubah profil dan menyimpan playlist pribadi.</p>
                                            </div>
                                        </div>
                                    ) : (
                                        <>
                                            <label className="pm-label">Nama Tampilan</label>
                                            <input
                                                type="text" className="pm-input"
                                                value={displayName}
                                                onChange={e => { setDisplayName(e.target.value); setNameMsg(''); setNameError('') }}
                                                maxLength={40} placeholder="Nama kamu..."
                                                onKeyDown={e => e.key === 'Enter' && handleSaveName()}
                                            />
                                            <p className="pm-input-hint">{displayName.trim().length}/40 karakter</p>
                                            {nameMsg && <p className="pm-success-msg">{nameMsg}</p>}
                                            {nameError && <p className="pm-error-msg">{nameError}</p>}
                                            <button
                                                className="pm-save-btn" onClick={handleSaveName}
                                                disabled={savingName || !displayName.trim() || displayName.trim() === session.user?.name}
                                            >
                                                {savingName ? (
                                                    <><span className="pm-spinner" style={{ borderTopColor: '#1a423f', borderColor: 'rgba(26,66,63,0.2)' }} /> Menyimpan...</>
                                                ) : (
                                                    <>
                                                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                                            <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" />
                                                            <polyline points="17 21 17 13 7 13 7 21" />
                                                            <polyline points="7 3 7 8 15 8" />
                                                        </svg>
                                                        Simpan Nama
                                                    </>
                                                )}
                                            </button>
                                        </>
                                    )}
                                </div>
                                <div className="pm-profile-footer">
                                    Akun ini dikelola secara profesional melalui platform Debar Music.
                                </div>
                            </div>
                        )}

                        {/* ════ TAB: MY PLAYPLAYLIST (3 kolom) ════ */}
                        {activeTab === 'playlist' && (
                            <div className="pm-playlist-layout">

                                {/* ── KOLOM KIRI: Daftar Playlist ── */}
                                <div className="pm-col-left">
                                    <div className="pm-col-left-header">
                                        <p className="pm-col-title">My Playlist</p>
                                        <button className="pm-add-folder-btn" onClick={() => { setShowNewFolder(true); setNewFolderName('') }}>
                                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                                                <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
                                            </svg>
                                            Add Playlist
                                        </button>
                                    </div>

                                    {/* Form nama playlist baru */}
                                    {showNewFolder && (
                                        <div className="pm-new-folder-form">
                                            <input
                                                className="pm-new-folder-input"
                                                value={newFolderName}
                                                onChange={e => setNewFolderName(e.target.value)}
                                                onKeyDown={e => e.key === 'Enter' && handleCreateFolder()}
                                                placeholder="Nama playlist..."
                                                autoFocus maxLength={60}
                                            />
                                            <div className="pm-new-folder-actions">
                                                <button className="pm-btn-sm pm-btn-confirm" onClick={handleCreateFolder} disabled={creatingFolder || !newFolderName.trim()}>
                                                    {creatingFolder ? '...' : 'Buat'}
                                                </button>
                                                <button className="pm-btn-sm pm-btn-cancel" onClick={() => setShowNewFolder(false)}>Batal</button>
                                            </div>
                                        </div>
                                    )}

                                    <div className="pm-folder-list">
                                        {loadingFolders ? (
                                            <div style={{ padding: '20px', textAlign: 'center' }}><span className="pm-spinner" /></div>
                                        ) : folders.length === 0 ? (
                                            <div className="pm-folder-empty">
                                                <div className="pm-folder-empty-icon">
                                                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                                        <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
                                                        <line x1="12" y1="11" x2="12" y2="17" />
                                                        <line x1="9" y1="14" x2="15" y2="14" />
                                                    </svg>
                                                </div>
                                                <p>Belum ada playlist.<br /><span style={{ opacity: 0.6, fontSize: '11px' }}>Klik "Add Playlist" untuk mulai.</span></p>
                                            </div>
                                        ) : (
                                            folders.map(folder => (
                                                <div
                                                    key={folder.id}
                                                    className={`pm-folder-item ${selectedFolder?.id === folder.id ? 'active' : ''}`}
                                                    onClick={() => setSelectedFolder(folder)}
                                                >
                                                    <span className="pm-folder-icon">🎵</span>
                                                    <span className="pm-folder-name">{folder.name}</span>
                                                    <button
                                                        className="pm-folder-del"
                                                        onClick={e => handleDeleteFolder(folder, e)}
                                                        disabled={deletingFolderId === folder.id}
                                                        title="Hapus playlist"
                                                    >
                                                        {deletingFolderId === folder.id ? '...' : (
                                                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                                                <polyline points="3 6 5 6 21 6" /><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                                                            </svg>
                                                        )}
                                                    </button>
                                                </div>
                                            ))
                                        )}
                                    </div>
                                </div>

                                {/* ── KOLOM TENGAH: List Lagu ── */}
                                <div className="pm-col-mid">
                                    <div className="pm-col-mid-header">
                                        <p className="pm-col-playlist-name">
                                            {selectedFolder ? selectedFolder.name : 'List lagu di dalam playlist'}
                                        </p>
                                        <p className="pm-col-playlist-count">
                                            {selectedFolder ? `${songs.length} lagu` : 'Pilih playlist terlebih dahulu'}
                                        </p>
                                    </div>

                                    <div className="pm-song-list">
                                        {!selectedFolder ? (
                                            <div className="pm-no-folder">
                                                <div className="pm-no-folder-arrow">
                                                    <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                                        <line x1="19" y1="12" x2="5" y2="12" />
                                                        <polyline points="12 19 5 12 12 5" />
                                                    </svg>
                                                </div>
                                                <p style={{ fontWeight: 700, color: 'var(--text-dark, #1e3a38)', marginTop: 8 }}>Pilih playlist di sebelah kiri</p>
                                                <p style={{ fontSize: 11, color: 'var(--text-muted, #5a7d7a)', marginTop: 4 }}>Kelola track favoritmu dalam satu wadah yang terorganisir.</p>
                                            </div>
                                        ) : loadingSongs ? (
                                            <div style={{ display: 'flex', justifyContent: 'center', paddingTop: 40 }}>
                                                <span className="pm-spinner" />
                                            </div>
                                        ) : songs.length === 0 ? (
                                            <div className="pm-song-empty">
                                                <span className="pm-song-empty-icon">🎵</span>
                                                <p>Belum ada lagu.<br />Cari dan tambahkan dari panel kanan!</p>
                                            </div>
                                        ) : (
                                            songs.map((song, idx) => (
                                                <div key={song.id} className="pm-song-item">
                                                    <span className="pm-song-num">{idx + 1}</span>
                                                    <img src={song.cover_url} alt="" className="pm-song-thumb" />
                                                    <div className="pm-song-info">
                                                        <p className="pm-song-title">{song.title}</p>
                                                        <p className="pm-song-artist">{song.artist}</p>
                                                    </div>
                                                    <button
                                                        className="pm-song-del"
                                                        onClick={() => handleDeleteSong(song.id)}
                                                        disabled={deletingSongId === song.id}
                                                        title="Hapus lagu"
                                                    >
                                                        {deletingSongId === song.id ? <span className="pm-spinner" /> : (
                                                            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                                                <polyline points="3 6 5 6 21 6" /><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" /><path d="M10 11v6" /><path d="M14 11v6" />
                                                            </svg>
                                                        )}
                                                    </button>
                                                </div>
                                            ))
                                        )}
                                    </div>
                                </div>

                                {/* ── KOLOM KANAN: Search YouTube ── */}
                                <div className="pm-col-right">
                                    <div className="pm-col-right-header">
                                        <p className="pm-col-title">Search list</p>
                                        <div className="pm-search-row">
                                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                                <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
                                            </svg>
                                            <input
                                                type="text"
                                                className="pm-search-input"
                                                value={searchQuery}
                                                onChange={e => setSearchQuery(e.target.value)}
                                                onKeyDown={e => e.key === 'Enter' && handleSearch()}
                                                placeholder="Cari lagu..."
                                            />
                                        </div>
                                        {addMsg && <p className={`pm-add-msg ${addMsg.startsWith('✅') ? '' : 'warn'}`}>{addMsg}</p>}
                                    </div>

                                    <div className="pm-result-list">
                                        {searchResults.length === 0 ? (
                                            <>
                                                <div className="pm-result-empty">
                                                    {searching ? <span className="pm-spinner" /> : (
                                                        <>
                                                            <div className="pm-result-empty-icon">
                                                                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                                                    <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
                                                                </svg>
                                                            </div>
                                                            <p>Ketik nama lagu dan tekan Enter untuk mencari.</p>
                                                        </>
                                                    )}
                                                </div>
                                                {!searching && (
                                                    <>
                                                        <div className="pm-result-placeholder-card" />
                                                        <div className="pm-result-placeholder-card" />
                                                    </>
                                                )}
                                            </>
                                        ) : (
                                            searchResults.map(track => (
                                                <div key={track.videoId} className="pm-result-item">
                                                    <img src={track.thumbnail} alt="" className="pm-result-thumb" />
                                                    <div className="pm-result-info">
                                                        <p className="pm-result-title">{track.title}</p>
                                                        <p className="pm-result-meta">{track.author} · {track.duration}</p>
                                                    </div>
                                                    <button
                                                        className="pm-result-add"
                                                        onClick={() => handleAddSong(track)}
                                                        disabled={addingId === track.videoId || !selectedFolder}
                                                        title={selectedFolder ? 'Tambah ke playlist' : 'Pilih playlist dulu'}
                                                    >
                                                        {addingId === track.videoId ? <span className="pm-spinner" /> : '+'}
                                                    </button>
                                                </div>
                                            ))
                                        )}
                                    </div>
                                </div>

                            </div>
                        )}
                    </div>

                    {/* ── Footer Bar ── */}
                    {activeTab === 'playlist' && (
                        <div className="pm-footer-bar">
                            <span className="pm-status-dot" />
                            Connected to Debar Music Platform
                        </div>
                    )}

                </div>
            </div>
        </>
    )

    if (typeof window === 'undefined') return null
    return createPortal(content, document.body)
}
