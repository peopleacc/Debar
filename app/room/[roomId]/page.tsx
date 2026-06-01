import { auth } from '@/lib/auth'
import { redirect } from 'next/navigation'
import { supabaseAdmin } from '@/lib/supabaseAdmin'
import RoomClient from './RoomClient'

export default async function RoomPage({ params }: { params: Promise<{ roomId: string }> }) {
    const { roomId } = await params

    const session = await auth()
    if (!session || !session.user) redirect('/login')

    // Retry loop untuk menghindari race condition saat room baru saja dibuat
    let room = null
    for (let attempt = 0; attempt < 5; attempt++) {
        const { data } = await supabaseAdmin
            .from('rooms')
            .select('*')
            .eq('id', roomId)
            .single()

        if (data) {
            room = data
            break
        }
        // Tunggu sebentar sebelum retry
        await new Promise(res => setTimeout(res, 300))
    }

    if (!room) redirect('/protected')

    const isHost = room.host_id === session.user.id

    return (
        <RoomClient
            roomId={roomId}
            roomCode={room.room_code}
            roomName={room.room_name || ''}
            userId={session.user.id || ''}
            userName={session.user.name ?? ''}
            isHost={isHost}
            initialRoomData={room}
        />
    )
}