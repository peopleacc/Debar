import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
    'https://rczglwulqlnonivwpadw.supabase.co',
    'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJjemdsd3VscWxub25pdndwYWR3Iiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc3OTIzOTQwOCwiZXhwIjoyMDk0ODE1NDA4fQ.2t4xkjhhZDNiWdPWf15tgKAwf-sPlzLzDFTa3LEXjws'
)

async function run() {
    const { data, error } = await supabase.from('rooms').select('*').limit(1)
    if (error) console.error(error)
    else console.log("Rooms Table Schema:", Object.keys(data[0] || {}))
}

run()
