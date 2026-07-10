import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabaseAdmin'

export async function GET() {
    try {
        const { data: countriesData, error: countriesErr } = await supabaseAdmin
            .from('game_quiz_songs')
            .select('country')
            
        if (countriesErr) throw countriesErr

        const { data: typesData, error: typesErr } = await supabaseAdmin
            .from('game_quiz_songs')
            .select('song_type')

        if (typesErr) throw typesErr

        // Normalisasi ke Title Case (misal: "pop" -> "Pop") untuk menghindari duplikasi karena perbedaan casing
        const normalize = (val: string) => {
            const clean = val.trim()
            if (!clean) return ''
            return clean.charAt(0).toUpperCase() + clean.slice(1).toLowerCase()
        }

        const countries = Array.from(new Set(
            (countriesData || [])
                .map((c: any) => c.country)
                .filter(Boolean)
                .map(normalize)
                .filter(Boolean)
        )).sort()

        const songTypes = Array.from(new Set(
            (typesData || [])
                .map((t: any) => t.song_type)
                .filter(Boolean)
                .map(normalize)
                .filter(Boolean)
        )).sort()

        return NextResponse.json({
            countries,
            songTypes
        })
    } catch (err: any) {
        return NextResponse.json({ error: err.message }, { status: 500 })
    }
}
