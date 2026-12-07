'use client'

import { createContext, useContext, useEffect, useState } from 'react'
import { onAuthStateChanged, signOut as fbSignOut, type User } from 'firebase/auth'
import { doc, getDoc, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore'
import { auth, db } from '@/lib/firebase'
import type { UserProfile } from '@/lib/booking-data'

interface AuthState {
  /** true until we know whether someone is signed in and their profile is loaded */
  loading: boolean
  firebaseUser: User | null
  profile: UserProfile | null
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthState | null>(null)

/**
 * Creates users/{uid} on first sign-in. New accounts always start as role "user"
 * with status "pending", and need an admin's approval before they can use the system.
 */
export async function ensureUserProfile(user: User): Promise<UserProfile> {
  const ref = doc(db, 'users', user.uid)
  const snap = await getDoc(ref)
  if (snap.exists()) return { id: snap.id, ...(snap.data() as Omit<UserProfile, 'id'>) }

  const profile: Omit<UserProfile, 'id'> = {
    name: user.displayName || user.email?.split('@')[0] || 'User',
    email: user.email ?? '',
    department: '',
    // '' = not picked yet; the sign-up form or the waiting screen sets it.
    branch: '',
    role: 'user',
    status: 'pending',
  }
  await setDoc(ref, { ...profile, createdAt: serverTimestamp() })
  return { id: user.uid, ...profile }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null)
  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let unsubProfile: (() => void) | undefined

    const unsubAuth = onAuthStateChanged(auth, async (user) => {
      unsubProfile?.()
      unsubProfile = undefined
      setFirebaseUser(user)

      if (!user) {
        setProfile(null)
        setLoading(false)
        return
      }

      setLoading(true)
      try {
        await ensureUserProfile(user)
      } catch (err) {
        console.error('Could not create user profile', err)
      }
      // Live updates, so a role change made in the console applies without re-login.
      unsubProfile = onSnapshot(
        doc(db, 'users', user.uid),
        (snap) => {
          setProfile(snap.exists() ? { id: snap.id, ...(snap.data() as Omit<UserProfile, 'id'>) } : null)
          setLoading(false)
        },
        (err) => {
          console.error('Could not load user profile', err)
          setProfile(null)
          setLoading(false)
        },
      )
    })

    return () => {
      unsubProfile?.()
      unsubAuth()
    }
  }, [])

  return (
    <AuthContext.Provider value={{ loading, firebaseUser, profile, signOut: () => fbSignOut(auth) }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
