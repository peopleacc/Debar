import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabaseAdmin'
import { auth } from '@/lib/auth'
import { withRoomLock } from '@/lib/roomMutex'

// Fungsi fuzzy matching sederhana: normalisasi dan cek substring
function normalizeText(text: string): string {
    return text
        .toLowerCase()
        .replace(/[^a-z0-9\s]/gi, '') // hapus karakter spesial
        .replace(/\s+/g, ' ')          // collapse spasi ganda
        .trim()
}

function isAnswerCorrect(userAnswer: string, correctAnswer: string): boolean {
    const normalUser = normalizeText(userAnswer)
    const normalCorrect = normalizeText(correctAnswer)
    
    if (!normalUser || !normalCorrect) return false
    
    // 1. Cek exact match utuh
    if (normalUser === normalCorrect) return true
    
    // 2. Cek pecahan berdasarkan tanda strip "-" (misal: Hindia - Cincin)
    const parts = correctAnswer.split('-').map(p => normalizeText(p)).filter(Boolean)
    for (const part of parts) {
        if (part.length < 3) continue
        
        // Hapus suffix/kata umum dalam bank lagu
        const cleanPart = part
            .replace(/\b(lagu|lirik|lyrics|video|audio|karaoke|original)\b/gi, '')
            .replace(/\s+/g, ' ')
            .trim()
            
        if (cleanPart.length >= 3) {
            if (normalUser === cleanPart || normalUser.includes(cleanPart) || (cleanPart.length >= 4 && cleanPart.includes(normalUser))) {
                return true
            }
        }
    }

    // 3. Bersihkan judul asli secara utuh
    const cleanCorrect = normalCorrect
        .replace(/\b(lagu|lirik|lyrics|video|audio|karaoke|original)\b/gi, '')
        .replace(/\s+/g, ' ')
        .trim()

    if (cleanCorrect.length >= 3) {
        if (normalUser === cleanCorrect || normalUser.includes(cleanCorrect) || (cleanCorrect.length >= 4 && cleanCorrect.includes(normalUser))) {
            return true
        }
    }
    
    // 4. Levenshtein distance tolerance
    if (cleanCorrect.length >= 5) {
        const dist = levenshteinDistance(normalUser, cleanCorrect)
        if (dist <= 2) return true
    }
    
    return false
}

function levenshteinDistance(a: string, b: string): number {
    const m = a.length, n = b.length
    const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0))
    for (let i = 0; i <= m; i++) dp[i][0] = i
    for (let j = 0; j <= n; j++) dp[0][j] = j
    for (let i = 1; i <= m; i++) {
        for (let j = 1; j <= n; j++) {
            dp[i][j] = Math.min(
                dp[i - 1][j] + 1,
                dp[i][j - 1] + 1,
                dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)
            )
        }
    }
    return dp[m][n]
}

// Sistem poin: Penebak ke-1 = 10pt, ke-2 = 8pt, ke-3 = 7pt, ke-4 = 6pt, ke-5 = 6pt, ke-6+ = 5pt
function getPointsForRank(rank: number): number {
    if (rank === 1) return 10
    if (rank === 2) return 8
    if (rank === 3) return 7
    if (rank <= 5) return 6
    return 5
}

export async function POST(req: Request) {
    try {
        const session = await auth()
        if (!session?.user?.id) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
        }

        const body = await req.json()
        const { roomId, userId, userName, guess } = body

        if (!roomId || !userId || !guess?.trim()) {
            return NextResponse.json(
                { error: 'Missing required fields' },
                { status: 400 }
            )
        }

        // Tolak kalau userId di body bukan milik sesi yang login — tanpa ini, siapa pun bisa
        // menebak "atas nama" user lain (userId dipalsukan) dan membuat entri di
        // game_correct_guessers untuk user yang sebenarnya tidak menebak apa-apa.
        if (userId !== session.user.id) {
            return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
        }

        const trimmedGuess = guess.trim().slice(0, 500)

        // Semua operasi baca-ubah-tulis untuk room ini diserialkan lewat mutex per-room agar
        // dua tebakan benar yang datang nyaris bersamaan tidak saling membaca state basi dan
        // saling menimpa write satu sama lain (sebelumnya ini menyebabkan salah satu penebak
        // hilang dari game_correct_guessers, sehingga "semua pemain sudah menjawab" tidak
        // akan pernah true dan ronde macet sampai timeout).
        return await withRoomLock(roomId, async () => {
            // 1. Cek apakah game mode aktif di room ini
            const { data: room, error: roomError } = await supabaseAdmin
                .from('rooms')
                .select('game_mode_active, game_correct_answer, game_correct_guessers, game_score_limit, game_round_end_at')
                .eq('id', roomId)
                .single()

            if (roomError || !room) {
                return NextResponse.json({ error: 'Room tidak ditemukan' }, { status: 404 })
            }

            if (!room.game_mode_active || !room.game_correct_answer) {
                return NextResponse.json({ error: 'Mode game tidak aktif' }, { status: 400 })
            }

            // 2. Cek apakah waktu ronde masih berlaku (wajib tidak null dan belum expired)
            if (!room.game_round_end_at) {
                return NextResponse.json({ error: 'Ronde belum dimulai' }, { status: 400 })
            }

            const roundEnd = new Date(room.game_round_end_at).getTime()
            if (Date.now() > roundEnd) {
                return NextResponse.json({ error: 'Waktu ronde ini sudah habis!' }, { status: 400 })
            }

            // 3. Cek apakah user sudah menjawab benar di ronde ini
            const existingGuessers: string[] = room.game_correct_guessers || []
            if (existingGuessers.includes(userId)) {
                return NextResponse.json({ error: 'Anda sudah menebak benar di ronde ini!' }, { status: 400 })
            }

            // 4. Cocokkan jawaban dengan game_correct_answer
            if (!isAnswerCorrect(trimmedGuess, room.game_correct_answer)) {
                // Jawaban salah
                return NextResponse.json({ correct: false })
            }

            // === JAWABAN BENAR! ===

            // 5. Hitung rank penebak dan tentukan poin, lalu simpan ke game_correct_guessers
            const newRank = existingGuessers.length + 1
            const points = getPointsForRank(newRank)
            const updatedGuessers = [...existingGuessers, userId]

            await supabaseAdmin
                .from('rooms')
                .update({ game_correct_guessers: updatedGuessers })
                .eq('id', roomId)

            // 6. Tambahkan poin ke game_score peserta di database.
            // Pakai upsert (bukan update) karena baris room_participants milik user ini bisa
            // saja belum sempat dibuat oleh heartbeat (heartbeat berjalan fire-and-forget setiap
            // 10 detik), sehingga UPDATE biasa akan diam-diam gagal (0 baris ter-update) dan
            // poinnya hilang meski chat sudah mengumumkan skornya.
            const { data: participant } = await supabaseAdmin
                .from('room_participants')
                .select('game_score')
                .eq('room_id', roomId)
                .eq('user_id', userId)
                .single()

            const finalScore = (participant?.game_score ?? 0) + points

            await supabaseAdmin
                .from('room_participants')
                .upsert(
                    {
                        room_id: roomId,
                        user_id: userId,
                        game_score: finalScore,
                        last_active_at: new Date().toISOString(),
                    },
                    { onConflict: 'room_id,user_id' }
                )

            // 7. Kirim pesan sistem otomatis ke chat room
            await supabaseAdmin
                .from('room_chats')
                .insert({
                    room_id: roomId,
                    user_id: 'SYSTEM',
                    user_name: '🎉 SISTEM',
                    message: `✅ ${userName} menebak benar! (+${points} poin, total: ${finalScore}) — Penebak ke-${newRank}`,
                })

            // 8. Cek apakah skor sudah mencapai batas kemenangan
            if (finalScore >= room.game_score_limit) {
                // Pemain ini menang! Set game_mode_active = false
                await supabaseAdmin
                    .from('rooms')
                    .update({
                        game_mode_active: false,
                        game_round_end_at: null,
                        // Simpan info pemenang di game_correct_answer agar bisa ditampilkan di modal
                        game_correct_answer: `WINNER:${userName}:${finalScore}`,
                    })
                    .eq('id', roomId)

                // Kirim pesan sistem pemenang
                await supabaseAdmin
                    .from('room_chats')
                    .insert({
                        room_id: roomId,
                        user_id: 'SYSTEM',
                        user_name: '🏆 PEMENANG',
                        message: `🎊🎊🎊 ${userName} MEMENANGKAN GAME dengan skor ${finalScore} poin! Selamat! 🎊🎊🎊`,
                    })
            }

            return NextResponse.json({ correct: true, points, rank: newRank })
        })
    } catch (error: any) {
        console.error('Guess API error:', error)
        return NextResponse.json({ error: error.message || 'Unknown error' }, { status: 500 })
    }
}
