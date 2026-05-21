import { NextResponse } from 'next/server'
import yts from 'yt-search'

export async function GET(req: Request) {
    const { searchParams } = new URL(req.url)
    const query = searchParams.get('q')

    if (!query) return NextResponse.json({ error: 'Query kosong' }, { status: 400 })

    const result = await yts(query)
    const videos = result.videos.slice(0, 8).map((v: any) => ({
        videoId: v.videoId,
        title: v.title,
        author: v.author.name,
        thumbnail: v.thumbnail,
        duration: v.timestamp,
    }))

    return NextResponse.json(videos)
}