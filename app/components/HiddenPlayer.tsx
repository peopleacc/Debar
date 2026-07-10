'use client'
import { useEffect, useRef, useCallback } from 'react'
import YouTube, { YouTubePlayer } from 'react-youtube'
import { useRoomStore } from '@/store/roomStore'
import { supabase } from '@/lib/supabase'

type Props = {
    isHost: boolean
    roomId: string
    gameModeActive: boolean
}

export default function HiddenPlayer({ isHost, roomId, gameModeActive }: Props) {
    const playerRef = useRef<YouTubePlayer | null>(null)
    const {
        currentTrack, isPlaying, currentTimestamp,
        setCurrentTrack, setIsPlaying,
        isLocalMuted, seekRequest, clearSeekRequest,
        setDuration, setCurrentTimestamp, duration,
        playlistVideoIds, playlistIndex, playlistStarted,
        setPlaylistIndex, setPlaylistVideoIds, setPlaylistStarted
    } = useRoomStore()

    // =============================================
    // KUNCI UTAMA: Simpan semua state ke dalam Ref
    // supaya event handler YouTube SELALU membaca
    // nilai TERBARU tanpa masalah stale closure.
    // =============================================
    const playlistVideoIdsRef = useRef(playlistVideoIds)
    const playlistIndexRef = useRef(playlistIndex)
    const isPlayingRef = useRef(isPlaying)
    const isHostRef = useRef(isHost)
    const playlistStartedRef = useRef(playlistStarted)
    const gameModeActiveRef = useRef(gameModeActive)
    const lastIndexRef = useRef(-1)

    useEffect(() => { playlistVideoIdsRef.current = playlistVideoIds }, [playlistVideoIds])
    useEffect(() => { playlistIndexRef.current = playlistIndex }, [playlistIndex])
    useEffect(() => { isPlayingRef.current = isPlaying }, [isPlaying])
    useEffect(() => { isHostRef.current = isHost }, [isHost])
    useEffect(() => { playlistStartedRef.current = playlistStarted }, [playlistStarted])
    useEffect(() => { gameModeActiveRef.current = gameModeActive }, [gameModeActive])

    // Handle local mute
    useEffect(() => {
        if (!playerRef.current) return
        if (isLocalMuted) {
            playerRef.current.mute()
        } else {
            playerRef.current.unMute()
        }
    }, [isLocalMuted])

    // Handle seek request dari Host (slider)
    useEffect(() => {
        if (seekRequest !== null && playerRef.current) {
            playerRef.current.seekTo(seekRequest, true)
            clearSeekRequest()
        }
    }, [seekRequest, clearSeekRequest])

    // Poll current time setiap 1 detik untuk update progress bar
    useEffect(() => {
        if (!isHost) return
        const interval = setInterval(() => {
            if (!playerRef.current) return
            try {
                const ts = playerRef.current.getCurrentTime()
                if (ts !== undefined && !isNaN(ts)) setCurrentTimestamp(Math.floor(ts))
                const dur = playerRef.current.getDuration()
                if (dur > 0 && !isNaN(dur)) setDuration(Math.floor(dur))
            } catch { }
        }, 1000)
        return () => clearInterval(interval)
    }, [isHost, setCurrentTimestamp, setDuration])

    // Host: kirim timestamp ke Supabase tiap 5 detik via API
    useEffect(() => {
        if (!isHost) return
        const interval = setInterval(async () => {
            if (!playerRef.current) return
            try {
                const ts = playerRef.current.getCurrentTime()
                if (ts === undefined || isNaN(ts)) return
                await fetch('/api/rooms/update-timestamp', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        roomId,
                        currentTimestamp: Math.floor(ts),
                        videoId: playlistVideoIdsRef.current[playlistIndexRef.current]
                    }),
                })
            } catch (err) {
                console.error('Gagal update timestamp:', err)
            }
        }, 5000)
        return () => clearInterval(interval)
    }, [isHost, roomId])

    // Listener: sync jika gap > 3 detik
    useEffect(() => {
        if (isHost || !playerRef.current) return
        try {
            const ts = playerRef.current.getCurrentTime()
            if (Math.abs(ts - currentTimestamp) > 3) {
                playerRef.current?.seekTo(currentTimestamp, true)
            }
        } catch { }
    }, [currentTimestamp, isHost])

    // Play/pause saat isPlaying berubah
    useEffect(() => {
        if (!playerRef.current) return
        try {
            const iframe = playerRef.current.getIframe()
            if (!iframe) return

            if (isPlaying) {
                playerRef.current.playVideo()
            } else {
                playerRef.current.pauseVideo()
            }
        } catch (err) {
            console.warn('YouTube player not ready:', err)
        }
    }, [isPlaying])

    // ==========================================
    // EFEK UTAMA: Load playlist saat playlistVideoIds berubah
    // ==========================================
    useEffect(() => {
        if (!playerRef.current || playlistVideoIds.length === 0) return
        if (gameModeActive) return // JANGAN load playlist utama jika sedang Game Mode!

        // Load playlist bawaan YouTube
        playerRef.current.loadPlaylist({
            playlist: playlistVideoIds,
            index: playlistIndex,
            startSeconds: currentTimestamp > 0 ? currentTimestamp : 0,
        })
        lastIndexRef.current = playlistIndex
    }, [playlistVideoIds, gameModeActive]) // Re-run when playlist changes or when game mode changes

    useEffect(() => {
        if (isHost || !playerRef.current || playlistVideoIds.length === 0) return
        if (gameModeActive) return // JANGAN sync playlist jika sedang Game Mode!
        if (playlistIndex !== lastIndexRef.current) {
            try {
                playerRef.current.playVideoAt(playlistIndex)
                lastIndexRef.current = playlistIndex
            } catch { }
        }
    }, [playlistIndex, isHost, playlistVideoIds, gameModeActive])

    // ==========================================
    // Handle UI skip buttons (Next/Prev) dari PlayerControls
    // ==========================================
    useEffect(() => {
        const handleNext = () => {
            if (isHostRef.current && playerRef.current) {
                const ids = playlistVideoIdsRef.current
                const idx = playlistIndexRef.current
                if (idx < ids.length - 1) {
                    playerRef.current.playVideoAt(idx + 1)
                }
            }
        }
        const handlePrev = () => {
            if (isHostRef.current && playerRef.current) {
                const idx = playlistIndexRef.current
                if (idx > 0) {
                    playerRef.current.playVideoAt(idx - 1)
                }
            }
        }
        window.addEventListener('player-next', handleNext)
        window.addEventListener('player-prev', handlePrev)
        return () => {
            window.removeEventListener('player-next', handleNext)
            window.removeEventListener('player-prev', handlePrev)
        }
    }, [])

    // ==========================================
    // Handle playlist ended: load next batch
    // ==========================================
    const handlePlaylistEnded = useCallback(async () => {
        if (!isHostRef.current) return

        try {
            const res = await fetch('/api/playlist/start', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ roomId }),
            })
            const data = await res.json()

            if (data.started) {
                setPlaylistVideoIds(data.videoIds)
                setPlaylistIndex(0)
                setPlaylistStarted(true)
                setIsPlaying(true)
                setCurrentTimestamp(0)
                if (data.firstTrack) {
                    setCurrentTrack(data.firstTrack)
                }
            } else {
                // Tidak ada lagu lagi
                setIsPlaying(false)
                setPlaylistStarted(false)
                setPlaylistVideoIds([])
                setCurrentTrack(null)
            }
        } catch (err) {
            console.error('Failed to load next batch:', err)
        }
    }, [roomId, setPlaylistVideoIds, setPlaylistIndex, setPlaylistStarted, setIsPlaying, setCurrentTimestamp, setCurrentTrack])

    // ==========================================
    // OS NOTIFICATION / MEDIA SESSION API
    // ==========================================
    useEffect(() => {
        if ('mediaSession' in navigator && currentTrack) {
            navigator.mediaSession.metadata = new MediaMetadata({
                title: currentTrack.title,
                artist: currentTrack.artist || 'Debar Sync',
                album: 'YouTube Audio',
                artwork: [
                    { src: currentTrack.coverUrl, sizes: '512x512', type: 'image/jpeg' }
                ]
            })

            navigator.mediaSession.playbackState = isPlaying ? 'playing' : 'paused'

            if ('setPositionState' in navigator.mediaSession) {
                try {
                    navigator.mediaSession.setPositionState({
                        duration: isNaN(duration) || duration <= 0 ? 0 : duration,
                        playbackRate: 1,
                        position: isNaN(currentTimestamp) || currentTimestamp < 0 || currentTimestamp > duration ? 0 : currentTimestamp
                    })
                } catch (e) { }
            }

            navigator.mediaSession.setActionHandler('nexttrack', () => {
                if (isHostRef.current && playerRef.current) {
                    const ids = playlistVideoIdsRef.current
                    const idx = playlistIndexRef.current
                    if (idx < ids.length - 1) {
                        playerRef.current.playVideoAt(idx + 1)
                    }
                }
            })

            navigator.mediaSession.setActionHandler('pause', () => {
                if (isHostRef.current) setIsPlaying(false)
            })

            navigator.mediaSession.setActionHandler('play', () => {
                if (isHostRef.current) setIsPlaying(true)
            })
        }
    }, [currentTrack, isPlaying, currentTimestamp, duration, setIsPlaying])

    // Jika tidak ada playlist dan tidak ada track, jangan render
    if (playlistVideoIds.length === 0 && !currentTrack) {
        playerRef.current = null
        return null
    }

    return (
        <div style={{ position: 'fixed', bottom: 0, right: 0, width: '1px', height: '1px', overflow: 'hidden', zIndex: -1 }}>
            <YouTube
                videoId={((gameModeActive ? currentTrack?.ytVideoId : playlistVideoIds[0]) || currentTrack?.ytVideoId || '')}
                opts={{
                    width: '10',
                    height: '10',
                    playerVars: { autoplay: 0, controls: 0, playsinline: 1 },
                }}
                onReady={(e) => {
                    playerRef.current = e.target

                    // Jika ada playlist aktif dan tidak sedang Game Mode, load playlist
                    if (playlistVideoIdsRef.current.length > 0 && !gameModeActiveRef.current) {
                        e.target.loadPlaylist({
                            playlist: playlistVideoIdsRef.current,
                            index: playlistIndexRef.current,
                            startSeconds: currentTimestamp > 0 ? currentTimestamp : 0,
                        })
                        lastIndexRef.current = playlistIndexRef.current
                    }
                }}
                onStateChange={async (e) => {
                    // ENDED (state 0) — bisa jadi per lagu, atau seluruh playlist habis
                    if (e.data === 0 && isHostRef.current) {
                        if (gameModeActiveRef.current) {
                            // Dalam Game Mode, biarkan game manager / timer yang memproses reveal & next-round.
                            // Jangan reset playlist room utama.
                            return
                        }
                        const currentIdx = playerRef.current?.getPlaylistIndex() ?? playlistIndexRef.current
                        const totalTracks = playlistVideoIdsRef.current.length
                        // HANYA panggil handlePlaylistEnded jika ini benar-benar lagu TERAKHIR di playlist
                        if (currentIdx >= totalTracks - 1) {
                            await handlePlaylistEnded()
                        }
                    }

                    // PLAYING (state 1) — update now playing info saat lagu berubah di playlist
                    if (e.data === 1 && playerRef.current) {
                        if (gameModeActiveRef.current) {
                            // JANGAN update playlist/track info jika sedang Game Mode!
                            return
                        }
                        try {
                            const currentIdx = playerRef.current.getPlaylistIndex()
                            if (currentIdx >= 0 && currentIdx !== lastIndexRef.current) {
                                lastIndexRef.current = currentIdx
                                setPlaylistIndex(currentIdx)

                                const ids = playlistVideoIdsRef.current
                                if (ids[currentIdx]) {
                                    // Update durasi
                                    const dur = playerRef.current.getDuration()
                                    if (dur > 0) setDuration(Math.floor(dur))
                                    setCurrentTimestamp(0)

                                    // Host: update now playing info di database
                                    if (isHostRef.current) {
                                        // Ambil info lagu dari room_queue
                                        const { data: trackData } = await supabase
                                            .from('room_queue')
                                            .select('*')
                                            .eq('room_id', roomId)
                                            .eq('youtube_video_id', ids[currentIdx])
                                            .eq('status', 'PLAYING')
                                            .limit(1)
                                            .single()

                                        if (trackData) {
                                            const track = {
                                                ytVideoId: trackData.youtube_video_id,
                                                title: trackData.title,
                                                artist: trackData.artist,
                                                coverUrl: trackData.cover_url,
                                            }
                                            setCurrentTrack(track)

                                            await fetch('/api/rooms/update', {
                                                method: 'POST',
                                                headers: { 'Content-Type': 'application/json' },
                                                body: JSON.stringify({
                                                    roomId,
                                                    track,
                                                    isPlaying: true,
                                                    currentTimestamp: 0,
                                                    playlistIndex: currentIdx,
                                                }),
                                            })
                                        }
                                    }
                                }
                            }
                        } catch { }
                    }

                    // Jika video baru dimuat dan status isPlaying, paksa play
                    if ((e.data === -1 || e.data === 5) && isPlayingRef.current) {
                        e.target.playVideo()
                    }
                }}
                onError={async (e) => {
                    console.warn('YouTube Player Error:', e.data)
                    // Jika Host yang mengontrol playlist, lakukan skip
                    if (isHostRef.current && playerRef.current) {
                        if (gameModeActiveRef.current) {
                            // Dalam Game Mode, jangan skip playlist utama jika ada error lagu kuis
                            return
                        }
                        const currentIdx = playerRef.current.getPlaylistIndex() ?? playlistIndexRef.current
                        const totalTracks = playlistVideoIdsRef.current.length

                        if (currentIdx < totalTracks - 1) {
                            // Langsung skip ke lagu berikutnya di playlist
                            playerRef.current.playVideoAt(currentIdx + 1)
                        } else {
                            // Jika ini lagu terakhir dan error, akhiri playlist / muat batch berikutnya
                            await handlePlaylistEnded()
                        }
                    }
                }}
            />
        </div>
    )
}