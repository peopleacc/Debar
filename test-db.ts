import { createClient } from '@supabase/supabase-js'
import dotenv from 'dotenv'

dotenv.config({ path: '.env' })

const supabaseAdmin = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
)

async function test() {
    const { data, error } = await supabaseAdmin.from('room_queue').select('*').limit(1)
    console.log("SELECT result:", data, error)
    
    const insertData = {
        room_id: "7d0d0824-3860-449e-ba63-0a75a59c0fb1", // random uuid
        youtube_video_id: "test",
        title: "test",
        artist: "test",
        cover_url: "test",
        added_by: "7d0d0824-3860-449e-ba63-0a75a59c0fb1", // random uuid
        status: "PENDING"
    }
    
    const { data: iData, error: iError } = await supabaseAdmin.from('room_queue').insert([insertData])
    console.log("INSERT result:", iData, iError)
}

test()
