export type VehicleStatus = 'available' | 'maintenance'
export type VehicleType = 'SUV' | 'Pickup' | 'Van' | 'Sedan' | 'Motorcycle'

export const VEHICLE_TYPE_ITEMS: { value: VehicleType; label: string }[] = [
  { value: 'SUV', label: 'SUV' },
  { value: 'Pickup', label: 'ລົດກະບະ' },
  { value: 'Van', label: 'ລົດຕູ້' },
  { value: 'Sedan', label: 'ລົດເກງ' },
  { value: 'Motorcycle', label: 'ລົດຈັກ' },
]

export const vehicleTypeLabel = (t: string) => VEHICLE_TYPE_ITEMS.find((i) => i.value === t)?.label ?? t

/**
 * Provinces (branches). Every user, vehicle, booking and repair belongs to one.
 * Records saved before branches existed have no `branch` field and belong to
 * DEFAULT_BRANCH (branch 1). Must match firestore.rules.
 */
export const BRANCHES = [
  'ຫຼວງພະບາງ',
  'ໄຊຍະບູລີ',
  'ອຸດົມໄຊ',
  'ບໍ່ແກ້ວ',
  'ຫຼວງນ້ຳທາ',
  'ຜົ້ງສາລີ',
  'ນະຄອນຫຼວງວຽງຈັນ',
  'ໄຊສົມບູນ',
] as const

export const DEFAULT_BRANCH = 'ຫຼວງພະບາງ'

/** Superadmin's "every province" view. */
export const ALL_BRANCHES = 'all'

/** A missing field means DEFAULT_BRANCH; '' means a new account that has not picked one yet. */
export const branchOf = (x: { branch?: string } | null | undefined) => x?.branch ?? DEFAULT_BRANCH

export interface Vehicle {
  id: string
  branch?: string
  plate: string
  model: string
  type: VehicleType
  seats: number
  status: VehicleStatus
}

/** Firestore: vehicleRepairs/{id} — one record each time a vehicle goes out for repair. */
export interface VehicleRepair {
  id: string
  branch?: string
  vehicleId: string
  /** Plate and model copied at save time so the report still reads after a vehicle is deleted. */
  plate: string
  model: string
  /** What is wrong with the vehicle. */
  issue: string
  /** Garage / place of repair. */
  location: string
  /** YYYY-MM-DD */
  startDate: string
  /** YYYY-MM-DD; empty while the end date is not known yet. */
  endDate: string
  /** Marked done with the "ສຳເລັດແລ້ວ" button (may be before the planned end date). */
  completed?: boolean
  createdBy: string
  createdByName: string
}

/** Department that may record repairs besides admins. Must match firestore.rules. */
export const REPAIR_DEPARTMENT = 'ພະແນກບໍລິຫານ'

export const canManageRepairs = (p: Pick<UserProfile, 'role' | 'department'> | null | undefined) =>
  !!p && (isAdminRole(p.role) || p.department === REPAIR_DEPARTMENT)

export const DEPARTMENTS = [
  'ພະແນກບໍລິຫານ',
  'ພະແນກບຸກຄະລາກອນ',
  'ຄະນະກວດກາ',
  'ພະແນກບໍລິການ',
  'ພະແນກສິນເຊື່ອລັດ',
  'ພະແນກສິນເຊື່ອຫຼັກຊັບ',
  'ພະແນກບັນຊີ',
  'ກອງເລຂາ',
] as const

/** Firestore documents are capped at 1 MiB; base64 adds ~33%, so keep the raw PDF under this. */
export const MAX_ATTACHMENT_BYTES = 700 * 1024

export type BookingStatus ='pending' | 'approved' | 'rejected' | 'cancelled'

export interface Booking {
  id: string
  branch?: string
  vehicleId: string
  requesterId: string
  requester: string
  department: string
  start: string
  end: string
  destination: string
  purpose: string
  driver: string
  /** Staff travelling along (free text). */
  companions?: string
  /** File name of the PDF evidence; its data lives in bookingFiles/{id}. */
  attachmentName?: string
  status: BookingStatus
  rejectionReason?: string
}

/**
 * user: staff of one province. admin: manages one province.
 * superadmin: sees and manages every province.
 */
export type Role = 'user' | 'admin' | 'superadmin'

export const ROLE_LABELS: Record<Role, string> = {
  user: 'ພະນັກງານ',
  admin: 'ຜູ້ດູແລແຂວງ',
  superadmin: 'ຜູ້ດູແລລະບົບ',
}

export const parseRole = (v: unknown): Role => (v === 'admin' || v === 'superadmin' ? v : 'user')
export const isAdminRole = (r: Role | undefined) => r === 'admin' || r === 'superadmin'
export const isSuperAdmin = (r: Role | undefined) => r === 'superadmin'

/**
 * Account approval. New sign-ups start as "pending" and cannot use the system
 * until an admin approves them. A missing value (accounts made before this
 * field existed) counts as "active".
 */
export type AccountStatus = 'pending' | 'active' | 'rejected'

/** Firestore: users/{uid} — uid is the Firebase Auth uid. */
export interface UserProfile {
  id: string
  name: string
  email: string
  department: string
  role: Role
  branch?: string
  status?: AccountStatus
  position?: string
  phone?: string
  /** Small JPEG data URL (≈256px), stored inline in the user doc. */
  photoURL?: string
}

export function initialsOf(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  return (parts[0][0] + (parts[1]?.[0] ?? '')).toUpperCase()
}

export const ACTIVE_STATUSES: BookingStatus[] = ['pending', 'approved']

export function overlaps(aStart: Date, aEnd: Date, bStart: Date, bEnd: Date) {
  return aStart < bEnd && bStart < aEnd
}

export function findConflicts(
  bookings: Booking[],
  vehicleId: string,
  start: Date,
  end: Date,
  ignoreId?: string,
) {
  return bookings.filter(
    (b) =>
      b.vehicleId === vehicleId &&
      b.id !== ignoreId &&
      ACTIVE_STATUSES.includes(b.status) &&
      overlaps(start, end, new Date(b.start), new Date(b.end)),
  )
}

const DAYS = ['ວັນອາທິດ', 'ວັນຈັນ', 'ວັນອັງຄານ', 'ວັນພຸດ', 'ວັນພະຫັດ', 'ວັນສຸກ', 'ວັນເສົາ']

const pad = (n: number) => String(n).padStart(2, '0')

export function formatTime(value: string | Date) {
  const d = new Date(value)
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/** ວັນທີ/ເດືອນ/ປີ, e.g. 27/11/2026 */
export function formatDate(value: string | Date) {
  const d = new Date(value)
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`
}

/** ວັນທີ/ເດືອນ/ປີ ຊົ່ວໂມງ:ນາທີ, e.g. 27/11/2026 14:30 */
export function formatDateTime(value: string | Date) {
  return `${formatDate(value)} ${formatTime(value)}`
}

export function formatDayLabel(value: Date) {
  return `${DAYS[value.getDay()]}, ${formatDate(value)}`
}

export function isSameDay(a: Date, b: Date) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  )
}

export function formatRange(start: string, end: string) {
  const s = new Date(start)
  const e = new Date(end)
  if (isSameDay(s, e)) {
    return `${formatDate(s)}, ${formatTime(s)} – ${formatTime(e)}`
  }
  return `${formatDateTime(s)} → ${formatDateTime(e)}`
}

export function toInputValue(d: Date) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function toDateInputValue(d: Date) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export const STATUS_LABELS: Record<BookingStatus, { en: string; lo: string }> = {
  pending: { en: 'Pending', lo: 'ລໍຖ້າອະນຸມັດ' },
  approved: { en: 'Approved', lo: 'ອະນຸມັດແລ້ວ' },
  rejected: { en: 'Rejected', lo: 'ຖືກປະຕິເສດ' },
  cancelled: { en: 'Cancelled', lo: 'ຍົກເລີກ' },
}
