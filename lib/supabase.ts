import { createClient } from '@supabase/supabase-js'

// Client biasa untuk dipanggil di Browser (tunduk pada RLS keamanan)
export const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)
