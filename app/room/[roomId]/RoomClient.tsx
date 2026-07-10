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
    const [showMembers, setShowMembers] = useState(true)
    const [members, setMembers] = useState<{ id: string; name: string; image: string }[]>([])
    const [coHostIds, setCoHostIds] = useState<string[]>([])
    const [promotingId, setPromotingId] = useState<string | null>(null)

    // Game Mode States
    const [gameModeActive, setGameModeActiveState] = useState(false)
    const gameModeActiveRef = useRef(false)
    const setGameModeActive = (val: boolean) => {
        setGameModeActiveState(val)
        gameModeActiveRef.current = val
    }
    const [gameScoreLimit, setGameScoreLimit] = useState(100)
    const [gameSongType, setGameSongType] = useState('MUSIC')
    const [gameRoundEndAt, setGameRoundEndAt] = useState<string | null>(null)

    const [participantScores, setParticipantScoresState] = useState<{ userId: string; name: string; score: number }[]>([])
    const participantScoresRef = useRef<{ userId: string; name: string; score: number }[]>([])
    const setParticipantScores = (val: { userId: string; name: string; score: number }[]) => {
        setParticipantScoresState(val)
        participantScoresRef.current = val
    }

    const [timeLeft, setTimeLeft] = useState<number>(0)
    const [gameCorrectGuessers, setGameCorrectGuessers] = useState<string[]>([])
    const [gameCorrectAnswer, setGameCorrectAnswerState] = useState<string | null>(null)
    const gameCorrectAnswerRef = useRef<string | null>(null)
    const setGameCorrectAnswer = (val: string | null) => {
        setGameCorrectAnswerState(val)
        gameCorrectAnswerRef.current = val
    }

    // Modul 8: Reveal Answer States
    const [revealAnswer, setRevealAnswerState] = useState<string | null>(null)
    const revealAnswerRef = useRef<string | null>(null)
    const setRevealAnswer = (val: string | null) => {
        setRevealAnswerState(val)
        revealAnswerRef.current = val
    }
    const [isTransitioning, setIsTransitioningState] = useState(false)
    const isTransitioningRef = useRef(false)
    const setIsTransitioning = (val: boolean) => {
        setIsTransitioningState(val)
        isTransitioningRef.current = val
    }
    const [skippingRound, setSkippingRound] = useState(false)
    const checkingTimeoutRef = useRef(false)

    // Guess Input States
    const [guessInput, setGuessInput] = useState('')
    const [submittingGuess, setSubmittingGuess] = useState(false)
    const [guessResult, setGuessResult] = useState<'correct' | 'incorrect' | null>(null)

    // Modul 10: Winner Modal States
    const [showWinnerModal, setShowWinnerModal] = useState(false)
    const [winnerName, setWinnerName] = useState('')
    const [winnerScore, setWinnerScore] = useState(0)
    const lastRoundEndAtRef = useRef<string | null>(null)

    useEffect(() => {
        if (!gameRoundEndAt || !gameModeActive) {
            setTimeLeft(0)
            return
        }

        const updateTimer = () => {
            const end = new Date(gameRoundEndAt).getTime()
            const now = Date.now()
            const diff = Math.max(0, Math.floor((end - now) / 1000))
            setTimeLeft(diff)
        }

        updateTimer()
        const timer = setInterval(updateTimer, 1000)
        return () => clearInterval(timer)
    }, [gameRoundEndAt, gameModeActive])

    // Settings Modal States
    const [showSettingsModal, setShowSettingsModal] = useState(false)
    const [scoreLimitInput, setScoreLimitInput] = useState(50)
    const [songTypeInput, setSongTypeInput] = useState('MUSIC')
    const [countryInput, setCountryInput] = useState('')
    const [genreInput, setGenreInput] = useState('')
    const [countries, setCountries] = useState<string[]>([])
    const [songTypes, setSongTypes] = useState<string[]>([])
    const [gameStarting, setGameStarting] = useState(false)

    const isCoHost = coHostIds.includes(userId)
    const canManageMusic = isHost || isCoHost

    const fetchParticipantScores = async () => {
        try {
            const res = await fetch(`/api/rooms/${roomId}/participants`)
            if (res.ok) {
                const scores = await res.json()
                setParticipantScores(scores)
            } else {
                console.error('Gagal mengambil skor peserta dari API:', res.status)
            }
        } catch (err) {
            console.error('Gagal mengambil skor peserta:', err)
        }
    }

    const fetchGameMeta = async () => {
        try {
            const res = await fetch('/api/game/meta')
            if (res.ok) {
                const data = await res.json()
                setCountries(data.countries || [])
                setSongTypes(data.songTypes || [])
                if (data.countries?.length > 0) setCountryInput(data.countries[0])
                if (data.songTypes?.length > 0) setGenreInput(data.songTypes[0])
            }
        } catch (err) {
            console.error('Gagal mengambil metadata game:', err)
        }
    }

    const handleStopGame = async () => {
        if (!confirm('Apakah Anda yakin ingin mengakhiri mode game tebak lagu?')) return
        try {
            const res = await fetch('/api/game/stop', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ roomId })
            })
            if (!res.ok) {
                const err = await res.json()
                alert(err.error || 'Gagal menghentikan game')
            }
        } catch (err) {
            console.error('Gagal menghentikan game:', err)
        }
    }

    // Modul 9: Handler untuk skip ke ronde berikutnya
    const handleNextRound = async () => {
        // Cek dulu dari DB apakah game masih aktif sebelum memproses ronde baru
        try {
            const { data: roomData } = await supabase
                .from('rooms')
                .select('game_mode_active')
                .eq('id', roomId)
                .single()

            if (!roomData || !roomData.game_mode_active) {
                console.log('Next round dibatalkan karena game sudah berakhir / tidak aktif.')
                setIsTransitioning(false)
                setRevealAnswer(null)
                return
            }
        } catch (err) {
            console.error('Gagal mengecek status game:', err)
        }

        try {
            const res = await fetch('/api/game/next-round', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                // expectedCurrentAnswer dikirim sebagai idempotency token: kalau Host (auto-timeout)
                // dan Co-Host (skip manual) sama-sama memicu handleNextRound untuk ronde yang sama,
                // permintaan yang datang belakangan akan ditolak server karena jawaban ronde sudah
                // berubah — mencegah dua ronde termajukan sekaligus dari satu trigger yang sama.
                body: JSON.stringify({ roomId, expectedCurrentAnswer: gameCorrectAnswerRef.current })
            })
            if (!res.ok) {
                const errData = await res.json()
                console.error('Gagal next round:', errData.error)
            }
        } catch (err) {
            console.error('Gagal next round:', err)
        } finally {
            setIsTransitioning(false)
            setRevealAnswer(null)
        }
    }

    // Modul 9: Skip ronde (khusus Host)
    const handleSkipRound = async () => {
        if (skippingRound || isTransitioning) return
        setSkippingRound(true)
        setIsTransitioning(true) // Kunci transisi langsung agar timer otomatis tidak berjalan berbarengan
        try {
            // Ambil jawaban yang benar untuk ditampilkan saat reveal
            const { data: roomData } = await supabase
                .from('rooms')
                .select('game_correct_answer')
                .eq('id', roomId)
                .single()

            if (roomData?.game_correct_answer) {
                setRevealAnswer(roomData.game_correct_answer)
            }

            // Set game_round_end_at ke waktu lampau agar server menolak tebakan baru dari detik ini
            await supabase
                .from('rooms')
                .update({ game_round_end_at: new Date(0).toISOString() })
                .eq('id', roomId)

            // Tunggu 3 detik untuk reveal, lalu lanjut ke ronde berikutnya
            setTimeout(async () => {
                await handleNextRound()
                setSkippingRound(false)
            }, 3000)
        } catch (err) {
            console.error('Gagal skip ronde:', err)
            setSkippingRound(false)
            setIsTransitioning(false)
        }
    }

    const triggerRevealAndNextRound = async (correctAnswer: string) => {
        if (isTransitioningRef.current || revealAnswerRef.current) return
        setIsTransitioning(true)
        setRevealAnswer(correctAnswer)

        try {
            // Set game_round_end_at ke waktu lampau agar server menolak tebakan baru dari detik ini
            await supabase
                .from('rooms')
                .update({ game_round_end_at: new Date(0).toISOString() })
                .eq('id', roomId)

            // Setelah 5 detik reveal, lanjut ronde berikutnya
            setTimeout(() => {
                handleNextRound()
            }, 5000)
        } catch (err) {
            console.error('Error in triggerRevealAndNextRound:', err)
            setIsTransitioning(false)
        }
    }

    // Modul 8: Auto-trigger reveal + next-round saat waktu habis (hanya Host yang menjalankan)
    useEffect(() => {
        if (!isHost || !gameModeActive || !gameRoundEndAt || isTransitioning || revealAnswer) return

        const checkTimer = async () => {
            const end = new Date(gameRoundEndAt).getTime()
            const now = Date.now()
            if (now >= end && !revealAnswerRef.current && !isTransitioningRef.current && !checkingTimeoutRef.current) {
                // Pakai ref terpisah (bukan setIsTransitioning) untuk mencegah tick setInterval
                // berikutnya masuk lagi selagi fetch di bawah masih berjalan. Sebelumnya ini pakai
                // setIsTransitioning(true), tapi triggerRevealAndNextRound() punya guard yang justru
                // membaca isTransitioningRef — jadi begitu di-set true di sini, triggerRevealAndNextRound
                // langsung return tanpa melakukan reveal/next-round sama sekali, dan UI macet selamanya
                // di "Waktu Habis! Menunggu reveal..." karena tidak ada yang mengembalikan isTransitioning.
                checkingTimeoutRef.current = true

                try {
                    // Waktu habis! Ambil jawaban benar lalu reveal
                    const { data } = await supabase
                        .from('rooms')
                        .select('game_correct_answer, game_mode_active')
                        .eq('id', roomId)
                        .single()

                    if (data && data.game_mode_active && data.game_correct_answer && !data.game_correct_answer.startsWith('WINNER:')) {
                        await triggerRevealAndNextRound(data.game_correct_answer)
                    }
                } catch (err) {
                    console.error('Error auto-reveal:', err)
                } finally {
                    checkingTimeoutRef.current = false
                }
            }
        }

        const timer = setInterval(checkTimer, 1000)
        return () => clearInterval(timer)
    }, [isHost, gameModeActive, gameRoundEndAt, revealAnswer, isTransitioning, roomId])

    const handleSendGuess = async () => {
        if (!guessInput.trim() || submittingGuess) return
        if (userId.startsWith('guest_')) return

        setSubmittingGuess(true)
        setGuessResult(null)
        try {
            const res = await fetch('/api/game/guess', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    roomId,
                    userId,
                    userName,
                    guess: guessInput.trim()
                })
            })

            if (res.ok) {
                const data = await res.json()
                if (data.correct) {
                    setGuessResult('correct')
                    setGuessInput('')
                } else {
                    setGuessResult('incorrect')
                }
            } else {
                setGuessResult('incorrect')
            }
        } catch (err) {
            console.error('Gagal mengirim tebakan:', err)
            setGuessResult('incorrect')
        } finally {
            setSubmittingGuess(false)
        }
    }

    const handleStartGame = async () => {
        if (!genreInput || !countryInput) {
            alert('Silakan pilih filter Negara dan Tipe Lagu terlebih dahulu!')
            return
        }
        setGameStarting(true)
        try {
            const res = await fetch('/api/game/start', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    roomId,
                    scoreLimit: scoreLimitInput,
                    songType: songTypeInput,
                    country: countryInput,
                    songTypeFilter: genreInput
                })
            })
            if (res.ok) {
                setShowSettingsModal(false)
                setShowWinnerModal(false)
                setRevealAnswer(null)
            } else {
                const err = await res.json()
                alert(err.error || 'Gagal memulai game')
            }
        } catch (err) {
            console.error('Gagal memulai game:', err)
        } finally {
            setGameStarting(false)
        }
    }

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

            // Game Mode Initial State
            setGameModeActive(initialRoomData.game_mode_active ?? false)
            setGameScoreLimit(initialRoomData.game_score_limit ?? 100)
            setGameSongType(initialRoomData.game_song_type ?? 'MUSIC')
            setGameRoundEndAt(initialRoomData.game_round_end_at ?? null)
            lastRoundEndAtRef.current = initialRoomData.game_round_end_at ?? null
            setGameCorrectGuessers(initialRoomData.game_correct_guessers || [])
            setGameCorrectAnswer(initialRoomData.game_correct_answer ?? null)
        }

        // Ambil data skor peserta awal
        fetchParticipantScores()

        // Ambil meta data game untuk dropdown filter jika host/cohost
        if (canManageMusic) {
            fetchGameMeta()
        }

        // Subscribe Realtime ke perubahan tabel rooms (Now Playing state + co_host_ids + game mode)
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

                // Update Game Mode state secara realtime
                const wasActive = gameModeActiveRef.current
                const isNowActive = data.game_mode_active ?? false
                setGameModeActive(isNowActive)
                setGameScoreLimit(data.game_score_limit ?? 100)
                setGameSongType(data.game_song_type ?? 'MUSIC')
                setGameRoundEndAt(data.game_round_end_at ?? null)
                setGameCorrectAnswer(data.game_correct_answer ?? null)

                // Ambil daftar penebak benar terbaru secara realtime
                const newGuessers = data.game_correct_guessers || []
                setGameCorrectGuessers(newGuessers)

                // Memicu fetch skor terbaru secara instan ketika ada penebak benar baru
                if (isNowActive) {
                    fetchParticipantScores()
                }

                // Cek apakah semua orang di list pada room sudah menjawab dengan benar (hanya Host yang memicu skip)
                if (isHost && isNowActive && !isTransitioningRef.current && !revealAnswerRef.current && data.game_correct_answer && !data.game_correct_answer.startsWith('WINNER:')) {
                    // Ambil daftar pemain terdaftar (non-guest) di room — guest memang tidak bisa
                    // menebak sama sekali (diblokir di handleSendGuess), jadi guest wajar dikecualikan.
                    // Host TIDAK dikecualikan lagi: sebelumnya Host selalu dianggap "sudah menjawab"
                    // begitu ada pemain lain, sehingga ronde langsung skip begitu 1 pemain lain benar
                    // walau Host sendiri belum sempat menjawab. Sekarang semua pemain terdaftar (Host
                    // termasuk) harus menjawab benar dulu; kalau belum semua, tunggu sampai waktu habis.
                    const registeredPlayers = participantScoresRef.current.filter(p => p.userId && !p.userId.startsWith('guest_'))

                    const allAnswered = registeredPlayers.length > 0 && registeredPlayers.every(p => newGuessers.includes(p.userId))

                    if (allAnswered) {
                        triggerRevealAndNextRound(data.game_correct_answer)
                    }
                }

                // Modul 10: Deteksi pemenang dari game_correct_answer
                if (wasActive && !isNowActive && data.game_correct_answer?.startsWith('WINNER:')) {
                    const parts = data.game_correct_answer.split(':')
                    setWinnerName(parts[1] || 'Unknown')
                    setWinnerScore(parseInt(parts[2]) || 0)
                    setShowWinnerModal(true)
                    setRevealAnswer(null)
                }

                // Reset reveal saat ronde baru dimulai (ketika game_round_end_at berubah)
                if (isNowActive && data.game_round_end_at) {
                    if (data.game_round_end_at !== lastRoundEndAtRef.current) {
                        lastRoundEndAtRef.current = data.game_round_end_at
                        setRevealAnswer(null)
                        setIsTransitioning(false)
                        setGuessInput('')
                        setGuessResult(null)
                    }
                } else {
                    lastRoundEndAtRef.current = data.game_round_end_at ?? null
                }
            })
            .subscribe()

        // Subscribe Realtime ke perubahan tabel room_participants untuk skor game
        const scoreChannel = supabase
            .channel(`scores:${roomId}`)
            .on('postgres_changes', {
                event: '*',
                schema: 'public',
                table: 'room_participants',
                filter: `room_id=eq.${roomId}`
            }, () => {
                fetchParticipantScores()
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
                fetchParticipantScores() // Fetch skor terbaru agar nama & skor langsung terupdate saat user join/leave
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
            supabase.removeChannel(scoreChannel)
            supabase.removeChannel(presenceChannel)
        }
    }, [roomId, isHost, userId, userName, canManageMusic])

    // Heartbeat — kirim ping setiap 10 detik agar backend tahu user masih aktif
    useEffect(() => {
        const sendHeartbeat = async () => {
            try {
                const res = await fetch('/api/rooms/heartbeat', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ roomId, userId }),
                })
                if (res.ok) {
                    // Ketika heartbeat berhasil (artinya user telah terdaftar di database),
                    // panggil fetchParticipantScores() untuk mengupdate UI agar nama kita muncul.
                    fetchParticipantScores()
                }
            } catch (err) {
                console.error('Heartbeat failed:', err)
            }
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
            audio.play().catch(() => { })
            // Lepas event listener setelah berhasil jalan
            window.removeEventListener('click', playSilentAudio)
            window.removeEventListener('touchstart', playSilentAudio)
        }

        window.addEventListener('click', playSilentAudio)
        window.addEventListener('touchstart', playSilentAudio)

        // Coba langsung play (siapa tahu browser sudah mengizinkan autoplay)
        audio.play().catch(() => { })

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
    const roleBadge = isHost ? ' Host' : isCoHost ? ' Co-Host' : ' Listener'


    return (
        <div className="room-page">
            {/* Hidden Audio Engine (hanya aktif setelah user klik 'Mulai Mendengarkan') */}
            <HiddenPlayer isHost={isHost} roomId={roomId} gameModeActive={gameModeActive} />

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
                <div className="room-topbar-right" style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    {canManageMusic && (
                        gameModeActive ? (
                            <button
                                onClick={handleStopGame}
                                className="room-game-btn stop"
                                style={{
                                    padding: '8px 16px',
                                    fontSize: '13px',
                                    fontWeight: 'bold',
                                    backgroundColor: '#ef4444',
                                    color: '#fff',
                                    border: 'none',
                                    borderRadius: '20px',
                                    cursor: 'pointer',
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '6px',
                                    transition: 'all 0.2s',
                                    boxShadow: '0 4px 12px rgba(239, 68, 68, 0.2)'
                                }}
                            >
                                🛑 Akhiri Game
                            </button>
                        ) : (
                            <button
                                onClick={() => {
                                    fetchGameMeta()
                                    setShowSettingsModal(true)
                                }}
                                className="room-game-btn"
                                style={{
                                    padding: '8px 16px',
                                    fontSize: '13px',
                                    fontWeight: 'bold',
                                    backgroundColor: 'var(--accent-mint, #2fd69e)',
                                    color: '#0e1111',
                                    border: 'none',
                                    borderRadius: '20px',
                                    cursor: 'pointer',
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '6px',
                                    transition: 'all 0.2s',
                                    boxShadow: '0 4px 12px rgba(47, 214, 158, 0.2)'
                                }}
                            >
                                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="6" y1="11" x2="10" y2="11" /><line x1="8" y1="9" x2="8" y2="13" /><line x1="15" y1="12" x2="15.01" y2="12" /><line x1="18" y1="10" x2="18.01" y2="10" /><path d="M17.32 5H6.68a4 4 0 0 0-3.978 3.59c-.006.052-.01.101-.017.152C2.604 9.416 2 14.456 2 16a3 3 0 0 0 3 3c1 0 1.5-.5 2-1l1.414-1.414A2 2 0 0 1 9.828 16h4.344a2 2 0 0 1 1.414.586L17 18c.5.5 1 1 2 1a3 3 0 0 0 3-3c0-1.544-.604-6.584-.685-7.258-.007-.05-.011-.1-.017-.151A4 4 0 0 0 17.32 5z" /></svg>
                            </button>
                        )
                    )}
                    <span className={`room-role-badge ${isHost ? 'host' : isCoHost ? 'cohost' : ''}`}>{roleBadge}</span>
                </div>
            </header>

            {/* ===== MAIN 3-COLUMN LAYOUT ===== */}
            <main className={`room-main ${gameModeActive ? 'game-layout' : ''}`}>

                {/* LEFT COLUMN — Search & Spotify */}
                {!gameModeActive && (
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
                                    <NextPlaylist roomId={roomId} isHost={isHost} isCoHost={isCoHost} userId={userId} userName={userName} />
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
                )}

                <section className="room-col-center" style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                    {!gameModeActive ? (
                        <div className="room-panel room-now-playing-panel">
                            <NowPlaying />
                            <PlayerControls roomId={roomId} userId={userId} canManageMusic={canManageMusic} />
                        </div>
                    ) : gameCorrectAnswer === 'LOBBY' ? (
                        /* LOBBY / PREPARATION STATE sebelum ronde pertama dimulai */
                        <div className="room-panel room-now-playing-panel" style={{ padding: '24px', textAlign: 'center' }}>
                            <div style={{ marginBottom: '12px', color: '#2fd69e' }}><svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="6" y1="11" x2="10" y2="11" /><line x1="8" y1="9" x2="8" y2="13" /><line x1="15" y1="12" x2="15.01" y2="12" /><line x1="18" y1="10" x2="18.01" y2="10" /><path d="M17.32 5H6.68a4 4 0 0 0-3.978 3.59c-.006.052-.01.101-.017.152C2.604 9.416 2 14.456 2 16a3 3 0 0 0 3 3c1 0 1.5-.5 2-1l1.414-1.414A2 2 0 0 1 9.828 16h4.344a2 2 0 0 1 1.414.586L17 18c.5.5 1 1 2 1a3 3 0 0 0 3-3c0-1.544-.604-6.584-.685-7.258-.007-.05-.011-.1-.017-.151A4 4 0 0 0 17.32 5z" /></svg></div>
                            <h3 className="game-mystery-title" style={{ fontSize: '20px', fontWeight: 'bold', color: '#fff', margin: '0 0 8px 0' }}>
                                Persiapan Game Tebak Lagu
                            </h3>
                            <p style={{ color: '#92c1bf', fontSize: '13px', margin: '0 0 20px 0' }}>
                                Silakan tunggu semua pemain masuk ke room sebelum memulai!
                            </p>

                            {canManageMusic ? (
                        <button
                            onClick={handleNextRound}
                            disabled={isTransitioning}
                            className="room-game-btn"
                            style={{
                                color: 'white',
                                padding: '12px 32px',
                                fontSize: '16px',
                                fontWeight: 'bold',
                                borderRadius: '10px',
                                boxShadow: '0 4px 14px rgba(47, 214, 158, 0.3)',
                                marginTop: '16px',
                                cursor: 'pointer'
                            }}
                        >
                            {isTransitioning ? '⏳ Memulai...' : 'Mulai Permainan Sekarang!'}
                        </button>
                    ) : (
                        <div style={{
                            marginTop: '24px',
                            fontSize: '14px',
                            color: '#2fd69e',
                            fontWeight: 600,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '8px'
                        }}>
                            <span className="animate-pulse">⏳</span> Menunggu Host / Co-Host memulai permainan...
                        </div>
                    )}
                </div>
                ) : (
                <>
                    {/* Panel Atas: Game Card (Mystery / Reveal) */}
                    <div className="room-panel" style={{ padding: '24px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                        <div className="game-lobby-wrapper">
                            {/* Modul 8: Reveal vs Mystery */}
                            {revealAnswer ? (
                                /* REVEAL STATE: Tampilkan jawaban */
                                <>
                                    <div className="game-mystery-card" style={{
                                        position: 'relative',
                                        borderColor: '#2fd69e',
                                        borderStyle: 'solid',
                                        background: 'linear-gradient(135deg, #0a2a28, #163d3a)',
                                        animation: 'none',
                                    }}>
                                        🎵
                                    </div>
                                    <h3 className="game-mystery-title" style={{ color: '#2fd69e' }}>
                                        ✅ Jawabannya: {revealAnswer}
                                    </h3>
                                    <p style={{ color: '#a1a1aa', fontSize: '13px', marginTop: '4px', textAlign: 'center' }}>
                                        Ronde berikutnya dimulai dalam beberapa detik...
                                    </p>
                                </>
                            ) : (
                                /* MYSTERY STATE: Tanda tanya */
                                <>
                                    <div className="game-mystery-card" style={{ position: 'relative' }}>
                                        ?
                                        {timeLeft > 0 && (
                                            <div style={{
                                                position: 'absolute',
                                                bottom: '-10px',
                                                right: '-10px',
                                                width: '42px',
                                                height: '42px',
                                                borderRadius: '50%',
                                                background: timeLeft <= 5 ? '#f87171' : 'var(--accent-mint, #2fd69e)',
                                                color: '#fff',
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                fontSize: '16px',
                                                fontWeight: 'bold',
                                                boxShadow: '0 4px 12px rgba(0,0,0,0.3)',
                                                fontFamily: 'monospace',
                                                border: '2px solid #31706e'
                                            }}>
                                                {timeLeft}
                                            </div>
                                        )}
                                    </div>
                                    <h3 className="game-mystery-title">Tebak Lagu Sedang Berjalan!</h3>
                                    {timeLeft > 0 ? (
                                        <div style={{ fontSize: '16px', fontWeight: 'bold', color: timeLeft <= 5 ? '#f87171' : '#ffd700', marginTop: '4px', textAlign: 'center' }}>
                                            Waktu Tersisa: {timeLeft} detik
                                        </div>
                                    ) : (
                                        <div style={{ fontSize: '14px', color: '#f87171', marginTop: '4px', fontWeight: 'bold', textAlign: 'center' }}>
                                            Waktu Habis! Menunggu reveal...
                                        </div>
                                    )}
                                </>
                            )}

                            <p className="game-mystery-subtitle" style={{ margin: '8px 0 16px 0', color: '#a1a1aa', fontSize: '0.875rem', textAlign: 'center' }}>
                                Masukkan <span style={{ color: '#ffd700', fontWeight: 'bold' }}>judul lagu</span> pada kolom di bawah untuk menebak! Kategori: <span style={{ color: '#2fd69e', fontWeight: 'bold' }}>{gameSongType}</span>
                            </p>

                            {/* Modul 9: Tombol Skip Ronde (Khusus Host) */}
                            {canManageMusic && !revealAnswer && (
                                <div style={{ display: 'flex', justifyContent: 'center' }}>
                                    <button
                                        onClick={handleSkipRound}
                                        disabled={skippingRound}
                                        style={{
                                            padding: '10px 24px',
                                            fontSize: '14px',
                                            fontWeight: 'bold',
                                            background: 'rgba(255, 255, 255, 0.06)',
                                            border: '1px solid rgba(255, 255, 255, 0.15)',
                                            borderRadius: '20px',
                                            color: '#fff',
                                            cursor: 'pointer',
                                            transition: 'all 0.2s',
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: '8px',
                                            boxShadow: '0 4px 12px rgba(0,0,0,0.15)'
                                        }}
                                    >
                                        {skippingRound ? '⏳ Melewati...' : ' Skip / Menyerah'}
                                    </button>
                                </div>
                            )}

                            {/* Kolom Tebak Lagu (Di bawah tombol skip jika host, atau langsung tampil jika non-host) */}
                            {!revealAnswer && (
                                <div style={{
                                    width: '100%',
                                    maxWidth: '360px',
                                    margin: '16px auto 0 auto',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    gap: '8px',
                                    alignItems: 'center'
                                }}>
                                    {userId.startsWith('guest_') ? (
                                        <div style={{ color: '#f87171', fontSize: '13px', textAlign: 'center', marginTop: '8px' }}>
                                            ⚠️ Tamu tidak dapat menebak. Silakan login untuk ikut bermain.
                                        </div>
                                    ) : gameCorrectGuessers.includes(userId) ? (
                                        <div style={{
                                            color: '#2fd69e',
                                            fontSize: '14px',
                                            fontWeight: 'bold',
                                            textAlign: 'center',
                                            background: 'rgba(47, 214, 158, 0.08)',
                                            border: '1px solid rgba(47, 214, 158, 0.2)',
                                            padding: '8px 16px',
                                            borderRadius: '10px',
                                            width: '100%'
                                        }}>
                                            Kamu sudah menebak benar ronde ini! Tunggu ronde berikutnya...
                                        </div>
                                    ) : (
                                        <>
                                            <div style={{ display: 'flex', width: '100%', gap: '8px' }}>
                                                <input
                                                    type="text"
                                                    value={guessInput}
                                                    onChange={(e) => {
                                                        setGuessInput(e.target.value)
                                                        if (guessResult) setGuessResult(null)
                                                    }}
                                                    onKeyDown={(e) => {
                                                        if (e.key === 'Enter' && guessInput.trim()) {
                                                            handleSendGuess()
                                                        }
                                                    }}
                                                    placeholder="Tebak judul lagu di sini..."
                                                    disabled={submittingGuess}
                                                    style={{
                                                        flex: 1,
                                                        padding: '10px 14px',
                                                        background: '#275553',
                                                        border: '1.5px solid rgba(255,255,255,0.1)',
                                                        borderRadius: '10px',
                                                        color: '#fff',
                                                        fontSize: '13px',
                                                        outline: 'none',
                                                    }}
                                                />
                                                <button
                                                    onClick={handleSendGuess}
                                                    disabled={submittingGuess || !guessInput.trim()}
                                                    style={{
                                                        padding: '10px 16px',
                                                        background: 'var(--accent-mint, #2fd69e)',
                                                        color: '#1a423f',
                                                        border: 'none',
                                                        borderRadius: '10px',
                                                        fontSize: '13px',
                                                        fontWeight: 'bold',
                                                        cursor: 'pointer',
                                                        transition: 'all 0.2s',
                                                    }}
                                                >
                                                    {submittingGuess ? '⏳...' : 'Tebak'}
                                                </button>
                                            </div>
                                            {guessResult === 'incorrect' && (
                                                <span style={{ color: '#f87171', fontSize: '12px', fontWeight: 'bold', marginTop: '2px' }}>
                                                    ❌ Jawaban salah, coba lagi!
                                                </span>
                                            )}
                                        </>
                                    )}
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Panel Bawah: Papan Skor Game (Top List) */}
                    <div className="room-panel" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
                        <h4 style={{
                            margin: 0,
                            fontSize: '13px',
                            fontWeight: 700,
                            textTransform: 'uppercase',
                            letterSpacing: '0.8px',
                            color: '#ffd700',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '8px'
                        }}>
                            🏆 PAPAN SKOR GAME (TOP LIST)
                        </h4>

                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                            {participantScores.length === 0 ? (
                                <div style={{ textAlign: 'center', color: '#92c1bf', fontSize: '13px', padding: '12px' }}>
                                    Belum ada pemain
                                </div>
                            ) : (
                                participantScores.map((ps, index) => {
                                    const isMe = ps.userId === userId
                                    return (
                                        <div key={ps.userId} style={{
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'space-between',
                                            padding: '12px 16px',
                                            background: isMe ? 'rgba(47, 214, 158, 0.08)' : 'rgba(255, 255, 255, 0.02)',
                                            borderRadius: '8px',
                                            border: isMe ? '1px solid rgba(47, 214, 158, 0.2)' : '1px solid rgba(255, 255, 255, 0.02)',
                                            borderLeft: isMe ? '4px solid #2fd69e' : '4px solid transparent'
                                        }}>
                                            <span style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '14px', fontWeight: isMe ? 700 : 500, color: isMe ? '#2fd69e' : '#fff' }}>
                                                <span>{index === 0 ? '🥇' : index === 1 ? '🥈' : index === 2 ? '🥉' : '👤'}</span>
                                                {ps.name} {isMe ? '(Kamu)' : ''}
                                            </span>
                                            <span style={{ fontSize: '14px', fontWeight: 'bold', color: ps.score > 0 ? '#ffd700' : '#71717a', display: 'flex', alignItems: 'center', gap: '6px' }}>
                                                {gameCorrectGuessers.includes(ps.userId) && (
                                                    <span style={{
                                                        fontSize: '11px',
                                                        fontWeight: 'bold',
                                                        color: '#2fd69e',
                                                        background: 'rgba(47, 214, 158, 0.15)',
                                                        padding: '2px 8px',
                                                        borderRadius: '4px'
                                                    }}>
                                                        ✓ Benar
                                                    </span>
                                                )}
                                                <span>{ps.score} Poin</span>
                                            </span>
                                        </div>
                                    )
                                })
                            )}
                        </div>

                        <div style={{ display: 'flex', justifyContent: 'center', marginTop: '8px' }}>
                            <button
                                onClick={() => setIsLocalMuted(!isLocalMuted)}
                                style={{
                                    padding: '8px 20px',
                                    fontSize: '13px',
                                    fontWeight: 'bold',
                                    backgroundColor: isLocalMuted ? 'rgba(255, 80, 80, 0.1)' : 'rgba(255, 255, 255, 0.05)',
                                    color: isLocalMuted ? '#f87171' : '#ccc',
                                    border: `1px solid ${isLocalMuted ? 'rgba(255, 80, 80, 0.2)' : 'rgba(255, 255, 255, 0.1)'}`,
                                    borderRadius: '20px',
                                    cursor: 'pointer',
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '8px',
                                    transition: 'all 0.2s'
                                }}
                            >
                                {isLocalMuted ? <><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" /><line x1="23" y1="9" x2="17" y2="15" /><line x1="17" y1="9" x2="23" y2="15" /></svg> UNMUTE MUSIC</> : <><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" /><path d="M19.07 4.93a10 10 0 0 1 0 14.14" /><path d="M15.54 8.46a5 5 0 0 1 0 7.07" /></svg> MUTE MUSIC</>}
                            </button>
                        </div>
                    </div>
                </>
                    )}
            </section>

            {/* RIGHT COLUMN — Queue + Members + Chat */}
            <aside className="room-col-right">
                {gameModeActive ? (
                    /* RIGHT-TOP: Game Info + Participant Scores saat Game Aktif */
                    <>
                        <div className="room-panel game-info-panel" style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                            <h3 className="room-panel-title" style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 'bold', color: 'var(--accent-mint, #2fd69e)', margin: 0 }}>
                                Status Permainan
                            </h3>
                            <div className="game-info-stats" style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '14px', color: '#92c1bf', marginTop: '8px' }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.05)', paddingBottom: '6px' }}>
                                    <span>Target Skor: </span>
                                    <strong style={{ color: '#92c1bf' }}>{gameScoreLimit} Poin</strong>
                                </div>
                                <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.05)', paddingBottom: '6px' }}>
                                    <span>Tipe Audio: </span>
                                    <strong style={{ color: '#92c1bf' }}>{gameSongType}</strong>
                                </div>
                                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                    <span>Waktu Ronde: </span>
                                    <strong style={{ color: timeLeft > 5 ? '#2fd69e' : '#f87171' }}>
                                        {timeLeft > 0 ? `${timeLeft} detik` : 'Waktu Habis!'}
                                    </strong>
                                </div>
                            </div>
                        </div>

                        {/* Daftar Pemain + Skor (Selalu terlihat saat game aktif) */}
                        <div className="room-panel" style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '8px', flex: 1, minHeight: 0, overflow: 'hidden' }}>
                            <h3 className="room-panel-title" style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#fff', margin: 0, fontSize: '13px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.8px' }}>
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M23 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" />
                                </svg>
                                Pemain ({participantScores.length})
                            </h3>
                            <div style={{ overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                {participantScores.length === 0 ? (
                                    <div style={{ textAlign: 'center', color: '#f8f8ffff', fontSize: '13px', padding: '16px' }}>
                                        Menunggu pemain bergabung...
                                    </div>
                                ) : (
                                    participantScores.map((ps, index) => (
                                        <div key={ps.userId} style={{
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'space-between',
                                            padding: '8px 10px',
                                            background: ps.userId === userId
                                                ? 'rgba(47, 214, 158, 0.1)'
                                                : 'rgba(255, 255, 255, 0.04)',
                                            borderRadius: '8px',
                                            border: ps.userId === userId
                                                ? '1px solid rgba(47, 214, 158, 0.2)'
                                                : '1px solid rgba(255, 255, 255, 0.04)',
                                            transition: 'all 0.3s ease',
                                        }}>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                                                <span style={{ fontSize: '16px', flexShrink: 0 }}>
                                                    {index === 0 ? '🥇' : index === 1 ? '🥈' : index === 2 ? '🥉' : '👤'}
                                                </span>
                                                <span style={{
                                                    fontSize: '13px',
                                                    color: ps.userId === userId ? '#2fd69e' : '#e5e5e5',
                                                    fontWeight: ps.userId === userId ? 700 : 500,
                                                    overflow: 'hidden',
                                                    textOverflow: 'ellipsis',
                                                    whiteSpace: 'nowrap',
                                                }}>
                                                    {ps.name}
                                                    {ps.userId === userId && <span style={{ fontSize: '11px', opacity: 0.7 }}> (Kamu)</span>}
                                                </span>
                                            </div>
                                            <span style={{
                                                fontSize: '13px',
                                                fontWeight: 'bold',
                                                color: ps.score > 0 ? '#ffd700' : '#71717a',
                                                flexShrink: 0,
                                                marginLeft: '8px',
                                            }}>
                                                {ps.score} pt
                                            </span>
                                        </div>
                                    ))
                                )}
                            </div>
                        </div>
                    </>
                ) : (
                    <>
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
                                        const memberIsHost = m.id === initialRoomData?.host_id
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
                    </>
                )}

                <div className="room-panel room-chat-panel" style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', padding: '16px' }}>
                    <LiveChat
                        roomId={roomId}
                        userId={userId}
                        userName={userName}
                        isHost={isHost}
                        gameModeActive={gameModeActive}
                        correctGuessers={gameCorrectGuessers}
                        correctAnswer={gameCorrectAnswer}
                    />
                </div>
            </aside>
        </main>

            {/* ===== SETTINGS MODAL ===== */ }
    {/* ===== WINNER MODAL (Modul 10) ===== */ }
    {
        showWinnerModal && (
            <div className="game-modal-overlay">
                <div className="game-modal" style={{ textAlign: 'center', maxWidth: '480px' }}>
                    <div className="game-modal-header" style={{ justifyContent: 'center', borderBottom: 'none', padding: '24px 20px 0' }}>
                        <div style={{ fontSize: '64px', lineHeight: 1 }}>🏆</div>
                    </div>
                    <div className="game-modal-body" style={{ padding: '16px 24px 24px' }}>
                        <h2 style={{
                            fontSize: '24px',
                            fontWeight: 'bold',
                            color: '#ffd700',
                            margin: '0 0 4px 0',
                            textShadow: '0 0 20px rgba(255, 215, 0, 0.3)'
                        }}>
                            🎉 Permainan Selesai!
                        </h2>
                        <p style={{ fontSize: '15px', color: '#a1a1aa', margin: '6px 0 20px 0' }}>
                            Selamat kepada para pemenang yang telah mencapai skor tertinggi!
                        </p>

                        {/* Juara 1, 2, 3 Podium */}
                        {participantScores.length > 0 && (
                            <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'center', gap: '12px', margin: '32px 0 24px', minHeight: '160px' }}>
                                {/* Juara 2 */}
                                {participantScores[1] && (
                                    <div style={{
                                        display: 'flex',
                                        flexDirection: 'column',
                                        alignItems: 'center',
                                        background: 'linear-gradient(180deg, rgba(203, 213, 225, 0.12) 0%, rgba(203, 213, 225, 0.03) 100%)',
                                        border: '1px solid rgba(203, 213, 225, 0.15)',
                                        borderRadius: '12px',
                                        padding: '16px 8px 12px',
                                        width: '100px',
                                        flex: '1',
                                        maxWidth: '110px',
                                        position: 'relative'
                                    }}>
                                        <div style={{ fontSize: '28px', position: 'absolute', top: '-18px' }}>🥈</div>
                                        <div style={{ fontSize: '13px', fontWeight: 'bold', color: '#cbd5e1', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', width: '100%', textAlign: 'center', marginTop: '6px' }}>
                                            {participantScores[1].name}
                                        </div>
                                        <div style={{ fontSize: '12px', color: '#94a3b8', marginTop: '4px' }}>
                                            {participantScores[1].score} Poin
                                        </div>
                                    </div>
                                )}

                                {/* Juara 1 */}
                                {participantScores[0] && (
                                    <div style={{
                                        display: 'flex',
                                        flexDirection: 'column',
                                        alignItems: 'center',
                                        background: 'linear-gradient(180deg, rgba(255, 215, 0, 0.15) 0%, rgba(255, 215, 0, 0.03) 100%)',
                                        border: '2px solid #ffd700',
                                        borderRadius: '16px',
                                        padding: '24px 8px 16px',
                                        width: '110px',
                                        flex: '1.2',
                                        maxWidth: '130px',
                                        position: 'relative',
                                        boxShadow: '0 0 20px rgba(255, 215, 0, 0.1)',
                                        transform: 'scale(1.05)'
                                    }}>
                                        <div style={{ fontSize: '38px', position: 'absolute', top: '-24px' }}>🥇</div>
                                        <div style={{ fontSize: '15px', fontWeight: 'bold', color: '#ffd700', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', width: '100%', textAlign: 'center', marginTop: '6px' }}>
                                            {participantScores[0].name}
                                        </div>
                                        <div style={{ fontSize: '13px', fontWeight: 'bold', color: '#fff', marginTop: '4px' }}>
                                            {participantScores[0].score} Poin
                                        </div>
                                    </div>
                                )}

                                {/* Juara 3 */}
                                {participantScores[2] && (
                                    <div style={{
                                        display: 'flex',
                                        flexDirection: 'column',
                                        alignItems: 'center',
                                        background: 'linear-gradient(180deg, rgba(253, 186, 116, 0.12) 0%, rgba(253, 186, 116, 0.03) 100%)',
                                        border: '1px solid rgba(253, 186, 116, 0.15)',
                                        borderRadius: '12px',
                                        padding: '14px 8px 10px',
                                        width: '100px',
                                        flex: '1',
                                        maxWidth: '110px',
                                        position: 'relative'
                                    }}>
                                        <div style={{ fontSize: '26px', position: 'absolute', top: '-16px' }}>🥉</div>
                                        <div style={{ fontSize: '12px', fontWeight: 'bold', color: '#fdba74', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', width: '100%', textAlign: 'center', marginTop: '6px' }}>
                                            {participantScores[2].name}
                                        </div>
                                        <div style={{ fontSize: '11px', color: '#f97316', marginTop: '4px' }}>
                                            {participantScores[2].score} Poin
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}

                        {/* Final Leaderboard */}
                        <div className="game-leaderboard" style={{ margin: '0 0 16px 0' }}>
                            <h4 className="game-leaderboard-title" style={{ textAlign: 'left' }}>📊 Skor Akhir</h4>
                            <div className="game-leaderboard-list">
                                {participantScores.map((ps, index) => (
                                    <div key={ps.userId} className={`game-leaderboard-item winner-${index + 1}`}>
                                        <span className="game-leaderboard-name">
                                            <span>{index === 0 ? '🥇' : index === 1 ? '🥈' : index === 2 ? '🥉' : '👤'}</span>
                                            {ps.name} {ps.userId === userId ? '(Kamu)' : ''}
                                        </span>
                                        <span className="game-leaderboard-score">{ps.score} Poin</span>
                                    </div>
                                ))}
                            </div>
                        </div>

                        <div style={{ display: 'flex', gap: '12px', justifyContent: 'center' }}>
                            <button
                                onClick={() => setShowWinnerModal(false)}
                                style={{
                                    padding: '10px 24px',
                                    borderRadius: '10px',
                                    background: 'rgba(255,255,255,0.06)',
                                    border: '1px solid rgba(255,255,255,0.15)',
                                    color: '#ccc',
                                    cursor: 'pointer',
                                    fontSize: '14px',
                                    fontWeight: 'bold',
                                }}
                            >
                                Tutup
                            </button>
                            {canManageMusic && (
                                <button
                                    onClick={() => {
                                        setShowWinnerModal(false)
                                        fetchGameMeta()
                                        setShowSettingsModal(true)
                                    }}
                                    className="game-modal-btn"
                                    style={{ margin: 0 }}
                                >
                                    🔄 Main Lagi
                                </button>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        )
    }

    {/* ===== SETTINGS MODAL ===== */ }
    {
        showSettingsModal && (
            <div className="game-modal-overlay" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <div className="game-modal" style={{
                    width: '100%',
                    maxWidth: '420px',
                    background: '#111625',
                    border: '1px solid rgba(255, 255, 255, 0.08)',
                    borderRadius: '24px',
                    padding: '24px',
                    boxShadow: '0 20px 40px rgba(0, 0, 0, 0.4)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '20px'
                }}>
                    {/* Header */}
                    <div className="game-modal-header" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingBottom: '16px', borderBottom: '1px solid rgba(255, 255, 255, 0.06)' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                            <div style={{
                                background: 'rgba(47, 214, 158, 0.15)',
                                borderRadius: '12px',
                                width: '40px',
                                height: '40px',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                color: '#2fd69e',
                                fontSize: '20px'
                            }}>
                                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="6" y1="11" x2="10" y2="11" /><line x1="8" y1="9" x2="8" y2="13" /><line x1="15" y1="12" x2="15.01" y2="12" /><line x1="18" y1="10" x2="18.01" y2="10" /><path d="M17.32 5H6.68a4 4 0 0 0-3.978 3.59c-.006.052-.01.101-.017.152C2.604 9.416 2 14.456 2 16a3 3 0 0 0 3 3c1 0 1.5-.5 2-1l1.414-1.414A2 2 0 0 1 9.828 16h4.344a2 2 0 0 1 1.414.586L17 18c.5.5 1 1 2 1a3 3 0 0 0 3-3c0-1.544-.604-6.584-.685-7.258-.007-.05-.011-.1-.017-.151A4 4 0 0 0 17.32 5z" /></svg>
                            </div>
                            <h3 className="game-modal-title" style={{ margin: 0, fontSize: '18px', fontWeight: 700, color: '#fff' }}>
                                Pengaturan Mode Game
                            </h3>
                        </div>
                        <button
                            onClick={() => setShowSettingsModal(false)}
                            style={{
                                width: '32px',
                                height: '32px',
                                borderRadius: '50%',
                                background: 'rgba(255, 255, 255, 0.06)',
                                border: 'none',
                                color: '#ccc',
                                fontSize: '14px',
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                transition: 'all 0.2s'
                            }}
                        >
                            ✕
                        </button>
                    </div>

                    {/* Body */}
                    <div className="game-modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                        {/* Score Limit (Slider) */}
                        <div className="game-modal-group">
                            <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.8px', color: '#8892b0', marginBottom: '10px' }}>
                                Batas Skor Kemenangan: <span style={{ color: '#2fd69e' }}>{scoreLimitInput} Poin</span>
                            </label>
                            <div style={{ position: 'relative', width: '100%', padding: '0 4px' }}>
                                <input
                                    type="range"
                                    min="50"
                                    max="200"
                                    step="5"
                                    value={scoreLimitInput}
                                    onChange={(e) => setScoreLimitInput(parseInt(e.target.value) || 50)}
                                    style={{
                                        width: '100%',
                                        height: '6px',
                                        borderRadius: '3px',
                                        outline: 'none',
                                        accentColor: '#2fd69e',
                                        cursor: 'pointer',
                                        background: 'rgba(255, 255, 255, 0.1)'
                                    }}
                                />
                                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '6px', fontSize: '10px', color: '#71717a', fontWeight: 'bold' }}>
                                    <span>50</span>
                                    <span>125</span>
                                    <span>200</span>
                                </div>
                            </div>
                        </div>

                        {/* Tipe Audio Putar */}
                        <div className="game-modal-group">
                            <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.8px', color: '#8892b0', marginBottom: '8px' }}>
                                Tipe Audio Putar
                            </label>
                            <div style={{ position: 'relative' }}>
                                <select
                                    value={songTypeInput}
                                    onChange={(e) => setSongTypeInput(e.target.value)}
                                    style={{
                                        width: '100%',
                                        padding: '12px 40px 12px 16px',
                                        backgroundColor: 'rgba(255, 255, 255, 0.03)',
                                        border: '1px solid rgba(255, 255, 255, 0.08)',
                                        borderRadius: '12px',
                                        color: '#fff',
                                        fontSize: '14px',
                                        appearance: 'none',
                                        outline: 'none',
                                        cursor: 'pointer'
                                    }}
                                >
                                    <option value="MUSIC" style={{ background: '#111625' }}>MUSIC (Audio Vokal Asli)</option>
                                    <option value="KARAOKE" style={{ background: '#111625' }}>KARAOKE (Audio Instrumen/Tanpa Vokal)</option>
                                </select>
                                <div style={{ position: 'absolute', right: '16px', top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none', color: '#2fd69e', display: 'flex', alignItems: 'center' }}>
                                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                        <path d="M12 2v20M17 5v14M22 9v6M7 8v8M2 10v4" />
                                    </svg>
                                </div>
                            </div>
                        </div>

                        {/* Filter Negara */}
                        <div className="game-modal-group">
                            <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.8px', color: '#8892b0', marginBottom: '8px' }}>
                                Filter Negara
                            </label>
                            <div style={{ position: 'relative' }}>
                                <select
                                    value={countryInput}
                                    onChange={(e) => setCountryInput(e.target.value)}
                                    style={{
                                        width: '100%',
                                        padding: '12px 40px 12px 16px',
                                        backgroundColor: 'rgba(255, 255, 255, 0.03)',
                                        border: '1px solid rgba(255, 255, 255, 0.08)',
                                        borderRadius: '12px',
                                        color: '#fff',
                                        fontSize: '14px',
                                        appearance: 'none',
                                        outline: 'none',
                                        cursor: 'pointer'
                                    }}
                                >
                                    {countries.length === 0 ? (
                                        <option value="" style={{ background: '#111625' }}>Tidak ada data negara (Isi Bank Lagu dulu)</option>
                                    ) : (
                                        countries.map((c) => (
                                            <option key={c} value={c} style={{ background: '#111625' }}>{c}</option>
                                        ))
                                    )}
                                </select>
                                <div style={{ position: 'absolute', right: '16px', top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none', color: '#2fd69e', display: 'flex', alignItems: 'center' }}>
                                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                        <circle cx="12" cy="12" r="10" />
                                        <line x1="2" y1="12" x2="22" y2="12" />
                                        <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
                                    </svg>
                                </div>
                            </div>
                        </div>

                        {/* Filter Tipe Lagu / Genre */}
                        <div className="game-modal-group">
                            <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.8px', color: '#8892b0', marginBottom: '8px' }}>
                                Filter Tipe Lagu / Genre
                            </label>
                            <div style={{ position: 'relative' }}>
                                <select
                                    value={genreInput}
                                    onChange={(e) => setGenreInput(e.target.value)}
                                    style={{
                                        width: '100%',
                                        padding: '12px 40px 12px 16px',
                                        backgroundColor: 'rgba(255, 255, 255, 0.03)',
                                        border: '1px solid rgba(255, 255, 255, 0.08)',
                                        borderRadius: '12px',
                                        color: '#fff',
                                        fontSize: '14px',
                                        appearance: 'none',
                                        outline: 'none',
                                        cursor: 'pointer'
                                    }}
                                >
                                    {songTypes.length === 0 ? (
                                        <option value="" style={{ background: '#111625' }}>Tidak ada data tipe lagu (Isi Bank Lagu dulu)</option>
                                    ) : (
                                        songTypes.map((t) => (
                                            <option key={t} value={t} style={{ background: '#111625' }}>{t}</option>
                                        ))
                                    )}
                                </select>
                                <div style={{ position: 'absolute', right: '16px', top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none', color: '#2fd69e', display: 'flex', alignItems: 'center' }}>
                                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                        <path d="M9 18V5l12-2v13" />
                                        <circle cx="6" cy="18" r="3" />
                                        <circle cx="18" cy="16" r="3" />
                                    </svg>
                                </div>
                            </div>
                        </div>

                        {/* Submit Button */}
                        <button
                            onClick={handleStartGame}
                            disabled={gameStarting || countries.length === 0}
                            style={{
                                width: '100%',
                                padding: '14px',
                                marginTop: '8px',
                                fontSize: '14px',
                                fontWeight: 'bold',
                                backgroundColor: '#2fd69e',
                                color: '#0e1111',
                                border: 'none',
                                borderRadius: '14px',
                                cursor: 'pointer',
                                transition: 'all 0.2s',
                                boxShadow: '0 4px 14px rgba(47, 214, 158, 0.2)'
                            }}
                        >
                            {gameStarting ? 'Memulai Game...' : 'Mulai Game '}
                        </button>
                    </div>
                </div>
            </div>
        )
    }
        </div >
    )
}

