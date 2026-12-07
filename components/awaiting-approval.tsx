'use client'

import { useState } from 'react'
import { doc, serverTimestamp, updateDoc } from 'firebase/firestore'
import { toast } from 'sonner'
import { Clock, LogOut, MapPin, XCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useAuth } from '@/components/auth-provider'
import { db } from '@/lib/firebase'
import { BRANCHES, branchOf } from '@/lib/booking-data'

const branchItems = BRANCHES.map((b) => ({ value: b, label: b }))

/** Shown instead of the app to accounts an admin has not approved yet (or has rejected). */
export function AwaitingApproval() {
  const { profile, signOut } = useAuth()
  const rejected = profile?.status === 'rejected'
  const Icon = rejected ? XCircle : Clock
  const branch = branchOf(profile)
  const [saving, setSaving] = useState(false)

  // Accounts made with Google skip the sign-up form, so they pick a province here.
  // The province admin only sees the account once a province is set.
  async function pickBranch(value: string) {
    if (!profile || !value || value === branch) return
    setSaving(true)
    try {
      await updateDoc(doc(db, 'users', profile.id), { branch: value, updatedAt: serverTimestamp() })
    } catch (err) {
      console.error(err)
      toast.error('ບັນທຶກບໍ່ສຳເລັດ', { description: (err as Error)?.message ?? String(err) })
    } finally {
      setSaving(false)
    }
  }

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
            {branch && (
              <div className="mt-1 flex items-center justify-center gap-1 text-muted-foreground">
                <MapPin className="size-3.5" aria-hidden="true" />
                ແຂວງ{branch}
              </div>
            )}
          </div>
        )}
        {profile && !rejected && profile.status === 'pending' && (
          <Field className="w-full text-left" data-invalid={!branch || undefined}>
            <FieldLabel htmlFor="await-branch">ແຂວງ (ສາຂາ) ທີ່ສັງກັດ</FieldLabel>
            <Select items={branchItems} value={branch || null} onValueChange={(v) => pickBranch(v as string)}>
              <SelectTrigger id="await-branch" className="w-full" disabled={saving} aria-invalid={!branch || undefined}>
                <SelectValue placeholder="ເລືອກແຂວງ" />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {BRANCHES.map((b) => (
                    <SelectItem key={b} value={b}>
                      {b}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
            <FieldDescription>
              {branch
                ? 'ຜູ້ດູແລຂອງແຂວງນີ້ຈະເປັນຜູ້ອະນຸມັດບັນຊີຂອງທ່ານ.'
                : 'ກະລຸນາເລືອກແຂວງ ເພື່ອໃຫ້ຜູ້ດູແລຂອງແຂວງນັ້ນອະນຸມັດບັນຊີຂອງທ່ານ.'}
            </FieldDescription>
          </Field>
        )}
        <Button variant="outline" onClick={() => signOut()}>
          <LogOut data-icon="inline-start" />
          ອອກຈາກລະບົບ
        </Button>
      </div>
    </div>
  )
}
