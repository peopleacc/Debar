import { NextResponse } from 'next/server'
import YouTube from 'youtube-sr'

export async function GET(req: Request) {
    const { searchParams } = new URL(req.url)
    const query = searchParams.get('q')

    if (!query) return NextResponse.json({ error: 'Query kosong' }, { status: 400 })

    try {
        let result
        try {
            result = await YouTube.search(query, { limit: 8, type: 'video' })
        } catch (err) {
            // Fallback jika YouTube mengubah struktur HTML dan type: 'video' error
            result = await YouTube.search(query, { limit: 8 })
        }
        
        // Filter result yang valid
        const videos = result
            .filter((v: any) => v.id && v.title)
            .map((v: any) => ({
                videoId: v.id,
                title: v.title,
                author: v.channel?.name || 'Unknown',
                thumbnail: v.thumbnail?.url || '',
                duration: v.durationFormatted || '0:00',
            }))

        return NextResponse.json(videos)
    } catch (error) {
        console.error('YouTube search error:', error)
        return NextResponse.json({ error: 'Gagal mencari lagu' }, { status: 500 })
    }
}