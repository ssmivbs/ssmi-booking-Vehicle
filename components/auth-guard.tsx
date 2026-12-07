'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/components/auth-provider'
import { LoadingShell } from '@/components/loading-shell'
import { AwaitingApproval } from '@/components/awaiting-approval'
import { isAdminRole, type Role } from '@/lib/booking-data'

/**
 * Sends signed-out visitors to /login, and non-admins away from admin pages.
 * This only controls what the UI shows — the real protection is firestore.rules.
 */
export function AuthGuard({ role, children }: { role?: Role; children: React.ReactNode }) {
  const router = useRouter()
  const { loading, firebaseUser, profile } = useAuth()

  const allowed = !!firebaseUser && !!profile && (role !== 'admin' || isAdminRole(profile.role))

  useEffect(() => {
    if (loading) return
    if (!firebaseUser || !profile) router.replace('/login')
    else if (role === 'admin' && !isAdminRole(profile.role)) router.replace('/')
  }, [loading, firebaseUser, profile, role, router])

  if (loading || !allowed) return <LoadingShell />
  // Admins are never locked out; everyone else needs an approved ("active") account.
  const approved = isAdminRole(profile?.role) || !profile?.status || profile.status === 'active'
  if (!approved) return <AwaitingApproval />
  return <>{children}</>
}
