'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Bell, CalendarDays, LogOut, MapPin, Settings, ShieldCheck, User } from 'lucide-react'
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
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { ALL_BRANCHES, BRANCHES, ROLE_LABELS, initialsOf, isAdminRole, isSuperAdmin } from '@/lib/booking-data'

const BRANCH_ITEMS = [
  { value: ALL_BRANCHES, label: 'ທຸກແຂວງ' },
  ...BRANCHES.map((b) => ({ value: b as string, label: b as string })),
]

/** Superadmin picks the province to view; everyone else sees their own. */
function BranchSwitcher() {
  const { user, branch, setBranch } = useBookingStore()
  if (!isSuperAdmin(user.role)) {
    return (
      <span className="hidden items-center gap-1.5 rounded-md bg-primary-foreground/10 px-2.5 py-1.5 text-sm font-medium sm:flex">
        <MapPin className="size-4" aria-hidden="true" />
        {branch || 'ຍັງບໍ່ລະບຸແຂວງ'}
      </span>
    )
  }
  return (
    <Select items={BRANCH_ITEMS} value={branch} onValueChange={(v) => v && setBranch(v as string)}>
      <SelectTrigger
        className="h-9 w-36 border-primary-foreground/25 bg-primary-foreground/10 text-primary-foreground sm:w-48 [&_svg]:text-primary-foreground/80"
        aria-label="ເລືອກແຂວງ"
      >
        <MapPin className="size-4" aria-hidden="true" />
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectGroup>
          {BRANCH_ITEMS.map((b) => (
            <SelectItem key={b.value} value={b.value}>
              {b.label}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  )
}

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
  const roleLabel = ROLE_LABELS[user.role] ?? ROLE_LABELS.user
  const admin = isAdminRole(user.role)

  return (
    <header className="bg-primary text-primary-foreground">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
        <Link href="/" aria-label="ໜ້າຫຼັກ">
          <BrandMark />
        </Link>

        <div className="flex items-center gap-2 sm:gap-3">
          <BranchSwitcher />

          {admin && (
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
                      <Badge variant={admin ? 'default' : 'secondary'}>{roleLabel}</Badge>
                      {user.department && (
                        <span className="truncate text-xs font-normal text-muted-foreground">{user.department}</span>
                      )}
                    </span>
                  </span>
                </DropdownMenuLabel>
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
              {admin && (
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
