import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabaseAdmin'

export async function POST(req: Request) {
    const { roomId, currentTimestamp } = await req.json()

    if (!roomId) return NextResponse.json({ error: 'roomId required' }, { status: 400 })

    const { error } = await supabaseAdmin
        .from('rooms')
        .update({ playback_position: currentTimestamp ?? 0 })
        .eq('id', roomId)

    if (error) return NextResponse.json({ error }, { status: 500 })
    return NextResponse.json({ ok: true })
}

