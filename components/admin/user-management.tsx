'use client'

import { useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'
import { collection, deleteDoc, doc, onSnapshot, orderBy, query, serverTimestamp, updateDoc } from 'firebase/firestore'
import { Check, Clock, Search, ShieldCheck, Trash2, User as UserIcon, X, XCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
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
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useAuth } from '@/components/auth-provider'
import { db } from '@/lib/firebase'
import { useBookingStore } from '@/components/booking-store'
import {
  ALL_BRANCHES,
  BRANCHES,
  DEPARTMENTS,
  ROLE_LABELS,
  branchOf,
  initialsOf,
  isAdminRole,
  isProvinceAdmin,
  isSuperAdmin,
  parseRole,
  type Role,
  type UserProfile,
} from '@/lib/booking-data'

const roleLabel = (r: Role) => ROLE_LABELS[r] ?? r
const BRANCH_ITEMS = BRANCHES.map((b) => ({ value: b as string, label: b as string }))
/** Department filter value for accounts with no department. */
const NO_DEPT = '__none__'

export function UserManagement() {
  const { profile: me } = useAuth()
  const { branch: view } = useBookingStore()
  const superadmin = isSuperAdmin(me?.role)
  // Province admins hand out only the province-level roles.
  const ROLE_ITEMS = (['user', 'admin', 'manager', ...(superadmin ? ['superadmin'] : [])] as Role[]).map((r) => ({
    value: r,
    label: roleLabel(r),
  }))
  /** Whether I may change this account: superadmin anyone; province admin their own province. */
  const canManage = (u: UserProfile) =>
    superadmin || (isProvinceAdmin(me?.role) && branchOf(u) === branchOf(me) && u.role !== 'superadmin')
  const [branchSaving, setBranchSaving] = useState<string | null>(null)
  const [users, setUsers] = useState<UserProfile[] | null>(null)
  const [search, setSearch] = useState('')
  const [dept, setDept] = useState('all')
  const [pending, setPending] = useState<{ user: UserProfile; role: Role } | null>(null)
  const [saving, setSaving] = useState(false)
  const [statusSaving, setStatusSaving] = useState<string | null>(null)
  // User to remove: either a rejected sign-up ('reject') or an explicit delete ('delete').
  const [toDelete, setToDelete] = useState<{ user: UserProfile; mode: 'reject' | 'delete' } | null>(null)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    return onSnapshot(
      query(collection(db, 'users'), orderBy('name')),
      (snap) =>
        setUsers(
          snap.docs.map((d) => {
            const data = d.data()
            return {
              id: d.id,
              name: data.name ?? '',
              email: data.email ?? '',
              department: data.department ?? '',
              role: parseRole(data.role),
              ...(data.branch !== undefined ? { branch: data.branch } : {}),
              status: data.status === 'pending' || data.status === 'rejected' ? data.status : 'active',
              photoURL: data.photoURL,
            } satisfies UserProfile
          }),
        ),
      (err) => {
        console.error(err)
        toast.error('ໂຫຼດລາຍຊື່ຜູ້ໃຊ້ບໍ່ສຳເລັດ', { description: err.message })
        setUsers([])
      },
    )
  }, [])

  // Users of the viewed province. Accounts that have not picked a province yet show
  // to the superadmin in every view, so they can be assigned and approved.
  const scoped = useMemo(
    () =>
      (users ?? []).filter(
        (u) => view === ALL_BRANCHES || branchOf(u) === view || (superadmin && branchOf(u) === ''),
      ),
    [users, view, superadmin],
  )

  const deptItems = useMemo(() => {
    const extra = [...new Set(scoped.map((u) => u.department).filter((d) => d && !(DEPARTMENTS as readonly string[]).includes(d)))]
    return [
      { value: 'all', label: 'ທຸກພະແນກ' },
      ...[...DEPARTMENTS, ...extra].map((d) => ({
        value: d as string,
        label: `${d} (${scoped.filter((u) => u.department === d).length})`,
      })),
      { value: NO_DEPT, label: `ບໍ່ລະບຸພະແນກ (${scoped.filter((u) => !u.department).length})` },
    ]
  }, [scoped])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    const inDept = scoped.filter((u) =>
      dept === 'all' ? true : dept === NO_DEPT ? !u.department : u.department === dept,
    )
    const list = !q
      ? inDept
      : inDept.filter((u) =>
          [u.name, u.email, u.department, branchOf(u)].some((f) => f.toLowerCase().includes(q)),
        )
    // Accounts waiting for approval go to the top so they are not missed.
    return [...list].sort((a, b) => Number(b.status === 'pending') - Number(a.status === 'pending'))
  }, [scoped, search, dept])

  const adminCount = scoped.filter((u) => isAdminRole(u.role)).length
  const pendingCount = scoped.filter((u) => u.status === 'pending').length

  async function changeBranch(user: UserProfile, branch: string) {
    if (branch === branchOf(user)) return
    setBranchSaving(user.id)
    try {
      await updateDoc(doc(db, 'users', user.id), { branch, updatedAt: serverTimestamp() })
      toast.success(`ຍ້າຍ ${user.name} ໄປແຂວງ${branch} ແລ້ວ`)
    } catch (err) {
      console.error(err)
      toast.error('ຍ້າຍແຂວງບໍ່ສຳເລັດ', { description: (err as Error)?.message ?? String(err) })
    } finally {
      setBranchSaving(null)
    }
  }

  async function approve(user: UserProfile) {
    setStatusSaving(user.id)
    try {
      await updateDoc(doc(db, 'users', user.id), { status: 'active', updatedAt: serverTimestamp() })
      toast.success(`ອະນຸມັດ ${user.name} ແລ້ວ`)
    } catch (err) {
      console.error(err)
      toast.error('ບັນທຶກບໍ່ສຳເລັດ', { description: (err as Error)?.message ?? String(err) })
    } finally {
      setStatusSaving(null)
    }
  }

  async function removeUser() {
    if (!toDelete) return
    const { user, mode } = toDelete
    setDeleting(true)
    try {
      await deleteDoc(doc(db, 'users', user.id))
      toast.success(mode === 'reject' ? `ປະຕິເສດ ແລະ ລົບ ${user.name} ແລ້ວ` : `ລົບ ${user.name} ແລ້ວ`)
      setToDelete(null)
    } catch (err) {
      console.error(err)
      toast.error('ລົບຜູ້ໃຊ້ບໍ່ສຳເລັດ', { description: (err as Error)?.message ?? String(err) })
    } finally {
      setDeleting(false)
    }
  }

  async function applyRole() {
    if (!pending) return
    const { user, role } = pending
    setSaving(true)
    try {
      await updateDoc(doc(db, 'users', user.id), { role, updatedAt: serverTimestamp() })
      toast.success(`ປ່ຽນສິດຂອງ ${user.name} ເປັນ ${roleLabel(role)} ແລ້ວ`)
      setPending(null)
    } catch (err) {
      console.error(err)
      toast.error('ປ່ຽນສິດບໍ່ສຳເລັດ', { description: (err as Error)?.message ?? String(err) })
    } finally {
      setSaving(false)
    }
  }

  return (
    <Card>
      <CardHeader className="border-b">
        <CardTitle>ຈັດການສິດຜູ້ໃຊ້</CardTitle>
        <CardDescription>
          {view === ALL_BRANCHES ? 'ທຸກແຂວງ' : `ແຂວງ${view}`} · ຜູ້ໃຊ້ {scoped.length} ຄົນ · ຜູ້ດູແລ {adminCount} ຄົນ. ຜູ້ໃຊ້ໃໝ່ຕ້ອງໄດ້ຮັບການອະນຸມັດກ່ອນຈຶ່ງເຂົ້າໃຊ້ໄດ້.
        </CardDescription>
        {pendingCount > 0 && (
          <p className="flex items-center gap-2 text-sm font-medium text-warning-foreground">
            <Clock className="size-4" aria-hidden="true" />
            ມີ {pendingCount} ບັນຊີລໍຖ້າອະນຸມັດ
          </p>
        )}
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="flex flex-col gap-3 sm:flex-row">
          <Select items={deptItems} value={dept} onValueChange={(v) => setDept((v as string | null) ?? 'all')}>
            <SelectTrigger className="w-full sm:w-64" aria-label="ກັ່ນຕອງຕາມພະແນກ">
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
          <InputGroup className="sm:max-w-sm">
            <InputGroupAddon>
              <Search />
            </InputGroupAddon>
            <InputGroupInput
              placeholder="ຄົ້ນຫາຊື່, ອີເມວ, ພະແນກ ຫຼື ແຂວງ"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="ຄົ້ນຫາຜູ້ໃຊ້"
            />
          </InputGroup>
        </div>
        {dept !== 'all' && (
          <p className="-mt-1 text-sm text-muted-foreground">
            {dept === NO_DEPT ? 'ບໍ່ລະບຸພະແນກ' : dept}: ພະນັກງານ {filtered.length} ຄົນ
          </p>
        )}

        <div className="overflow-x-auto rounded-lg border">
          <Table>
            <TableHeader className="bg-muted/50">
              <TableRow>
                <TableHead>ຜູ້ໃຊ້</TableHead>
                <TableHead className="hidden md:table-cell">ພະແນກ</TableHead>
                <TableHead>ແຂວງ</TableHead>
                <TableHead className="hidden sm:table-cell">ສິດປັດຈຸບັນ</TableHead>
                <TableHead className="text-right">ກຳນົດສິດ</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {users === null &&
                Array.from({ length: 3 }).map((_, i) => (
                  <TableRow key={i}>
                    <TableCell colSpan={5}>
                      <Skeleton className="h-8 w-full" />
                    </TableCell>
                  </TableRow>
                ))}

              {users !== null && filtered.length === 0 && (
                <TableRow>
                  <TableCell colSpan={5} className="py-8 text-center text-muted-foreground">
                    {search ? 'ບໍ່ພົບຜູ້ໃຊ້ທີ່ກົງກັບການຄົ້ນຫາ.' : dept !== 'all' ? 'ບໍ່ມີພະນັກງານໃນພະແນກນີ້.' : 'ຍັງບໍ່ມີຜູ້ໃຊ້ໃນລະບົບ.'}
                  </TableCell>
                </TableRow>
              )}

              {filtered.map((u) => {
                const isSelf = u.id === me?.id
                const manageable = canManage(u)
                const select = (
                  <Select
                    items={ROLE_ITEMS}
                    value={u.role}
                    disabled={isSelf || !manageable}
                    onValueChange={(v) => v && v !== u.role && setPending({ user: u, role: v as Role })}
                  >
                    <SelectTrigger className="w-40" aria-label={`ສິດຂອງ ${u.name}`}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        {ROLE_ITEMS.map((r) => (
                          <SelectItem key={r.value} value={r.value}>
                            {r.label}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                )
                return (
                  <TableRow key={u.id}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <Avatar className="size-8">
                          {u.photoURL && <AvatarImage src={u.photoURL} alt="" />}
                          <AvatarFallback>{initialsOf(u.name)}</AvatarFallback>
                        </Avatar>
                        <div className="flex min-w-0 flex-col">
                          <span className="flex items-center gap-1.5 font-medium">
                            {u.name}
                            {isSelf && <span className="text-xs font-normal text-muted-foreground">(ທ່ານ)</span>}
                          </span>
                          <span className="truncate text-xs text-muted-foreground">{u.email}</span>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="hidden text-muted-foreground md:table-cell">
                      {u.department || '—'}
                    </TableCell>
                    <TableCell>
                      {superadmin && !isSelf ? (
                        <Select
                          items={BRANCH_ITEMS}
                          value={branchOf(u) || null}
                          disabled={branchSaving === u.id}
                          onValueChange={(v) => v && changeBranch(u, v as string)}
                        >
                          <SelectTrigger
                            className="w-40"
                            aria-label={`ແຂວງຂອງ ${u.name}`}
                            aria-invalid={!branchOf(u) || undefined}
                          >
                            <SelectValue placeholder="ຍັງບໍ່ລະບຸ" />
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
                      ) : (
                        <span className="whitespace-nowrap text-muted-foreground">{branchOf(u) || 'ຍັງບໍ່ລະບຸ'}</span>
                      )}
                    </TableCell>
                    <TableCell className="hidden sm:table-cell">
                      {u.status === 'pending' ? (
                        <Badge variant="outline" className="border-warning bg-warning/15 text-warning-foreground">
                          <Clock data-icon="inline-start" />
                          ລໍຖ້າອະນຸມັດ
                        </Badge>
                      ) : u.status === 'rejected' ? (
                        <Badge variant="destructive">
                          <XCircle data-icon="inline-start" />
                          ຖືກປະຕິເສດ
                        </Badge>
                      ) : (
                        <Badge variant={isAdminRole(u.role) ? 'default' : 'secondary'}>
                          {isAdminRole(u.role) ? <ShieldCheck data-icon="inline-start" /> : <UserIcon data-icon="inline-start" />}
                          {roleLabel(u.role)}
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center justify-end gap-2">
                        {u.status === 'pending' || u.status === 'rejected' ? (
                          <>
                            <Button size="sm" disabled={statusSaving === u.id || !manageable} onClick={() => approve(u)}>
                              <Check data-icon="inline-start" />
                              ອະນຸມັດ
                            </Button>
                            {u.status === 'pending' ? (
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={statusSaving === u.id || !manageable}
                                onClick={() => setToDelete({ user: u, mode: 'reject' })}
                              >
                                <X data-icon="inline-start" />
                                ປະຕິເສດ
                              </Button>
                            ) : (
                              <Button
                                size="sm"
                                variant="destructive"
                                disabled={statusSaving === u.id || !manageable}
                                onClick={() => setToDelete({ user: u, mode: 'delete' })}
                              >
                                <Trash2 data-icon="inline-start" />
                                ລົບ
                              </Button>
                            )}
                          </>
                        ) : isSelf ? (
                          <>
                            <Tooltip>
                              <TooltipTrigger render={<span tabIndex={0} />}>{select}</TooltipTrigger>
                              <TooltipContent>ບໍ່ສາມາດປ່ຽນສິດຂອງຕົນເອງໄດ້</TooltipContent>
                            </Tooltip>
                            <Button size="icon-sm" variant="ghost" disabled aria-label="ບໍ່ສາມາດລົບຕົນເອງໄດ້">
                              <Trash2 />
                            </Button>
                          </>
                        ) : !manageable ? (
                          <Tooltip>
                            <TooltipTrigger render={<span tabIndex={0} />}>{select}</TooltipTrigger>
                            <TooltipContent>ສະເພາະຜູ້ດູແລລະບົບເທົ່ານັ້ນທີ່ປ່ຽນໄດ້</TooltipContent>
                          </Tooltip>
                        ) : (
                          <>
                            {select}
                            <Tooltip>
                              <TooltipTrigger
                                render={
                                  <Button
                                    size="icon-sm"
                                    variant="ghost"
                                    className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                                    aria-label={`ລົບ ${u.name}`}
                                    onClick={() => setToDelete({ user: u, mode: 'delete' })}
                                  />
                                }
                              >
                                <Trash2 />
                              </TooltipTrigger>
                              <TooltipContent>ລົບຜູ້ໃຊ້</TooltipContent>
                            </Tooltip>
                          </>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </div>
      </CardContent>

      <AlertDialog open={!!pending} onOpenChange={(open) => !open && !saving && setPending(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              ປ່ຽນ {pending?.user.name} ເປັນ {pending && roleLabel(pending.role)} ບໍ?
            </AlertDialogTitle>
            <AlertDialogDescription>
              {pending?.role === 'superadmin'
                ? 'ຜູ້ໃຊ້ນີ້ຈະເຫັນ ແລະ ຈັດການໄດ້ທຸກແຂວງ, ລວມທັງປ່ຽນສິດ ແລະ ຍ້າຍແຂວງຂອງຜູ້ໃຊ້ທຸກຄົນ.'
                : pending?.role === 'admin'
                  ? `ຜູ້ໃຊ້ນີ້ຈະອະນຸມັດຄຳຮ້ອງຂອງ${pending.user.department || 'ພະແນກຕົນເອງ'} (ຂັ້ນຕອນທີ 1), ຈັດການລົດ ແລະ ປ່ຽນສິດຂອງຜູ້ໃຊ້ໃນແຂວງ${branchOf(pending.user)}ໄດ້.`
                  : pending?.role === 'manager'
                    ? `ຜູ້ໃຊ້ນີ້ຈະຢືນຢັນການຈອງຂັ້ນສຸດທ້າຍ (ຂັ້ນຕອນທີ 2), ຈັດການລົດ ແລະ ປ່ຽນສິດຂອງຜູ້ໃຊ້ໃນແຂວງ${branchOf(pending.user)}ໄດ້.`
                  : 'ຜູ້ໃຊ້ນີ້ຈະເສຍສິດເຂົ້າໜ້າຜູ້ດູແລທັນທີ ແລະ ຈະຈອງລົດໄດ້ຄືພະນັກງານທົ່ວໄປ.'}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={saving}>ຍົກເລີກ</AlertDialogCancel>
            <AlertDialogAction
              variant={pending?.role === 'user' ? 'destructive' : 'default'}
              disabled={saving}
              onClick={applyRole}
            >
              {saving ? 'ກຳລັງບັນທຶກ…' : 'ຢືນຢັນ'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={!!toDelete} onOpenChange={(open) => !open && !deleting && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {toDelete?.mode === 'reject' ? 'ປະຕິເສດ ແລະ ລົບ' : 'ລົບ'} {toDelete?.user.name} ບໍ?
            </AlertDialogTitle>
            <AlertDialogDescription>
              ຂໍ້ມູນບັນຊີຂອງຜູ້ໃຊ້ນີ້ຈະຖືກລົບອອກຈາກລະບົບທັນທີ ແລະ ບໍ່ສາມາດກູ້ຄືນໄດ້. ຖ້າເຂົ້າສູ່ລະບົບອີກຄັ້ງ
              ຈະຕ້ອງລໍຖ້າການອະນຸມັດໃໝ່.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>ຍົກເລີກ</AlertDialogCancel>
            <AlertDialogAction variant="destructive" disabled={deleting} onClick={removeUser}>
              {deleting ? 'ກຳລັງລົບ…' : toDelete?.mode === 'reject' ? 'ປະຕິເສດ ແລະ ລົບ' : 'ລົບ'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  )
}
