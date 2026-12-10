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
  /** Photo as a JPEG data URL (shrunk in the browser, see resizeVehiclePhoto). */
  photo?: string
  /** Last move between provinces: where it came from, when (ISO) and who moved it. */
  transferredFrom?: string
  transferredAt?: string
  transferredByName?: string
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

/**
 * Two-step approval (one-step in SINGLE_STEP_BRANCHES: pending → approved by the province manager):
 *   pending       → waits for the head of the requester's department (ຫົວໜ້າພະແນກ)
 *   head_approved → the head approved; waits for the system admin / province manager
 *   approved      → fully approved; the vehicle key may be handed out
 */
export type BookingStatus = 'pending' | 'head_approved' | 'approved' | 'rejected' | 'cancelled'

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
  /** Name of the department head who gave the first approval. */
  headApprovedByName?: string
  /** Set when the vehicle was returned before the booked end; `end` is moved to this time. */
  returnedAt?: string
  /** Last change to the booking (ISO): approval, rejection, edit. */
  updatedAt?: string
}

/**
 * user:       staff of one province.
 * admin:      head of a department (ຫົວໜ້າພະແນກ) — manages one province like a province
 *             admin, and gives the first approval to bookings of their own department.
 * manager:    province manager (ຜູ້ຄຸ້ມຄອງແຂວງ) — manages one province, and gives the
 *             final approval to bookings of that province.
 * superadmin: sees and manages every province; may give either approval.
 */
export type Role = 'user' | 'admin' | 'manager' | 'superadmin'

export const ROLE_LABELS: Record<Role, string> = {
  user: 'ພະນັກງານ',
  admin: 'ຫົວໜ້າພະແນກ',
  manager: 'ຜູ້ຄຸ້ມຄອງແຂວງ',
  superadmin: 'ຜູ້ດູແລລະບົບ',
}

export const parseRole = (v: unknown): Role =>
  v === 'admin' || v === 'manager' || v === 'superadmin' ? v : 'user'
/** Any role that opens the admin page. */
export const isAdminRole = (r: Role | undefined) => r === 'admin' || r === 'manager' || r === 'superadmin'
/** Province-level admin roles (head of department, province manager). Must match firestore.rules. */
export const isProvinceAdmin = (r: Role | undefined) => r === 'admin' || r === 'manager'
export const isSuperAdmin = (r: Role | undefined) => r === 'superadmin'

type Approver = Pick<UserProfile, 'role' | 'department'> & { branch?: string }

/**
 * Provinces with one-step approval: the province manager (ຜູ້ຄຸ້ມຄອງແຂວງ) approves a
 * pending booking directly, with no department-head step. Must match firestore.rules.
 */
export const SINGLE_STEP_BRANCHES: readonly string[] = [
  'ໄຊຍະບູລີ',
  'ອຸດົມໄຊ',
  'ບໍ່ແກ້ວ',
  'ຫຼວງນ້ຳທາ',
  'ຜົ້ງສາລີ',
  'ນະຄອນຫຼວງວຽງຈັນ',
  'ໄຊສົມບູນ',
]

export const isSingleStepBranch = (x: { branch?: string } | null | undefined) =>
  SINGLE_STEP_BRANCHES.includes(branchOf(x))

/** Step 1: the head of the booking's department in its province (or the superadmin). Must match firestore.rules. */
export const canHeadApprove = (u: Approver, b: Booking) =>
  b.status === 'pending' &&
  !isSingleStepBranch(b) &&
  (isSuperAdmin(u.role) || (u.role === 'admin' && branchOf(u) === branchOf(b) && u.department === b.department))

/**
 * Step 2: the superadmin or the province manager. In a one-step province they approve
 * a pending booking directly. Must match firestore.rules.
 */
export const canFinalApprove = (u: Approver, b: Booking) =>
  (b.status === 'head_approved' || (b.status === 'pending' && isSingleStepBranch(b))) &&
  (isSuperAdmin(u.role) || (u.role === 'manager' && branchOf(u) === branchOf(b)))

/** Badge text for a booking's status; a pending booking in a one-step province waits for the manager. */
export const statusLabel = (status: BookingStatus, branch?: { branch?: string } | null) =>
  status === 'pending' && branch && isSingleStepBranch(branch)
    ? 'ລໍຜູ້ຄຸ້ມຄອງແຂວງອະນຸມັດ'
    : STATUS_LABELS[status].lo

/** The requester may hand the vehicle back early while an approved trip is under way. */
export const canReturnEarly = (b: Booking, now: Date) =>
  b.status === 'approved' && !b.returnedAt && new Date(b.start) <= now && new Date(b.end) > now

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

export const ACTIVE_STATUSES: BookingStatus[] = ['pending', 'head_approved', 'approved']

/** Still waiting for one of the two approvals. */
export const isAwaitingApproval = (s: BookingStatus) => s === 'pending' || s === 'head_approved'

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
  pending: { en: 'Awaiting department head', lo: 'ລໍຫົວໜ້າພະແນກອະນຸມັດ' },
  head_approved: { en: 'Awaiting final approval', lo: 'ລໍຜູ້ດູແລລະບົບອະນຸມັດ' },
  approved: { en: 'Approved', lo: 'ອະນຸມັດແລ້ວ' },
  rejected: { en: 'Rejected', lo: 'ຖືກປະຕິເສດ' },
  cancelled: { en: 'Cancelled', lo: 'ຍົກເລີກ' },
}
