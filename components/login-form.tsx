'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Eye, EyeOff } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel, FieldSeparator } from '@/components/ui/field'
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from '@/components/ui/input-group'

import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Spinner } from '@/components/ui/spinner'
import { BRANCHES, DEPARTMENTS, isAdminRole } from '@/lib/booking-data'

const FILLED_INPUT = 'h-11 border-primary/25 bg-primary/[0.07] shadow-none dark:bg-primary/15'
const LABEL = 'text-primary'
const departmentItems = DEPARTMENTS.map((d) => ({ value: d, label: d }))
const branchItems = BRANCHES.map((b) => ({ value: b, label: b }))
import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  updateProfile,
  type User,
} from 'firebase/auth'
import { doc, updateDoc } from 'firebase/firestore'
import { ensureUserProfile } from '@/components/auth-provider'
import { auth, db } from '@/lib/firebase'

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" data-icon="inline-start">
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1z" />
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23z" />
      <path fill="#FBBC05" d="M5.84 14.1A6.6 6.6 0 0 1 5.5 12c0-.73.13-1.44.34-2.1V7.06H2.18A11 11 0 0 0 1 12c0 1.77.42 3.45 1.18 4.94l3.66-2.84z" />
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1A11 11 0 0 0 2.18 7.06l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38z" />
    </svg>
  )
}

function authErrorMessage(err: unknown) {
  const code = (err as { code?: string })?.code ?? ''
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'ອີເມວ ຫຼື ລະຫັດຜ່ານບໍ່ຖືກຕ້ອງ.'
    case 'auth/too-many-requests':
      return 'ພະຍາຍາມຫຼາຍເກີນໄປ. ກະລຸນາລໍຖ້າຈັກໜ້ອຍແລ້ວລອງໃໝ່.'
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return ''
    case 'auth/email-already-in-use':
      return 'ອີເມວນີ້ມີບັນຊີແລ້ວ. ກະລຸນາເຂົ້າສູ່ລະບົບແທນ.'
    case 'auth/weak-password':
      return 'ລະຫັດຜ່ານຕ້ອງມີຢ່າງໜ້ອຍ 6 ຕົວອັກສອນ.'
    case 'auth/operation-not-allowed':
      return 'ວິທີເຂົ້າສູ່ລະບົບນີ້ຍັງບໍ່ໄດ້ເປີດໃຊ້ໃນ Firebase.'
    default:
      return 'ເຂົ້າສູ່ລະບົບບໍ່ສຳເລັດ. ກະລຸນາລອງໃໝ່.'
  }
}

export function LoginForm() {
  const router = useRouter()
  const [mode, setMode] = useState<'signin' | 'signup'>('signin')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [department, setDepartment] = useState<string | null>(null)
  const [branch, setBranch] = useState<string | null>(null)
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState<'email' | 'google' | null>(null)
  const signingUp = mode === 'signup'

  async function finishSignIn(user: User) {
    const profile = await ensureUserProfile(user)
    router.replace(isAdminRole(profile.role) ? '/admin' : '/')
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!/^\S+@\S+\.\S+$/.test(email)) return setError('ກະລຸນາໃສ່ອີເມວບ່ອນເຮັດວຽກທີ່ຖືກຕ້ອງ.')
    if (password.length < 6) return setError('ລະຫັດຜ່ານຕ້ອງມີຢ່າງໜ້ອຍ 6 ຕົວອັກສອນ.')
    if (signingUp && confirmPassword !== password) return setError('ຢືນຢັນລະຫັດບໍ່ກົງກັນ.')
    if (signingUp && !name.trim()) return setError('ກະລຸນາໃສ່ຊື່ ແລະ ນາມສະກຸນ.')
    if (signingUp && !branch) return setError('ກະລຸນາເລືອກແຂວງ (ສາຂາ) ທີ່ສັງກັດ.')
    if (signingUp && !department) return setError('ກະລຸນາເລືອກພະແນກທີ່ສັງກັດ.')
    setError('')
    setLoading('email')
    try {
      if (signingUp) {
        // Creates the account in Firebase Authentication, then names its users/{uid} profile.
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password)
        await updateProfile(cred.user, { displayName: name.trim() })
        await ensureUserProfile(cred.user)
        await updateDoc(doc(db, 'users', cred.user.uid), { name: name.trim(), department, branch })
        router.replace('/')
        return
      }
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password)
      await finishSignIn(cred.user)
    } catch (err) {
      setError(authErrorMessage(err))
      setLoading(null)
    }
  }

  async function handleGoogle() {
    setError('')
    setLoading('google')
    try {
      const cred = await signInWithPopup(auth, new GoogleAuthProvider())
      await finishSignIn(cred.user)
    } catch (err) {
      setError(authErrorMessage(err))
      setLoading(null)
    }
  }

  return (
    <div className="flex w-full max-w-md flex-col items-center gap-8">
      <div className="flex flex-col items-center gap-3 text-center">
        <img src="/ssmi-icon.png" alt="" aria-hidden="true" className="size-20" />
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-primary sm:text-3xl">ລະບົບຈອງລົດ SSMI</h1>
        <p className="text-muted-foreground">
          {signingUp ? 'ສ້າງບັນຊີໃໝ່' : 'ເຂົ້າສູ່ລະບົບ'}
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        noValidate
        className="w-full rounded-2xl border bg-card p-6 shadow-xl shadow-primary/5 sm:p-8"
      >
        <FieldGroup>
          <Field data-invalid={(!!error && error.includes('ອີເມວ')) || undefined}>
            <FieldLabel htmlFor="email" className={LABEL}>ອີເມວ</FieldLabel>
            <InputGroup className={FILLED_INPUT}>
              <InputGroupInput
                id="email"
                type="email"
                autoComplete="email"
                placeholder="ກະລຸນາໃສ່ອີເມວຂອງທ່ານ"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                aria-invalid={(!!error && error.includes('ອີເມວ')) || undefined}
              />
            </InputGroup>
          </Field>
          <Field data-invalid={(!!error && error.includes('ລະຫັດຜ່ານ')) || undefined}>
            <div className="flex items-center justify-between">
              <FieldLabel htmlFor="password" className={LABEL}>ລະຫັດຜ່ານ</FieldLabel>
              <Link href="#" className="text-xs font-medium text-primary underline-offset-4 hover:underline">
                ລືມລະຫັດຜ່ານ?
              </Link>
            </div>
            <InputGroup className={FILLED_INPUT}>
              <InputGroupInput
                id="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete={signingUp ? 'new-password' : 'current-password'}
                placeholder="ລະຫັດຜ່ານ 6 ຕົວເລກ"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                aria-invalid={(!!error && error.includes('ລະຫັດຜ່ານ')) || undefined}
              />
              <InputGroupAddon align="inline-end">
                <InputGroupButton
                  size="icon-xs"
                  onClick={() => setShowPassword((s) => !s)}
                  aria-label={showPassword ? 'ເຊື່ອງລະຫັດຜ່ານ' : 'ສະແດງລະຫັດຜ່ານ'}
                >
                  {showPassword ? <EyeOff /> : <Eye />}
                </InputGroupButton>
              </InputGroupAddon>
            </InputGroup>
          </Field>
          {signingUp && (
            <>
              <Field data-invalid={(!!error && error.includes('ຢືນຢັນ')) || undefined}>
                <FieldLabel htmlFor="confirm-password" className={LABEL}>ຢືນຢັນລະຫັດຜ່ານ</FieldLabel>
                <InputGroup className={FILLED_INPUT}>
                  <InputGroupInput
                    id="confirm-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    placeholder="ໃສ່ລະຫັດຜ່ານອີກຄັ້ງ"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    aria-invalid={(!!error && error.includes('ຢືນຢັນ')) || undefined}
                  />
                </InputGroup>
              </Field>
              <Field data-invalid={(!!error && error.includes('ຊື່')) || undefined}>
                <FieldLabel htmlFor="name" className={LABEL}>ຊື່ ແລະ ນາມສະກຸນ</FieldLabel>
                <InputGroup className={FILLED_INPUT}>
                  <InputGroupInput
                    id="name"
                    autoComplete="name"
                    placeholder="ຊື່ ແລະ ນາມສະກຸນຂອງທ່ານ"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    aria-invalid={(!!error && error.includes('ຊື່')) || undefined}
                  />
                </InputGroup>
              </Field>
              <Field data-invalid={(!!error && error.includes('ແຂວງ')) || undefined}>
                <FieldLabel htmlFor="branch" className={LABEL}>ແຂວງ (ສາຂາ) ທີ່ສັງກັດ</FieldLabel>
                <Select items={branchItems} value={branch} onValueChange={(v) => setBranch(v as string | null)}>
                  <SelectTrigger
                    id="branch"
                    className={`w-full ${FILLED_INPUT}`}
                    aria-invalid={(!!error && error.includes('ແຂວງ')) || undefined}
                  >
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
              </Field>
              <Field data-invalid={(!!error && error.includes('ພະແນກ')) || undefined}>
                <FieldLabel htmlFor="department" className={LABEL}>ພະແນກທີ່ສັງກັດ</FieldLabel>
                <Select
                  items={departmentItems}
                  value={department}
                  onValueChange={(v) => setDepartment(v as string | null)}
                >
                  <SelectTrigger
                    id="department"
                    className={`w-full ${FILLED_INPUT}`}
                    aria-invalid={(!!error && error.includes('ພະແນກ')) || undefined}
                  >
                    <SelectValue placeholder="ເລືອກພະແນກ" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      {DEPARTMENTS.map((d) => (
                        <SelectItem key={d} value={d}>
                          {d}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </Field>
            </>
          )}
          {error && <FieldError>{error}</FieldError>}
          <Field>
            <Button type="submit" size="lg" className="h-11 text-base" disabled={!!loading}>
              {loading === 'email' && <Spinner data-icon="inline-start" />}
              {signingUp ? 'ສ້າງບັນຊີ' : 'ເຂົ້າສູ່ລະບົບ'}
            </Button>
            <FieldDescription className="text-center">
              {signingUp ? 'ມີບັນຊີແລ້ວ? ' : 'ຍັງບໍ່ມີບັນຊີ? '}
              <button
                type="button"
                className="font-medium text-primary underline-offset-4 hover:underline"
                onClick={() => {
                  setMode(signingUp ? 'signin' : 'signup')
                  setConfirmPassword('')
                  setError('')
                }}
              >
                {signingUp ? 'ເຂົ້າສູ່ລະບົບ' : 'ສ້າງບັນຊີໃໝ່'}
              </button>
            </FieldDescription>
          </Field>
          <FieldSeparator>ຫຼື</FieldSeparator>
          <Field>
            <Button
              type="button"
              variant="outline"
              size="lg"
              className="h-11 text-base text-primary hover:text-primary"
              disabled={!!loading}
              onClick={handleGoogle}
            >
              {loading === 'google' ? <Spinner data-icon="inline-start" /> : <GoogleIcon />}
              ເຂົ້າສູ່ລະບົບດ້ວຍ Google
            </Button>
            <FieldDescription className="text-center">
              ຕ້ອງການສິດເຂົ້າໃຊ້? ຕິດຕໍ່ພະແນກບໍລິຫານ ເບີໂທ 020xxxx xxxx.
            </FieldDescription>
          </Field>
        </FieldGroup>
      </form>
    </div>
  )
}
