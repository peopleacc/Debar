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
    const { currentTrack, isPlaying, currentTimestamp, queue, setQueue, setCurrentTrack, setIsPlaying, isLocalMuted, seekRequest, clearSeekRequest, setDuration, setCurrentTimestamp } = useRoomStore()
    // Ref to track the last video ID to detect track changes
    const lastVideoIdRef = useRef<string | null>(null)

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

                // Simpan timestamp ke DB agar listener bisa sync (sertakan videoId untuk mencegah race condition)
                await fetch('/api/rooms/update-timestamp', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ 
                        roomId, 
                        currentTimestamp: Math.floor(ts),
                        videoId: currentTrack?.ytVideoId 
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
        } catch (err) {
            // Abaikan error jika player belum sepenuhnya siap
        }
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
                // Explicitly force play when track changes or isPlaying becomes true
                playerRef.current.playVideo()
            } else {
                playerRef.current.pauseVideo()
            }
        } catch (err) {
            // Abaikan error jika player sedang loading track baru
            console.warn('YouTube player not ready:', err)
        }
    }, [isPlaying, currentTrack?.ytVideoId, currentTimestamp, isHost])

    // Broadcast queue updated helper
    const broadcastQueueUpdate = useCallback(() => {
        const ch = supabase.channel(`queue-notify:${roomId}`)
        ch.subscribe((status) => {
            if (status === 'SUBSCRIBED') {
                ch.send({ type: 'broadcast', event: 'queue_updated', payload: {} })
                // Cleanup after sending
                setTimeout(() => supabase.removeChannel(ch), 1000)
            }
        })
    }, [roomId])

    // Guard untuk mencegah handleEnded dipanggil berkali-kali
    const isEndingRef = useRef(false)

    // Auto-play next song when current ends (Host only)
    const handleEnded = useCallback(async () => {
        // Cegah double-fire
        if (isEndingRef.current) return
        isEndingRef.current = true

        try {
            if (onEnded) {
                onEnded()
                return
            }

            if (queue.length === 0) {
                // Tidak ada lagu lagi, set not playing
                setIsPlaying(false)
                await fetch('/api/rooms/update', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ roomId, track: null, isPlaying: false, currentTimestamp: 0 }),
                })
                return
            }

            const next = queue[0]
            const remaining = queue.slice(1)

            // Mark lagu sekarang sebagai FINISHED di DB (ignore error jika sudah di-update)
            if (currentTrack) {
                await supabase
                    .from('room_queue')
                    .update({ status: 'FINISHED' })
                    .eq('room_id', roomId)
                    .eq('youtube_video_id', currentTrack.ytVideoId)
                    .eq('status', 'PLAYING')
            }

            // Mark lagu berikutnya sebagai PLAYING
            await supabase
                .from('room_queue')
                .update({ status: 'PLAYING' })
                .eq('room_id', roomId)
                .eq('youtube_video_id', next.ytVideoId)
                .eq('status', 'PENDING')

            setCurrentTrack(next)
            setQueue(remaining)

            // Broadcast perubahan Now Playing ke semua listener
            await fetch('/api/rooms/update', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ roomId, track: next, isPlaying: true, currentTimestamp: 0 }),
            })

            // Broadcast queue updated
            broadcastQueueUpdate()
        } finally {
            // Reset guard setelah selesai (dengan delay kecil untuk mencegah re-trigger)
            setTimeout(() => { isEndingRef.current = false }, 1000)
        }
    }, [queue, currentTrack, roomId, onEnded, setCurrentTrack, setQueue, setIsPlaying, broadcastQueueUpdate])

    if (!currentTrack) return null

    return (
        <div style={{ position: 'fixed', bottom: 0, right: 0, width: '1px', height: '1px', overflow: 'hidden', opacity: 0, pointerEvents: 'none' }}>
        <YouTube
            videoId={currentTrack.ytVideoId}
            opts={{
                width: '1',
                height: '1',
                playerVars: { autoplay: 1, controls: 0, playsinline: 1 },
            }}
            onReady={(e) => {
                playerRef.current = e.target

                // Set duration saat video siap
                const dur = e.target.getDuration()
                if (dur > 0) setDuration(Math.floor(dur))

                // Listener: seekTo timestamp yang tersimpan di DB saat pertama kali load
                if (!isHost && currentTimestamp > 0) {
                    e.target.seekTo(currentTimestamp, true)
                }

                if (isPlaying) {
                    e.target.playVideo()
                }
            }}
            onStateChange={async (e) => {
                // 0 = ENDED
                if (e.data === 0) {
                    if (isHost) {
                        await handleEnded()
                    } else {
                        // Trik Jenius: Listener/Co-Host mengeksekusi ganti lagu SECARA LOKAL
                        // supaya browser HP mengira ini adalah "Satu Sesi Playlist" dan mengizinkan 
                        // background autoplay!
                        if (queue.length > 0) {
                            const next = queue[0]
                            const remaining = queue.slice(1)
                            setCurrentTrack(next)
                            setQueue(remaining)
                        } else {
                            setIsPlaying(false)
                        }
                    }
                }
                
                // Jika video baru dimuat (-1 UNSTARTED, 5 CUED) dan status kita isPlaying, paksa play
                if ((e.data === -1 || e.data === 5) && isPlaying) {
                    e.target.playVideo()
                }
            }}
        />
        </div>
    )
}