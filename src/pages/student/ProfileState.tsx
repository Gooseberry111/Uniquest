import type { ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { ErrorState, Skeleton } from '@/components/ui/feedback'
import { useStudentProfile } from '@/features/student/queries'
import type { StudentProfile } from '@/features/student/types'

/** Loads the student's profile and renders `children` once it is here. */
export function ProfileState({ children }: { children: (profile: StudentProfile) => ReactNode }) {
  const { data, error, refetch, isPending } = useStudentProfile()
  if (isPending) return <Skeleton className="h-96 rounded-[1.25rem]" />
  if (error)
    return (
      <ErrorState
        title="We couldn’t load your profile"
        description={error.message}
        action={<Button onClick={() => void refetch()}>Try again</Button>}
      />
    )
  return children(data)
}
