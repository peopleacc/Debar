import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
    'https://rczglwulqlnonivwpadw.supabase.co',
    'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJjemdsd3VscWxub25pdndwYWR3Iiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc3OTIzOTQwOCwiZXhwIjoyMDk0ODE1NDA4fQ.2t4xkjhhZDNiWdPWf15tgKAwf-sPlzLzDFTa3LEXjws'
)

async function run() {
    // There is no query to get all tables easily from rest API without pgtap or introspection
    // But we can check if a table like "co_hosts", "users", "room_users" exists
    const tables = ['users', 'queue', 'room_users']
    for (const t of tables) {
        const { error } = await supabase.from(t).select('*').limit(1)
        if (error) console.log(`${t}: Not found (${error.message})`)
        else console.log(`${t}: Exists!`)
    }
}

run()
