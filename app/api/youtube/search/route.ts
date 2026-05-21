import { NextResponse } from 'next/server'
// Menggunakan youtube-search-api karena youtube-sr memiliki bug 'browseId' pada lagu tertentu
import yts from 'youtube-search-api'

export async function GET(req: Request) {
    const { searchParams } = new URL(req.url)
    let query = searchParams.get('q')
    if (!query) return NextResponse.json({ error: 'Query kosong' }, { status: 400 })

    // Opsi Pintar: Tambahkan "lyrics" secara otomatis jika tidak ada kata kunci khusus
    const lowerQuery = query.toLowerCase()
    const specialKeywords = ['live', 'cover', 'karaoke', 'instrumental', 'remix', 'official audio', 'lyrics', 'lirik']
    const hasSpecialKeyword = specialKeywords.some(keyword => lowerQuery.includes(keyword))
    
    if (!hasSpecialKeyword) {
        query = `lirik lagu ${query}`
    }

    try {
        const result = await yts.GetListByKeyword(query, false, 8, [{type: 'video'}])
        
        // Filter result yang valid
        const videos = (result.items || [])
            .filter((v: any) => v.id && v.title)
            .map((v: any) => ({
                videoId: v.id,
                title: v.title,
                author: v.channelTitle || 'Unknown',
                thumbnail: v.thumbnail?.thumbnails?.[0]?.url || '',
                duration: v.length?.simpleText || '0:00',
            }))

        return NextResponse.json(videos)
    } catch (error) {
        console.error('YouTube search error:', error)
        return NextResponse.json({ error: 'Gagal mencari lagu' }, { status: 500 })
    }
}