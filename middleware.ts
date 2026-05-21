import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

export function middleware(request: NextRequest) {
    const { pathname } = request.nextUrl

    if (pathname.startsWith('/room/')) {
        const segments = pathname.split('/')
        const roomId = segments[2]

        // Cek apakah user punya cookie akses ke room ini
        // Cookie ini di-set saat: buat room, join via kode, atau verifikasi password
        if (roomId) {
            const hasAccess = request.cookies.get(`room_access_${roomId}`)
            if (!hasAccess) {
                // Tidak punya akses → kembali ke dashboard
                return NextResponse.redirect(new URL('/protected', request.url))
            }
        }
    }

    return NextResponse.next()
}

export const config = {
    matcher: ['/room/:path*'],
}
