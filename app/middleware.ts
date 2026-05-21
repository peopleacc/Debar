import { auth } from '@/lib/auth'
import { NextResponse } from 'next/server'

export default auth((req) => {
    const isLoggedIn = !!req.auth
    const isProtected = req.nextUrl.pathname.startsWith('/protected')
        || req.nextUrl.pathname.startsWith('/room')

    if (isProtected && !isLoggedIn) {
        return NextResponse.redirect(new URL('/login', req.url))
    }

    return NextResponse.next()
})

export const config = {
    matcher: ['/protected/:path*', '/room/:path*'],
}