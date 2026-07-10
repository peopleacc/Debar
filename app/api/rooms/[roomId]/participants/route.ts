import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabaseAdmin'

export async function GET(req: Request, { params }: { params: Promise<{ roomId: string }> }) {
    try {
        const { roomId } = await params
        if (!roomId) return NextResponse.json({ error: 'Room ID required' }, { status: 400 })

        // 1. Ambil data skor & user_id dari room_participants menggunakan admin (bypass RLS)
        // Hanya peserta yang masih aktif (heartbeat < 30 detik lalu) yang dihitung, agar
        // peserta yang crash/keluar tanpa sempat leave tidak nyangkut selamanya di leaderboard
        // dan tidak memblokir pengecekan "semua pemain sudah menjawab" di mode game.
        const thirtySecondsAgo = new Date(Date.now() - 30_000).toISOString()
        const { data: participants, error: participantsError } = await supabaseAdmin
            .from('room_participants')
            .select('user_id, game_score')
            .eq('room_id', roomId)
            .gt('last_active_at', thirtySecondsAgo)

        if (participantsError) throw participantsError

        const pList = participants || []

        // 2. Ambil user_id yang bukan guest untuk dicari namanya di tabel users
        const registeredUserIds = pList
            .map((p: any) => p.user_id)
            .filter((id: string) => id && !id.startsWith('guest_'))

        let usersMap: Record<string, string> = {}
        if (registeredUserIds.length > 0) {
            const { data: usersData, error: usersError } = await supabaseAdmin
                .from('users')
                .select('id, name')
                .in('id', registeredUserIds)

            if (!usersError && usersData) {
                usersData.forEach((u: any) => {
                    usersMap[u.id] = u.name
                })
            }
        }

        // 3. Gabungkan data skor dengan nama yang sesuai
        const scores = pList.map((p: any) => {
            let name = 'Guest User'
            if (p.user_id) {
                if (p.user_id.startsWith('guest_')) {
                    const num = p.user_id.split('_')[1] || ''
                    name = `Guest ${num}`
                } else {
                    name = usersMap[p.user_id] || 'Registered User'
                }
            }
            return {
                userId: p.user_id,
                name,
                score: p.game_score ?? 0
            }
        })

        scores.sort((a, b) => b.score - a.score)
        return NextResponse.json(scores)
    } catch (err: any) {
        console.error('API room participants error:', err)
        return NextResponse.json({ error: err.message }, { status: 500 })
    }
}
