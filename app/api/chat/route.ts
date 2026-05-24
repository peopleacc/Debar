import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabaseAdmin'

export async function POST(req: Request) {
    try {
        const body = await req.json()
        const { roomId, userId, userName, message } = body

        console.log('Chat API received:', { roomId, userId, userName, message: message?.slice(0, 20) })

        if (!roomId || !userId || !message?.trim()) {
            return NextResponse.json(
                { error: 'Missing required fields', received: { roomId: !!roomId, userId: !!userId, message: !!message } },
                { status: 400 }
            )
        }

        const { data, error } = await supabaseAdmin
            .from('room_chats')
            .insert({
                room_id: roomId,
                user_id: userId,
                user_name: userName || 'Anonim',
                message: message.trim().slice(0, 500),
            })
            .select()
            .single()

        if (error) {
            console.error('Supabase insert error:', JSON.stringify(error))
            return NextResponse.json(
                { error: error.message, code: error.code, details: error.details, hint: error.hint },
                { status: 500 }
            )
        }

        return NextResponse.json(data)
    } catch (error: any) {
        console.error('Chat API catch error:', error)
        return NextResponse.json({ error: error.message || 'Unknown error' }, { status: 500 })
    }
}
