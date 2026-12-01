'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Bell, CalendarDays, LogOut, Settings, ShieldCheck, User } from 'lucide-react'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useAuth } from '@/components/auth-provider'
import { type Role, useBookingStore } from '@/components/booking-store'
import { ProfileDialog } from '@/components/profile-dialog'
import { initialsOf } from '@/lib/booking-data'

export function BrandMark({ className }: { className?: string }) {
  return (
    <div className={className}>
      <div className="flex items-center gap-2.5">
        <img src="/ssmi-icon.png" alt="" aria-hidden="true" className="size-9 shrink-0" />
        <div className="flex flex-col leading-tight">
          <span className="text-sm font-semibold tracking-tight">ລະບົບຈອງລົດ ສກຈຮ ສີນຊັບເມືອງເໜືອ</span>
          <span className="text-xs opacity-70">SSMI Booking Car</span>
        </div>
      </div>
    </div>
  )
}

export function AppNavbar({ role = 'user' }: { role?: Role }) {
  const router = useRouter()
  const { bookings, user } = useBookingStore()
  const { signOut } = useAuth()
  const pendingCount = bookings.filter((b) => b.status === 'pending').length
  const [profileOpen, setProfileOpen] = useState(false)
  const roleLabel = user.role === 'admin' ? 'ຜູ້ດູແລລະບົບ' : 'ພະນັກງານ'

  return (
    <header className="bg-primary text-primary-foreground">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
        <Link href="/" aria-label="ໜ້າຫຼັກ">
          <BrandMark />
        </Link>

        <div className="flex items-center gap-2 sm:gap-3">
          {user.role === 'admin' && (
            <Button
              variant="ghost"
              size="sm"
              render={<Link href={role === 'admin' ? '/' : '/admin'} />}
              nativeButton={false}
            >
              {role === 'admin' ? <CalendarDays data-icon="inline-start" /> : <ShieldCheck data-icon="inline-start" />}
              <span className="hidden sm:inline">{role === 'admin' ? 'ຈອງລົດ' : 'ຜູ້ດູແລລະບົບ'}</span>
            </Button>
          )}

          {role === 'admin' && (
            <Button variant="ghost" size="icon" className="relative hidden sm:inline-flex" aria-label={`ມີ ${pendingCount} ຄຳຮ້ອງລໍຖ້າອະນຸມັດ`}>
              <Bell />
              {pendingCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 flex size-4 items-center justify-center rounded-full bg-destructive text-[10px] font-semibold text-white">
                  {pendingCount}
                </span>
              )}
            </Button>
          )}

          <DropdownMenu>
            <DropdownMenuTrigger
              render={<Button variant="ghost" className="h-10 gap-2 px-1.5 sm:px-2" />}
              aria-label="ເປີດເມນູໂປຣໄຟລ໌"
            >
              <Avatar className="size-8">
                {user.photoURL && <AvatarImage src={user.photoURL} alt="" />}
                <AvatarFallback className="bg-primary-foreground/20 text-xs font-semibold text-primary-foreground">
                  {initialsOf(user.name)}
                </AvatarFallback>
              </Avatar>
              <span className="hidden flex-col items-start leading-tight md:flex">
                <span className="text-sm font-medium">{user.name}</span>
                <span className="text-xs text-primary-foreground/70">{user.department}</span>
              </span>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-[min(20rem,calc(100vw-2rem))] p-1.5">
              <DropdownMenuGroup>
                <DropdownMenuLabel className="flex items-center gap-3 p-2.5">
                  <Avatar className="size-12">
                    {user.photoURL && <AvatarImage src={user.photoURL} alt="" />}
                    <AvatarFallback className="bg-primary/10 text-base font-semibold text-primary">
                      {initialsOf(user.name)}
                    </AvatarFallback>
                  </Avatar>
                  <span className="flex min-w-0 flex-col gap-1">
                    <span className="truncate text-base font-semibold text-foreground">{user.name}</span>
                    <span className="truncate text-xs font-normal text-muted-foreground">{user.email}</span>
                    <span className="flex flex-wrap items-center gap-1.5">
                      <Badge variant={user.role === 'admin' ? 'default' : 'secondary'}>{roleLabel}</Badge>
                      {user.department && (
                        <span className="truncate text-xs font-normal text-muted-foreground">{user.department}</span>
                      )}
                    </span>
                  </span>
                </DropdownMenuLabel>
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
              {user.role === 'admin' && (
                <>
                  <DropdownMenuGroup>
                    <DropdownMenuItem onClick={() => router.push(role === 'admin' ? '/' : '/admin')}>
                      {role === 'admin' ? <CalendarDays /> : <ShieldCheck />}
                      {role === 'admin' ? 'ໜ້າຈອງລົດ' : 'ໜ້າຜູ້ດູແລລະບົບ'}
                    </DropdownMenuItem>
                  </DropdownMenuGroup>
                  <DropdownMenuSeparator />
                </>
              )}
              <DropdownMenuGroup>
                <DropdownMenuItem className="py-2" onClick={() => setProfileOpen(true)}>
                  <User />
                  ໂປຣໄຟລ໌ຂອງຂ້ອຍ
                </DropdownMenuItem>
                <DropdownMenuItem>
                  <Settings />
                  ຕັ້ງຄ່າ
                </DropdownMenuItem>
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
              <DropdownMenuGroup>
                <DropdownMenuItem variant="destructive" onClick={async () => {
                    await signOut()
                    router.replace('/login')
                  }}>
                  <LogOut />
                  ອອກຈາກລະບົບ
                </DropdownMenuItem>
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>
          <ProfileDialog profile={user} open={profileOpen} onOpenChange={setProfileOpen} />
        </div>
      </div>
    </header>
  )
}
