'use client'

import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { deleteField, doc, serverTimestamp, updateDoc } from 'firebase/firestore'
import { Camera, Trash2 } from 'lucide-react'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { db } from '@/lib/firebase'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { DEPARTMENTS, ROLE_LABELS, branchOf, initialsOf, isAdminRole, type UserProfile } from '@/lib/booking-data'

const PHOTO_SIZE = 256
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024

/** Center-crops and shrinks an image to a small square JPEG data URL. */
async function toAvatarDataUrl(file: File): Promise<string> {
  const url = URL.createObjectURL(file)
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image()
      el.onload = () => resolve(el)
      el.onerror = () => reject(new Error('ອ່ານໄຟລ໌ຮູບບໍ່ໄດ້'))
      el.src = url
    })
    const side = Math.min(img.naturalWidth, img.naturalHeight)
    const canvas = document.createElement('canvas')
    canvas.width = PHOTO_SIZE
    canvas.height = PHOTO_SIZE
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('ບຣາວເຊີບໍ່ຮອງຮັບການປັບຂະໜາດຮູບ')
    ctx.drawImage(
      img,
      (img.naturalWidth - side) / 2,
      (img.naturalHeight - side) / 2,
      side,
      side,
      0,
      0,
      PHOTO_SIZE,
      PHOTO_SIZE,
    )
    return canvas.toDataURL('image/jpeg', 0.85)
  } finally {
    URL.revokeObjectURL(url)
  }
}

type Draft = { name: string; department: string; position: string; phone: string; photoURL: string }

const draftOf = (p: UserProfile): Draft => ({
  name: p.name ?? '',
  department: p.department ?? '',
  position: p.position ?? '',
  phone: p.phone ?? '',
  photoURL: p.photoURL ?? '',
})

export function ProfileDialog({
  profile,
  open,
  onOpenChange,
}: {
  profile: UserProfile
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const [draft, setDraft] = useState<Draft>(() => draftOf(profile))
  const [touched, setTouched] = useState(false)
  const [saving, setSaving] = useState(false)
  const [processing, setProcessing] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  // Start from the saved profile each time the dialog opens.
  useEffect(() => {
    if (open) {
      setDraft(draftOf(profile))
      setTouched(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  // A department typed in before this became a dropdown stays selectable, so saving doesn't silently erase it.
  const legacyDept = profile.department && !(DEPARTMENTS as readonly string[]).includes(profile.department)
    ? [profile.department]
    : []
  const departmentItems = [...DEPARTMENTS, ...legacyDept].map((d) => ({ value: d, label: d }))

  const nameInvalid = touched && !draft.name.trim()
  const phoneInvalid = touched && !!draft.phone.trim() && !/^[+\d][\d\s-]{5,19}$/.test(draft.phone.trim())

  async function pickPhoto(file: File | undefined) {
    if (!file) return
    if (!file.type.startsWith('image/')) {
      toast.error('ກະລຸນາເລືອກໄຟລ໌ຮູບພາບ')
      return
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      toast.error('ຮູບໃຫຍ່ເກີນໄປ', { description: 'ຂະໜາດສູງສຸດ 10 MB' })
      return
    }
    setProcessing(true)
    try {
      setDraft((d) => ({ ...d, photoURL: '' }))
      const photoURL = await toAvatarDataUrl(file)
      setDraft((d) => ({ ...d, photoURL }))
    } catch (err) {
      toast.error('ໃຊ້ຮູບນີ້ບໍ່ໄດ້', { description: (err as Error).message })
      setDraft((d) => ({ ...d, photoURL: profile.photoURL ?? '' }))
    } finally {
      setProcessing(false)
    }
  }

  async function save() {
    setTouched(true)
    if (!draft.name.trim() || phoneInvalid) return
    setSaving(true)
    try {
      await updateDoc(doc(db, 'users', profile.id), {
        name: draft.name.trim(),
        department: draft.department.trim(),
        position: draft.position.trim(),
        phone: draft.phone.trim(),
        photoURL: draft.photoURL ? draft.photoURL : deleteField(),
        updatedAt: serverTimestamp(),
      })
      toast.success('ບັນທຶກໂປຣໄຟລ໌ແລ້ວ')
      onOpenChange(false)
    } catch (err) {
      console.error(err)
      toast.error('ບັນທຶກບໍ່ສຳເລັດ', { description: (err as Error)?.message ?? String(err) })
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !saving && onOpenChange(o)}>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>ໂປຣໄຟລ໌ຂອງຂ້ອຍ</DialogTitle>
          <DialogDescription>ແກ້ໄຂຮູບ ແລະ ຂໍ້ມູນສ່ວນຕົວ. ຂໍ້ມູນນີ້ຈະສະແດງໃນການຈອງລົດໃໝ່ຂອງທ່ານ.</DialogDescription>
        </DialogHeader>

        <form
          id="profile-form"
          noValidate
          onSubmit={(e) => {
            e.preventDefault()
            save()
          }}
          className="flex flex-col gap-6"
        >
          <div className="flex flex-col items-center gap-4 rounded-xl border bg-muted/30 p-5 sm:flex-row sm:items-center">
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="group relative shrink-0 rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
              aria-label="ປ່ຽນຮູບໂປຣໄຟລ໌"
              disabled={processing || saving}
            >
              <Avatar className="size-24">
                {draft.photoURL && <AvatarImage src={draft.photoURL} alt="" />}
                <AvatarFallback className="bg-primary/10 text-2xl font-semibold text-primary">
                  {processing ? '…' : initialsOf(draft.name || profile.name)}
                </AvatarFallback>
              </Avatar>
              <span className="absolute right-0 bottom-0 flex size-8 items-center justify-center rounded-full border-2 border-background bg-primary text-primary-foreground shadow-sm transition-transform group-hover:scale-110">
                <Camera className="size-4" />
              </span>
            </button>
            <div className="flex flex-col items-center gap-2 sm:items-start">
              <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
                <span className="text-base font-semibold">{draft.name || profile.name}</span>
                <Badge variant={isAdminRole(profile.role) ? 'default' : 'secondary'}>
                  {ROLE_LABELS[profile.role] ?? ROLE_LABELS.user}
                </Badge>
                {branchOf(profile) && <Badge variant="outline">ແຂວງ{branchOf(profile)}</Badge>}
              </div>
              <div className="flex flex-wrap justify-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => fileRef.current?.click()}
                  disabled={processing || saving}
                >
                  <Camera data-icon="inline-start" />
                  {draft.photoURL ? 'ປ່ຽນຮູບ' : 'ອັບໂຫຼດຮູບ'}
                </Button>
                {draft.photoURL && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                    onClick={() => setDraft((d) => ({ ...d, photoURL: '' }))}
                    disabled={processing || saving}
                  >
                    <Trash2 data-icon="inline-start" />
                    ລຶບຮູບ
                  </Button>
                )}
              </div>
              <p className="text-xs text-muted-foreground">JPG, PNG ຫຼື WEBP · ຮູບຈະຖືກຕັດເປັນສີ່ຫຼ່ຽມອັດຕະໂນມັດ</p>
            </div>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                pickPhoto(e.target.files?.[0])
                e.target.value = ''
              }}
            />
          </div>

          <FieldGroup>
            <Field data-invalid={nameInvalid || undefined}>
              <FieldLabel htmlFor="profile-name">ຊື່ ແລະ ນາມສະກຸນ</FieldLabel>
              <Input
                id="profile-name"
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                aria-invalid={nameInvalid || undefined}
                maxLength={80}
              />
              {nameInvalid && <FieldError>ກະລຸນາໃສ່ຊື່.</FieldError>}
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="profile-department">ພະແນກ</FieldLabel>
                <Select
                  items={departmentItems}
                  value={draft.department || null}
                  onValueChange={(v) => setDraft({ ...draft, department: (v as string | null) ?? '' })}
                >
                  <SelectTrigger id="profile-department" className="w-full">
                    <SelectValue placeholder="ເລືອກພະແນກ" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      {departmentItems.map((d) => (
                        <SelectItem key={d.value} value={d.value}>
                          {d.label}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </Field>
              <Field>
                <FieldLabel htmlFor="profile-position">ຕຳແໜ່ງ</FieldLabel>
                <Input
                  id="profile-position"
                  placeholder="ເຊັ່ນ: ຫົວໜ້າພະແນກ"
                  value={draft.position}
                  onChange={(e) => setDraft({ ...draft, position: e.target.value })}
                  maxLength={80}
                />
              </Field>
            </div>
            <Field data-invalid={phoneInvalid || undefined}>
              <FieldLabel htmlFor="profile-phone">ເບີໂທ</FieldLabel>
              <Input
                id="profile-phone"
                type="tel"
                inputMode="tel"
                placeholder="020 5555 5555"
                value={draft.phone}
                onChange={(e) => setDraft({ ...draft, phone: e.target.value })}
                aria-invalid={phoneInvalid || undefined}
                maxLength={20}
              />
              {phoneInvalid && <FieldError>ເບີໂທບໍ່ຖືກຕ້ອງ.</FieldError>}
            </Field>
            <Field>
              <FieldLabel htmlFor="profile-email">ອີເມວ</FieldLabel>
              <Input id="profile-email" value={profile.email} disabled readOnly />
              <FieldDescription>ອີເມວໃຊ້ເຂົ້າສູ່ລະບົບ, ປ່ຽນບໍ່ໄດ້.</FieldDescription>
            </Field>
          </FieldGroup>
        </form>

        <DialogFooter>
          <DialogClose render={<Button variant="outline" disabled={saving} />}>ຍົກເລີກ</DialogClose>
          <Button type="submit" form="profile-form" disabled={saving || processing}>
            {saving ? 'ກຳລັງບັນທຶກ…' : 'ບັນທຶກ'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
