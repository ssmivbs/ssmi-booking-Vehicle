'use client'

import { useEffect, useState } from 'react'
import { collection, onSnapshot, orderBy, query } from 'firebase/firestore'
import { db } from '@/lib/firebase'

/** A staff member as the staff picker needs it: name, department and province. */
export interface StaffMember {
  id: string
  name: string
  department: string
  /** Missing on accounts made before provinces existed (they belong to 'ຫຼວງພະບາງ'). */
  branch?: string
}

/**
 * Approved staff accounts, sorted by name. `null` while loading; an empty list
 * if the account may not read other profiles (firestore.rules lets only active accounts).
 */
export function useStaff() {
  const [staff, setStaff] = useState<StaffMember[] | null>(null)

  useEffect(
    () =>
      onSnapshot(
        query(collection(db, 'users'), orderBy('name')),
        (snap) =>
          setStaff(
            snap.docs
              .map((d) => ({ id: d.id, ...d.data() }) as { id: string; [k: string]: unknown })
              .filter((d) => d.status !== 'pending' && d.status !== 'rejected' && typeof d.name === 'string' && d.name)
              .map((d) => ({
                id: d.id,
                name: d.name as string,
                department: (d.department as string | undefined) ?? '',
                ...(typeof d.branch === 'string' ? { branch: d.branch } : {}),
              })),
          ),
        (err) => {
          console.error(err)
          setStaff([])
        },
      ),
    [],
  )

  return staff
}

/** Splits the companions text ("ທ້າວ ກ, ນາງ ຂ") into names. */
export const splitNames = (text: string) =>
  text
    .split(/[,،\n]/)
    .map((s) => s.trim())
    .filter(Boolean)
