'use client'
import { useEffect, useRef, useCallback } from 'react'
import YouTube, { YouTubePlayer } from 'react-youtube'
import { useRoomStore } from '@/store/roomStore'
import { supabase } from '@/lib/supabase'

type Props = {
    isHost: boolean
    roomId: string
    onEnded?: () => void
}

export default function HiddenPlayer({ isHost, roomId, onEnded }: Props) {
    const playerRef = useRef<YouTubePlayer | null>(null)
    const {
        currentTrack, isPlaying, currentTimestamp, queue,
        setQueue, setCurrentTrack, setIsPlaying,
        isLocalMuted, seekRequest, clearSeekRequest,
        setDuration, setCurrentTimestamp, duration
    } = useRoomStore()

    // =============================================
    // KUNCI UTAMA: Simpan semua state ke dalam Ref
    // supaya event handler YouTube SELALU membaca
    // nilai TERBARU tanpa masalah stale closure.
    // =============================================
    const queueRef = useRef(queue)
    const currentTrackRef = useRef(currentTrack)
    const isPlayingRef = useRef(isPlaying)
    const isHostRef = useRef(isHost)
    const isEndingRef = useRef(false)

    useEffect(() => { queueRef.current = queue }, [queue])
    useEffect(() => { currentTrackRef.current = currentTrack }, [currentTrack])
    useEffect(() => { isPlayingRef.current = isPlaying }, [isPlaying])
    useEffect(() => { isHostRef.current = isHost }, [isHost])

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
            } catch {}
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
                        videoId: currentTrackRef.current?.ytVideoId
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
        } catch {}
    }, [currentTimestamp, isHost])

    // Play/pause saat isPlaying berubah atau saat track berganti
    useEffect(() => {
        if (!playerRef.current) return
        try {
            if (isPlaying) {
                if (!isHost) {
                    const ts = playerRef.current.getCurrentTime()
                    if (Math.abs(ts - currentTimestamp) > 2) {
                        playerRef.current.seekTo(currentTimestamp, true)
                    }
                }
                playerRef.current.playVideo()
            } else {
                playerRef.current.pauseVideo()
            }
        } catch (err) {
            console.warn('YouTube player not ready:', err)
        }
    }, [isPlaying, currentTrack?.ytVideoId, currentTimestamp, isHost])


    // Broadcast queue updated helper
    const broadcastQueueUpdate = useCallback(() => {
        const ch = supabase.channel(`queue-notify:${roomId}`)
        ch.subscribe((status) => {
            if (status === 'SUBSCRIBED') {
                ch.send({ type: 'broadcast', event: 'queue_updated', payload: {} })
                setTimeout(() => supabase.removeChannel(ch), 1000)
            }
        })
    }, [roomId])

    // Auto-play next song — menggunakan Ref agar selalu baca nilai queue terbaru
    const handleEnded = useCallback(async () => {
        if (isEndingRef.current) return
        isEndingRef.current = true

        try {
            if (onEnded) {
                onEnded()
                return
            }

            // Baca dari REF supaya selalu dapat nilai queue yang FRESH
            const currentQueue = queueRef.current
            const currentTrackNow = currentTrackRef.current

            if (currentQueue.length === 0) {
                setIsPlaying(false)
                await fetch('/api/rooms/update', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ roomId, track: null, isPlaying: false, currentTimestamp: 0 }),
                })
                return
            }

            const next = currentQueue[0]
            const remaining = currentQueue.slice(1)

            // Mark lagu sekarang sebagai FINISHED
            if (currentTrackNow) {
                await supabase
                    .from('room_queue')
                    .update({ status: 'FINISHED' })
                    .eq('room_id', roomId)
                    .eq('youtube_video_id', currentTrackNow.ytVideoId)
                    .eq('status', 'PLAYING')
            }

            // Mark lagu berikutnya sebagai PLAYING
            await supabase
                .from('room_queue')
                .update({ status: 'PLAYING' })
                .eq('room_id', roomId)
                .eq('youtube_video_id', next.ytVideoId)
                .eq('status', 'PENDING')

            // TRIK SUPER: Panggil loadVideoById secara SINKRON langsung di dalam event ENDED
            // Jangan menunggu React state (setCurrentTrack) karena itu asynchronous dan akan
            // menghilangkan hak istimewa (privilege) Autoplay dari browser!
            if (playerRef.current) {
                playerRef.current.loadVideoById(next.ytVideoId)
            }

            setCurrentTrack(next)
            setQueue(remaining)

            await fetch('/api/rooms/update', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ roomId, track: next, isPlaying: true, currentTimestamp: 0 }),
            })

            broadcastQueueUpdate()
        } finally {
            setTimeout(() => { isEndingRef.current = false }, 1000)
        }
    }, [roomId, onEnded, setCurrentTrack, setQueue, setIsPlaying, broadcastQueueUpdate])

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

            // Update posisi slider durasi di notifikasi
            if ('setPositionState' in navigator.mediaSession) {
                try {
                    navigator.mediaSession.setPositionState({
                        duration: isNaN(duration) || duration <= 0 ? 0 : duration,
                        playbackRate: 1,
                        position: isNaN(currentTimestamp) || currentTimestamp < 0 || currentTimestamp > duration ? 0 : currentTimestamp
                    })
                } catch (e) {
                    // Abaikan error state posisi
                }
            }

            // Aksi saat user klik tombol Next dari notifikasi layar HP
            navigator.mediaSession.setActionHandler('nexttrack', async () => {
                if (isHostRef.current) {
                    await handleEnded() // Eksekusi persis seperti ganti lagu otomatis
                }
            })
            
            // Aksi saat user klik tombol Pause dari notifikasi
            navigator.mediaSession.setActionHandler('pause', () => {
                if (isHostRef.current) setIsPlaying(false)
            })

            // Aksi saat user klik tombol Play dari notifikasi
            navigator.mediaSession.setActionHandler('play', () => {
                if (isHostRef.current) setIsPlaying(true)
            })
        }
    }, [currentTrack, isPlaying, handleEnded, setIsPlaying, currentTimestamp, duration])

    if (!currentTrack) return null

    // Gunakan wrapper 1x1 pixel (tanpa opacity: 0) agar browser mendeteksinya
    // sebagai video aktif yang berhak memunculkan notifikasi Media Session
    return (
        <div style={{ position: 'fixed', bottom: 0, right: 0, width: '1px', height: '1px', overflow: 'hidden', zIndex: -1 }}>
            <YouTube
                videoId={currentTrack.ytVideoId}
                opts={{
                    width: '10',
                    height: '10',
                    playerVars: { autoplay: 1, controls: 0, playsinline: 1 },
                }}
                onReady={(e) => {
                    playerRef.current = e.target

                    const dur = e.target.getDuration()
                    if (dur > 0) setDuration(Math.floor(dur))

                    if (!isHostRef.current && currentTimestamp > 0) {
                        e.target.seekTo(currentTimestamp, true)
                    }

                    if (isPlayingRef.current) {
                        e.target.playVideo()
                    }
                }}
                onStateChange={async (e) => {
                    // Gunakan REF untuk membaca nilai terbaru (anti stale closure)
                    // Hanya HOST yang menangani event ENDED (ganti lagu)
                    if (e.data === 0 && isHostRef.current) {
                        await handleEnded()
                    }

                    // Jika video baru dimuat dan status isPlaying, paksa play
                    if ((e.data === -1 || e.data === 5) && isPlayingRef.current) {
                        e.target.playVideo()
                    }
                }}
            />
        </div>
    )
}