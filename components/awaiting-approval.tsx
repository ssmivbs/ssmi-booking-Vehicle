'use client'

import { Clock, LogOut, XCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/components/auth-provider'

/** Shown instead of the app to accounts an admin has not approved yet (or has rejected). */
export function AwaitingApproval() {
  const { profile, signOut } = useAuth()
  const rejected = profile?.status === 'rejected'
  const Icon = rejected ? XCircle : Clock

  return (
    <div className="flex min-h-svh items-center justify-center bg-background px-4">
      <div className="flex w-full max-w-md flex-col items-center gap-5 rounded-2xl border bg-card p-8 text-center shadow-xl shadow-primary/5">
        <span
          className={
            rejected
              ? 'flex size-14 items-center justify-center rounded-full bg-destructive/10 text-destructive'
              : 'flex size-14 items-center justify-center rounded-full bg-warning/20 text-warning-foreground'
          }
        >
          <Icon className="size-7" aria-hidden="true" />
        </span>
        <div className="flex flex-col gap-2">
          <h1 className="text-xl font-semibold">
            {rejected ? 'ບັນຊີຂອງທ່ານບໍ່ໄດ້ຮັບການອະນຸມັດ' : 'ລໍຖ້າຜູ້ດູແລລະບົບອະນຸມັດ'}
          </h1>
          <p className="text-sm text-muted-foreground text-pretty">
            {rejected
              ? 'ກະລຸນາຕິດຕໍ່ພະແນກບໍລິຫານ ເບີໂທ 020xxxx xxxx ຖ້າທ່ານຄິດວ່ານີ້ເປັນຄວາມຜິດພາດ.'
              : 'ບັນຊີຂອງທ່ານຖືກສ້າງແລ້ວ. ທ່ານຈະເຂົ້າໃຊ້ລະບົບໄດ້ ຫຼັງຈາກຜູ້ດູແລລະບົບກວດສອບ ແລະ ໃຫ້ສິດ. ໜ້ານີ້ຈະເປີດໃຫ້ອັດຕະໂນມັດເມື່ອໄດ້ຮັບອະນຸມັດ.'}
          </p>
        </div>
        {profile && (
          <div className="w-full rounded-lg bg-muted px-4 py-3 text-sm">
            <div className="font-medium">{profile.name}</div>
            <div className="text-muted-foreground">{profile.email}</div>
          </div>
        )}
        <Button variant="outline" onClick={() => signOut()}>
          <LogOut data-icon="inline-start" />
          ອອກຈາກລະບົບ
        </Button>
      </div>
    </div>
  )
}
