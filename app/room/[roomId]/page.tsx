import { auth } from '@/lib/auth'
import { redirect } from 'next/navigation'
import { supabaseAdmin } from '@/lib/supabaseAdmin'
import RoomClient from './RoomClient'

export default async function RoomPage({ params }: { params: Promise<{ roomId: string }> }) {
    const { roomId } = await params
    
    const session = await auth()
    if (!session || !session.user) redirect('/login')

    // Cek apakah user ini adalah Host
    const { data: room } = await supabaseAdmin
        .from('rooms')
        .select('host_id, room_code, room_name')
        .eq('id', roomId)
        .single()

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
        />
    )
}