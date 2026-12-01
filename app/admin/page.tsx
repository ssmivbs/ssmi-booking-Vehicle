'use client'

import { AppNavbar } from '@/components/app-navbar'
import { AuthGuard } from '@/components/auth-guard'
import { BookingProvider } from '@/components/booking-store'
import { LoadingShell } from '@/components/loading-shell'
import { AdminDashboard } from '@/components/admin/admin-dashboard'

export default function AdminPage() {
  return (
    <AuthGuard role="admin">
      <BookingProvider fallback={<LoadingShell />}>
        <div className="min-h-svh bg-background">
          <AppNavbar role="admin" />
          <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
            <AdminDashboard />
          </main>
        </div>
      </BookingProvider>
    </AuthGuard>
  )
}
