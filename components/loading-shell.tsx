import { Skeleton } from '@/components/ui/skeleton'

export function LoadingShell() {
  return (
    <div className="min-h-svh bg-background">
      <div className="h-16 border-b bg-card" />
      <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-8 sm:px-6">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-10 w-full max-w-xl" />
        <Skeleton className="h-96 w-full" />
      </div>
    </div>
  )
}
