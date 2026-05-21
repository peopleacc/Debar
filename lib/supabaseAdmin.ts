import { createClient } from '@supabase/supabase-js'

// Client Admin HANYA BOLEH dipanggil di dalam file backend (Server/API Route)
// Client ini kebal/melewati aturan RLS Supabase.
export const supabaseAdmin = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
)
