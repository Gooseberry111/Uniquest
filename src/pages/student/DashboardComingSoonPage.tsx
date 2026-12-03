import { Construction, type LucideIcon } from 'lucide-react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/feedback'
import { paths } from '@/routes/paths'

/** Dashboard areas that are not built yet. Says so plainly. */
export function DashboardComingSoonPage({
  title,
  description,
  icon = Construction,
}: {
  title: string
  description: string
  icon?: LucideIcon
}) {
  return (
    <div className="mx-auto max-w-3xl">
      <title>{`${title} | Uniquest`}</title>
      <EmptyState
        icon={icon}
        titleAs="h1"
        title={title}
        description={`${description} We’re still building this, so it isn’t available yet.`}
        className="bg-white"
        action={
          <Button asChild variant="outline">
            <Link to={paths.universities}>Explore universities</Link>
          </Button>
        }
      />
    </div>
  )
}
