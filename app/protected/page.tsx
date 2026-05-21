import { auth } from '@/lib/auth'
import { redirect } from 'next/navigation'
import DashboardClient from './DashboardClient'

export default async function ProtectedPage() {
    const session = await auth()
    if (!session) redirect('/login')

    return <DashboardClient session={session} />
}