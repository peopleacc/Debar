import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabaseAdmin'
import { auth } from '@/lib/auth'

export async function POST(req: Request) {
    const session = await auth()
    if (!session?.user?.id) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Guest tidak bisa ganti nama
    if (session.user.id.startsWith('guest_')) {
        return NextResponse.json({ error: 'Tamu tidak bisa mengubah profil' }, { status: 403 })
    }

    const { name } = await req.json()
    if (!name?.trim() || name.trim().length < 2) {
        return NextResponse.json({ error: 'Nama minimal 2 karakter' }, { status: 400 })
    }

    const { error } = await supabaseAdmin
        .from('users')
        .update({ name: name.trim().slice(0, 40) })
        .eq('id', session.user.id)

    if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ success: true, name: name.trim().slice(0, 40) })
}
