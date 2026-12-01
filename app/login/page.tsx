import type { Metadata } from 'next'
import { LoginForm } from '@/components/login-form'

export const metadata: Metadata = {
  title: 'ເຂົ້າສູ່ລະບົບ | ລະບົບຈອງລົດ',
  description: 'ເຂົ້າສູ່ລະບົບຈອງລົດພາຍໃນຫ້ອງການ.',
}

// Decorative dots: [left %, top %, size px, opacity]
const DOTS: [number, number, number, number][] = [
  [9, 5, 6, 0.4],
  [21, 13, 6, 0.6],
  [51, 3, 7, 0.8],
  [71, 30, 8, 0.5],
  [81, 20, 4, 0.7],
  [84, 23, 3, 0.6],
  [91, 59, 3, 0.4],
  [76, 82, 7, 0.8],
  [61, 77, 5, 0.5],
  [37, 74, 5, 0.6],
  [28, 84, 4, 0.7],
  [12, 85, 4, 0.5],
  [32, 94, 6, 0.4],
  [6, 40, 5, 0.7],
  [95, 8, 5, 0.6],
]

export default function LoginPage() {
  return (
    <div className="relative flex min-h-svh flex-col items-center overflow-hidden bg-[oklch(0.98_0.008_255)] px-4 py-10 sm:py-14">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        {DOTS.map(([left, top, size, opacity], i) => (
          <span
            key={i}
            className="absolute rounded-full bg-primary"
            style={{
              left: `${left}%`,
              top: `${top}%`,
              width: size,
              height: size,
              opacity,
            }}
          />
        ))}
      </div>

      <main className="relative flex w-full flex-1 flex-col items-center justify-center">
        <LoginForm />
      </main>

      <footer className="relative mt-10 text-center text-xs text-muted-foreground">
      
      </footer>
    </div>
  )
}
