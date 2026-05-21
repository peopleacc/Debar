import NextAuth from 'next-auth'
import GoogleProvider from 'next-auth/providers/google'
import CredentialsProvider from 'next-auth/providers/credentials'
import { createClient } from '@supabase/supabase-js'

const supabaseAdmin = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export const { handlers, auth, signIn, signOut } = NextAuth({
    providers: [
        GoogleProvider({
            clientId: process.env.GOOGLE_CLIENT_ID!,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
        }),
        CredentialsProvider({
            name: 'Guest',
            credentials: {},
            async authorize() {
                const randomId = Math.floor(Math.random() * 10000)
                const guestId = `guest_${randomId}`
                
                return {
                    id: guestId,
                    name: `Guest ${randomId}`,
                    email: `${guestId}@guest.local`, // Fake email
                    image: `https://ui-avatars.com/api/?name=Guest+${randomId}&background=random`,
                }
            }
        })
    ],
    callbacks: {
        async signIn({ user, account }) {
            // Jika login pakai Google, simpan ke database
            if (account?.provider === 'google') {
                await supabaseAdmin.from('users').upsert({
                    id: user.id,
                    name: user.name,
                    email: user.email,
                    image: user.image,
                }, { onConflict: 'email' })
            }
            // Jika guest, langsung lolos tanpa simpan ke database
            return true
        },
        async session({ session, token }) {
            // Kita sudah simpan id di JWT token
            session.user.id = token.id as string
            
            // Jika bukan guest, kita bisa ambil data tambahan dari DB (seperti is_premium)
            if (session.user.email && !session.user.email.endsWith('@guest.local')) {
                const { data } = await supabaseAdmin
                    .from('users')
                    .select('is_premium')
                    .eq('email', session.user.email)
                    .single()
    
                if (data) {
                    (session.user as any).isPremium = data.is_premium
                }
            }
            return session
        },
        async jwt({ token, user }) {
            if (user) {
                token.id = user.id
            }
            return token
        },
    },
    session: {
        strategy: 'jwt', // pakai JWT bukan database session
    },
    pages: {
        signIn: '/login',
    },
})


