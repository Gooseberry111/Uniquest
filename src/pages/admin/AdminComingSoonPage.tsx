import { Construction } from 'lucide-react'
import { EmptyState } from '@/components/ui/feedback'

/** Admin areas scheduled for Phase 8 (production administration). */
export function AdminComingSoonPage({
  title,
  description,
}: {
  title: string
  description: string
}) {
  return (
    <div className="mx-auto max-w-3xl">
      <title>{`${title} | Uniquest admin`}</title>
      <EmptyState
        icon={Construction}
        titleAs="h1"
        title={title}
        description={`${description} This area is planned for Phase 8 and isn’t available yet.`}
        className="bg-white"
      />
    </div>
  )
}
