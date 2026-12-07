'use client'

import { useState } from 'react'
import { toast } from 'sonner'
import { Pencil, Plus, Trash2, Wrench } from 'lucide-react'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useBookingStore } from '@/components/booking-store'
import { RepairLog } from './repair-log'
import { cn } from '@/lib/utils'
import {
  ALL_BRANCHES,
  BRANCHES,
  VEHICLE_TYPE_ITEMS,
  branchOf,
  canManageRepairs,
  isSuperAdmin,
  vehicleTypeLabel, type Vehicle, type VehicleStatus, type VehicleType } from '@/lib/booking-data'

const STATUS_ITEMS = [
  { value: 'available', label: 'ພ້ອມໃຊ້ງານ' },
  { value: 'maintenance', label: 'ງົດໃຊ້ງານ-ສ້ອມແປງ' },
]
const TYPE_ITEMS = VEHICLE_TYPE_ITEMS

type Draft = Omit<Vehicle, 'id'> & { id?: string }

const EMPTY: Draft = { plate: '', model: '', type: 'SUV', seats: 5, status: 'available' }

export function VehicleManagement() {
  const { vehicles, user, branch, addVehicle, updateVehicle, deleteVehicle } = useBookingStore()
  const superadmin = isSuperAdmin(user.role)
  const showBranch = branch === ALL_BRANCHES
  const [repairFor, setRepairFor] = useState<string | null>(null)
  const [draft, setDraft] = useState<Draft | null>(null)
  const [touched, setTouched] = useState(false)
  const [toDelete, setToDelete] = useState<Vehicle | null>(null)

  const plateTaken =
    !!draft &&
    vehicles.some((v) => v.id !== draft.id && v.plate.trim() === draft.plate.trim() && draft.plate.trim() !== '')
  const plateInvalid = touched && (!draft?.plate.trim() || plateTaken)
  const modelInvalid = touched && !draft?.model.trim()
  const branchInvalid = touched && !draft?.branch

  function openForm(v?: Vehicle) {
    // New vehicles go to the viewed province; in the all-provinces view the superadmin picks one.
    setDraft(v ? { ...v, branch: branchOf(v) } : { ...EMPTY, branch: branch === ALL_BRANCHES ? '' : branch })
    setTouched(false)
  }

  function save() {
    setTouched(true)
    if (!draft || !draft.plate.trim() || !draft.model.trim() || !draft.branch || plateTaken) return
    const clean = { ...draft, plate: draft.plate.trim(), model: draft.model.trim() }
    if (clean.id) {
      updateVehicle(clean as Vehicle)
      toast.success('ອັບເດດຂໍ້ມູນລົດແລ້ວ', { description: `${clean.model} · ${clean.plate}` })
    } else {
      addVehicle(clean)
      toast.success('ເພີ່ມລົດແລ້ວ', { description: `${clean.model} · ${clean.plate}` })
    }
    setDraft(null)
  }

  function toggleStatus(v: Vehicle, checked: boolean) {
    updateVehicle({ ...v, status: checked ? 'available' : 'maintenance' })
    toast(`ປ່ຽນ ${v.plate} ເປັນ ${checked ? 'ພ້ອມໃຊ້ງານ' : 'ງົດໃຊ້ງານ-ສ້ອມແປງ'}`)
  }

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader className="border-b">
          <CardTitle className="flex flex-wrap items-center gap-2">
            ຈັດການທະບຽນລົດ
          </CardTitle>
          <CardDescription>
            {showBranch ? 'ທຸກແຂວງ' : `ແຂວງ${branch}`} · ລົງທະບຽນແລ້ວ {vehicles.length} ຄັນ. ກົດສະວິດເພື່ອປ່ຽນສະຖານະລົດເປັນງົດໃຊ້ງານ.
          </CardDescription>
          <CardAction>
            <Button onClick={() => openForm()}>
              <Plus data-icon="inline-start" />
              <span className="hidden sm:inline">ເພີ່ມລົດໃໝ່</span>
              <span className="sm:hidden">ເພີ່ມ</span>
            </Button>
          </CardAction>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto rounded-lg border">
            <Table>
              <TableHeader className="bg-muted/50">
                <TableRow>
                  <TableHead>ທະບຽນລົດ</TableHead>
                  <TableHead>ລຸ້ນລົດ</TableHead>
                  {showBranch && <TableHead>ແຂວງ</TableHead>}
                  <TableHead className="hidden md:table-cell">ປະເພດ</TableHead>
                  <TableHead className="hidden md:table-cell">ບ່ອນນັ່ງ</TableHead>
                  <TableHead>ສະຖານະ</TableHead>
                  <TableHead className="text-right">ຈັດການ</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {vehicles.map((v) => {
                  const available = v.status === 'available'
                  return (
                    <TableRow key={v.id}>
                      <TableCell>
                        <span className="rounded border bg-background px-2 py-0.5 font-medium">{v.plate}</span>
                      </TableCell>
                      <TableCell className="font-medium">{v.model}</TableCell>
                      {showBranch && (
                        <TableCell className="whitespace-nowrap text-muted-foreground">{branchOf(v)}</TableCell>
                      )}
                      <TableCell className="hidden text-muted-foreground md:table-cell">
                        {vehicleTypeLabel(v.type)}
                      </TableCell>
                      <TableCell className="hidden tabular-nums text-muted-foreground md:table-cell">{v.seats}</TableCell>
                      <TableCell>
                        <label className="flex w-fit cursor-pointer items-center gap-2.5">
                          <Switch
                            checked={available}
                            onCheckedChange={(c) => toggleStatus(v, c)}
                            aria-label={`ສະຖານະ ${v.plate}`}
                          />
                          <span className={cn('flex flex-col text-xs leading-tight', available ? 'text-success' : 'text-muted-foreground')}>
                            <span className="font-semibold">{available ? 'ພ້ອມໃຊ້ງານ' : 'ງົດໃຊ້ງານ-ສ້ອມແປງ'}</span>
                          </span>
                        </label>
                      </TableCell>
                      <TableCell>
                        <div className="flex justify-end gap-1">
                          {canManageRepairs(user) && (
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              onClick={() => setRepairFor(v.id)}
                              aria-label={`ບັນທຶກການສ້ອມແປງ ${v.plate}`}
                              title="ບັນທຶກການສ້ອມແປງ"
                            >
                              <Wrench />
                            </Button>
                          )}
                          <Button variant="ghost" size="icon-sm" onClick={() => openForm(v)} aria-label={`ແກ້ໄຂ ${v.plate}`}>
                            <Pencil />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                            onClick={() => setToDelete(v)}
                            aria-label={`ລຶບ ${v.plate}`}
                          >
                            <Trash2 />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </div>
        </CardContent>

        <Dialog open={!!draft} onOpenChange={(open) => !open && setDraft(null)}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>{draft?.id ? 'ແກ້ໄຂຂໍ້ມູນລົດ' : 'ເພີ່ມລົດໃໝ່'}</DialogTitle>
              <DialogDescription>
                {draft?.id ? 'ແກ້ໄຂລາຍລະອຽດຂອງລົດດ້ານລຸ່ມ.' : 'ລົງທະບຽນລົດໃໝ່ຂອງຫ້ອງການ.'}
              </DialogDescription>
            </DialogHeader>
            {draft && (
              <form
                id="vehicle-form"
                noValidate
                onSubmit={(e) => {
                  e.preventDefault()
                  save()
                }}
              >
                <FieldGroup>
                  {superadmin && (
                    <Field data-invalid={branchInvalid || undefined}>
                      <FieldLabel htmlFor="vehicle-branch">ແຂວງ (ສາຂາ)</FieldLabel>
                      <Select
                        items={BRANCHES.map((b) => ({ value: b as string, label: b as string }))}
                        value={draft.branch || null}
                        onValueChange={(v) => v && setDraft({ ...draft, branch: v as string })}
                      >
                        <SelectTrigger id="vehicle-branch" className="w-full" aria-invalid={branchInvalid || undefined}>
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
                      {branchInvalid && <FieldError>ກະລຸນາເລືອກແຂວງ.</FieldError>}
                    </Field>
                  )}
                  <Field data-invalid={plateInvalid || undefined}>
                    <FieldLabel htmlFor="plate">ທະບຽນລົດ</FieldLabel>
                    <Input
                      id="plate"
                      placeholder="ເຊັ່ນ: ກກ 1234"
                      value={draft.plate}
                      onChange={(e) => setDraft({ ...draft, plate: e.target.value })}
                      aria-invalid={plateInvalid || undefined}
                    />
                    {plateInvalid && (
                      <FieldError>{plateTaken ? 'ທະບຽນນີ້ມີໃນລະບົບແລ້ວ.' : 'ກະລຸນາໃສ່ທະບຽນລົດ.'}</FieldError>
                    )}
                  </Field>
                  <Field data-invalid={modelInvalid || undefined}>
                    <FieldLabel htmlFor="model">ລຸ້ນລົດ</FieldLabel>
                    <Input
                      id="model"
                      placeholder="ເຊັ່ນ: Toyota Fortuner"
                      value={draft.model}
                      onChange={(e) => setDraft({ ...draft, model: e.target.value })}
                      aria-invalid={modelInvalid || undefined}
                    />
                    {modelInvalid && <FieldError>ກະລຸນາໃສ່ລຸ້ນລົດ.</FieldError>}
                  </Field>
                  <div className="grid grid-cols-2 gap-4">
                    <Field>
                      <FieldLabel htmlFor="type">ປະເພດ</FieldLabel>
                      <Select
                        items={TYPE_ITEMS}
                        value={draft.type}
                        onValueChange={(v) => {
                          if (!v) return
                          const type = v as VehicleType
                          // Motorcycles seat 2; switching back from one restores a car default.
                          const seats =
                            type === 'Motorcycle' ? 2 : draft.type === 'Motorcycle' ? EMPTY.seats : draft.seats
                          setDraft({ ...draft, type, seats })
                        }}
                      >
                        <SelectTrigger id="type" className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectGroup>
                            {TYPE_ITEMS.map((t) => (
                              <SelectItem key={t.value} value={t.value}>
                                {t.label}
                              </SelectItem>
                            ))}
                          </SelectGroup>
                        </SelectContent>
                      </Select>
                    </Field>
                    <Field>
                      <FieldLabel htmlFor="seats">ບ່ອນນັ່ງ</FieldLabel>
                      <Input
                        id="seats"
                        type="number"
                        min={1}
                        max={30}
                        value={draft.seats}
                        onChange={(e) => setDraft({ ...draft, seats: Math.max(1, Number(e.target.value) || 1) })}
                      />
                    </Field>
                  </div>
                  <Field>
                    <FieldLabel htmlFor="status">ສະຖານະ</FieldLabel>
                    <Select
                      items={STATUS_ITEMS}
                      value={draft.status}
                      onValueChange={(v) => v && setDraft({ ...draft, status: v as VehicleStatus })}
                    >
                      <SelectTrigger id="status" className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectGroup>
                          {STATUS_ITEMS.map((s) => (
                            <SelectItem key={s.value} value={s.value}>
                              {s.label}
                            </SelectItem>
                          ))}
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                  </Field>
                </FieldGroup>
              </form>
            )}
            <DialogFooter>
              <DialogClose render={<Button variant="outline" />}>ຍົກເລີກ</DialogClose>
              <Button type="submit" form="vehicle-form">
                {draft?.id ? 'ບັນທຶກການປ່ຽນແປງ' : 'ເພີ່ມລົດ'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <AlertDialog open={!!toDelete} onOpenChange={(open) => !open && setToDelete(null)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>ລຶບ {toDelete?.plate} ບໍ?</AlertDialogTitle>
              <AlertDialogDescription>
                {toDelete?.model} ຈະຖືກລຶບອອກຈາກທະບຽນລົດ. ປະຫວັດການຈອງທີ່ມີຢູ່ຈະຍັງເກັບໄວ້.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>ຍົກເລີກ</AlertDialogCancel>
              <AlertDialogAction
                variant="destructive"
                onClick={() => {
                  if (toDelete) {
                    deleteVehicle(toDelete.id)
                    toast(`ລຶບ ${toDelete.plate} ແລ້ວ`)
                  }
                  setToDelete(null)
                }}
              >
                ລຶບລົດ
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </Card>
      <RepairLog requestedVehicleId={repairFor} onRequestHandled={() => setRepairFor(null)} />
    </div>
  )
}
