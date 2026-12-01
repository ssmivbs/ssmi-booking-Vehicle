'use client'

import { AppNavbar } from '@/components/app-navbar'
import { AuthGuard } from '@/components/auth-guard'
import { BookingProvider } from '@/components/booking-store'
import { LoadingShell } from '@/components/loading-shell'
import { UserPortal } from '@/components/user/user-portal'

export default function Page() {
  return (
    <AuthGuard>
      <BookingProvider fallback={<LoadingShell />}>
        <div className="min-h-svh bg-background">
          <AppNavbar role="user" />
          <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
            <UserPortal />
          </main>
        </div>
      </BookingProvider>
    </AuthGuard>
  )
}
