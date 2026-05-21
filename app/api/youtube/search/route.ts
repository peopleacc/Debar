import { NextResponse } from 'next/server'
import YouTube from 'youtube-sr'

export async function GET(req: Request) {
    const { searchParams } = new URL(req.url)
    const query = searchParams.get('q')

    if (!query) return NextResponse.json({ error: 'Query kosong' }, { status: 400 })

    try {
        const result = await YouTube.search(query, { limit: 8, type: 'video' })
        
        const videos = result.map((v: any) => ({
            videoId: v.id,
            title: v.title,
            author: v.channel?.name || 'Unknown',
            thumbnail: v.thumbnail?.url || '',
            duration: v.durationFormatted,
        }))

        return NextResponse.json(videos)
    } catch (error) {
        console.error('YouTube search error:', error)
        return NextResponse.json({ error: 'Gagal mencari lagu' }, { status: 500 })
    }
}