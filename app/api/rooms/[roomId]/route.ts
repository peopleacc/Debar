import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabaseAdmin'

export async function GET(req: Request, { params }: { params: Promise<{ roomId: string }> }) {
    const { roomId } = await params

    if (!roomId) return NextResponse.json({ error: 'roomId required' }, { status: 400 })

    const { data, error } = await supabaseAdmin
        .from('rooms')
        .select('*')
        .eq('id', roomId)
        .single()

    if (error) return NextResponse.json({ error }, { status: 500 })
    return NextResponse.json(data)
}
