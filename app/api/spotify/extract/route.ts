import { NextResponse } from 'next/server'
import yts from 'youtube-search-api'

const spotifyUrlInfo = require('spotify-url-info')
const { getTracks } = spotifyUrlInfo(fetch)

export async function POST(req: Request) {
    const { url } = await req.json()

    let tracks
    try {
        tracks = await getTracks(url)
    } catch {
        return NextResponse.json({ error: 'URL Spotify tidak valid' }, { status: 400 })
    }

    // Convert setiap track name → cari YouTube ID-nya
    const results = await Promise.all(
        tracks.slice(0, 50).map(async (track: any) => {
            const query = `lirik lagu ${track.name} ${track.artists?.[0]?.name ?? ''}`
            
            try {
                const result = await yts.GetListByKeyword(query, false, 1, [{type: 'video'}])
                const video = result.items?.[0]
                
                return {
                    youtube_video_id: video?.id ?? null,
                    title: track.name,
                    artist: track.artists?.[0]?.name ?? '',
                    cover_url: track.album?.images?.[0]?.url ?? '',
                }
            } catch (err) {
                return {
                    youtube_video_id: null,
                    title: track.name,
                    artist: track.artists?.[0]?.name ?? '',
                    cover_url: track.album?.images?.[0]?.url ?? '',
                }
            }
        })
    )

    // Filter yang tidak ketemu YouTube ID-nya
    return NextResponse.json(results.filter((r) => r.youtube_video_id))
}