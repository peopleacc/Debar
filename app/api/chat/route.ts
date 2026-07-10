import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabaseAdmin'

export async function POST(req: Request) {
    try {
        const body = await req.json()
        const { roomId, userId, userName, message } = body

        if (!roomId || !userId || !message?.trim()) {
            return NextResponse.json(
                { error: 'Missing required fields', received: { roomId: !!roomId, userId: !!userId, message: !!message } },
                { status: 400 }
            )
        }

        const trimmedMessage = message.trim().slice(0, 500)

        // Simpan pesan chat ke database
        const { data: chatData, error: chatError } = await supabaseAdmin
            .from('room_chats')
            .insert({
                room_id: roomId,
                user_id: userId,
                user_name: userName || 'Anonim',
                message: trimmedMessage,
            })
            .select()
            .single()

        if (chatError) {
            console.error('Supabase insert error:', JSON.stringify(chatError))
            return NextResponse.json({ error: 'Gagal mengirim pesan' }, { status: 500 })
        }

        return NextResponse.json(chatData)
    } catch (error: any) {
        console.error('Chat API catch error:', error)
        return NextResponse.json({ error: error.message || 'Unknown error' }, { status: 500 })
    }
}
