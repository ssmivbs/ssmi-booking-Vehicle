'use client'

import { BarChart3, CarFront, CheckCircle2, ClipboardCheck, Clock, History, Route, Users } from 'lucide-react'
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useBookingStore } from '@/components/booking-store'
import { cn } from '@/lib/utils'
import { ALL_BRANCHES, ROLE_LABELS, canFinalApprove, canHeadApprove, isSuperAdmin } from '@/lib/booking-data'
import { LiveClock } from '@/components/live-clock'
import { ApprovalDashboard } from './approval-dashboard'
import { VehicleManagement } from './vehicle-management'
import { BookingHistory } from './booking-history'
import { UserManagement } from './user-management'
import { UsageStats } from '@/components/usage-stats'

export function AdminDashboard() {
  const { vehicles, bookings, now, branch, user } = useBookingStore()

  const busyNow = new Set(
    bookings
      .filter((b) => b.status === 'approved' && new Date(b.start) <= now && new Date(b.end) > now)
      .map((b) => b.vehicleId),
  )
  const availableNow = vehicles.filter((v) => v.status === 'available' && !busyNow.has(v.id)).length
  // Requests waiting for this user's approval (step 1 or step 2).
  const pending = bookings.filter((b) => canHeadApprove(user, b) || canFinalApprove(user, b)).length
  const tripsThisMonth = bookings.filter((b) => {
    const d = new Date(b.start)
    return b.status === 'approved' && d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear()
  }).length
  const maintenance = vehicles.filter((v) => v.status === 'maintenance').length

  const stats = [
    { label: 'ລົດທັງໝົດ', value: vehicles.length, hint: `ກຳລັງສ້ອມແປງ ${maintenance} ຄັນ`, icon: CarFront, tone: 'bg-primary/10 text-primary' },
    { label: 'ພ້ອມໃຊ້ງານ', value: availableNow, hint: `ກຳລັງເດີນທາງ ${busyNow.size} ຄັນ`, icon: CheckCircle2, tone: 'bg-success/15 text-success' },
    { label: 'ລໍຖ້າອະນຸມັດ', value: pending, hint: 'ລໍຖ້າທ່ານພິຈາລະນາ', icon: Clock, tone: 'bg-warning/20 text-warning-foreground' },
    { label: 'ການເດີນທາງເດືອນນີ້', value: tripsThisMonth, hint: 'ການຈອງທີ່ອະນຸມັດແລ້ວ', icon: Route, tone: 'bg-accent text-accent-foreground' },
  ]

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold tracking-tight text-balance">
            {`ໜ້າ${ROLE_LABELS[user.role] ?? ROLE_LABELS.admin}`}
            <span className="text-primary"> · {branch === ALL_BRANCHES ? 'ທຸກແຂວງ' : `ແຂວງ${branch}`}</span>
          </h1>
          <p className="text-sm text-muted-foreground text-pretty">
            {isSuperAdmin(user.role)
              ? 'ເລືອກແຂວງຢູ່ແຖບດ້ານເທິງ ເພື່ອເບິ່ງ ແລະ ຈັດການຂໍ້ມູນຂອງແຕ່ລະແຂວງ.'
              : 'ພິຈາລະນາຄຳຮ້ອງ, ຈັດການລົດ ແລະ ຕິດຕາມການນຳໃຊ້ລົດຂອງແຂວງທ່ານ.'}
          </p>
        </div>
        <LiveClock />
      </div>

      <section aria-label="ສະຫຼຸບ" className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {stats.map((s) => (
          <Card key={s.label} size="sm">
            <CardHeader className="gap-3">
              <div className="flex items-start justify-between gap-2">
                <CardDescription className="flex flex-col">
                  <span className="font-medium text-foreground">{s.label}</span>
                </CardDescription>
                <span className={cn('flex size-9 shrink-0 items-center justify-center rounded-lg', s.tone)}>
                  <s.icon className="size-4.5" aria-hidden="true" />
                </span>
              </div>
              <CardTitle className="text-3xl font-semibold tabular-nums">{s.value}</CardTitle>
              <p className="text-xs text-muted-foreground">{s.hint}</p>
            </CardHeader>
          </Card>
        ))}
      </section>

      <Tabs defaultValue="approvals" className="gap-6">
        <TabsList variant="pill" className="w-full justify-start sm:w-fit">
          <TabsTrigger value="approvals">
            <ClipboardCheck data-icon="inline-start" />
            <span>ຈັດການຄຳຂໍ</span>
            {pending > 0 && (
              <span className="ml-1 rounded-full bg-destructive px-1.5 text-[10px] font-semibold text-white">
                {pending}
              </span>
            )}
          </TabsTrigger>
          <TabsTrigger value="vehicles">
            <CarFront data-icon="inline-start" />
            <span>ຈັດການທະບຽນລົດ</span>
          </TabsTrigger>
          <TabsTrigger value="history">
            <History data-icon="inline-start" />
            <span>ປະຫວັດ ແລະ ລາຍງານ</span>
          </TabsTrigger>
          <TabsTrigger value="stats">
            <BarChart3 data-icon="inline-start" />
            <span>ສະຖິຕິການນຳໃຊ້</span>
          </TabsTrigger>
          <TabsTrigger value="users">
            <Users data-icon="inline-start" />
            <span>ຈັດການສິດຜູ້ໃຊ້</span>
          </TabsTrigger>
        </TabsList>
        <TabsContent value="approvals">
          <ApprovalDashboard />
        </TabsContent>
        <TabsContent value="vehicles">
          <VehicleManagement />
        </TabsContent>
        <TabsContent value="history">
          <BookingHistory />
        </TabsContent>
        <TabsContent value="stats">
          <UsageStats />
        </TabsContent>
        <TabsContent value="users">
          <UserManagement />
        </TabsContent>
      </Tabs>
    </div>
  )
}
