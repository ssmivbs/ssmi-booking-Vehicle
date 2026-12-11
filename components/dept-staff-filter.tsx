'use client'

import { Field, FieldLabel } from '@/components/ui/field'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { type Booking, DEPARTMENTS } from '@/lib/booking-data'

type Item = { value: string; label: string }

/** "All departments", the fixed list, then any other department found in the bookings. */
export function departmentItemsOf(bookings: Booking[]): Item[] {
  const extra = [
    ...new Set(bookings.map((b) => b.department).filter((d) => d && !(DEPARTMENTS as readonly string[]).includes(d))),
  ]
  return [{ value: 'all', label: 'ທຸກພະແນກ' }, ...[...DEPARTMENTS, ...extra].map((d) => ({ value: d, label: d }))]
}

/** "Everyone", then each requester who booked for the department (by account id), sorted by name. */
export function staffItemsOf(bookings: Booking[], dept: string): Item[] {
  const people = new Map<string, string>()
  for (const b of bookings) {
    if ((dept === 'all' || b.department === dept) && b.requesterId && !people.has(b.requesterId)) {
      people.set(b.requesterId, b.requester)
    }
  }
  return [
    { value: 'all', label: dept === 'all' ? 'ທຸກຄົນ' : 'ທຸກຄົນໃນພະແນກ' },
    ...[...people.entries()]
      .map(([value, label]) => ({ value, label }))
      .sort((a, b) => a.label.localeCompare(b.label)),
  ]
}

/** Two linked dropdowns: pick a department, then one of its staff. */
export function DeptStaffFilter({
  idPrefix,
  deptItems,
  staffItems,
  dept,
  person,
  onDeptChange,
  onPersonChange,
  triggerClassName = 'w-full bg-background',
}: {
  idPrefix: string
  deptItems: Item[]
  staffItems: Item[]
  dept: string
  person: string
  onDeptChange: (dept: string) => void
  onPersonChange: (person: string) => void
  triggerClassName?: string
}) {
  return (
    <>
      <Field>
        <FieldLabel htmlFor={`${idPrefix}-dept`}>ພະແນກ</FieldLabel>
        <Select items={deptItems} value={dept} onValueChange={(v) => onDeptChange((v as string | null) ?? 'all')}>
          <SelectTrigger id={`${idPrefix}-dept`} className={triggerClassName}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {deptItems.map((d) => (
                <SelectItem key={d.value} value={d.value}>
                  {d.label}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </Field>
      <Field>
        <FieldLabel htmlFor={`${idPrefix}-person`}>ພະນັກງານ</FieldLabel>
        <Select
          items={staffItems}
          value={person}
          disabled={staffItems.length <= 1}
          onValueChange={(v) => onPersonChange((v as string | null) ?? 'all')}
        >
          <SelectTrigger id={`${idPrefix}-person`} className={triggerClassName}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {staffItems.map((s) => (
                <SelectItem key={s.value} value={s.value}>
                  {s.label}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </Field>
    </>
  )
}
