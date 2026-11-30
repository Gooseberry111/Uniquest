import { ArrowLeft, Construction, type LucideIcon } from 'lucide-react'
import { Link } from 'react-router'
import { Container } from '@/components/layout/Container'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { IconBadge } from '@/components/ui/icon-badge'
import { paths } from '@/routes/paths'

export interface ComingSoonPageProps {
  title: string
  description: string
  icon?: LucideIcon
}

/**
 * Honest placeholder for routes whose feature has not been built yet.
 * Every route in the spec is registered from day one so that links never
 * 404; this page clearly tells visitors the feature is still in progress
 * rather than presenting a fake or non-functional screen.
 */
export function ComingSoonPage({ title, description, icon = Construction }: ComingSoonPageProps) {
  return (
    <>
      <title>{`${title} | Uniquest`}</title>
      <section className="flex flex-1 items-center bg-hero-gradient py-16 sm:py-24">
        <Container className="flex flex-col items-center text-center">
          <IconBadge icon={icon} size="lg" tone="white" />
          <Badge variant="soft" size="md" className="mt-6">
            In development
          </Badge>
          <h1 className="mt-4 text-section-sm font-bold text-ink sm:text-section">{title}</h1>
          <p className="mt-3 max-w-xl text-[0.9375rem] leading-relaxed text-ink-secondary sm:text-base">
            {description}
          </p>
          <p className="mt-2 max-w-xl text-sm text-ink-secondary">
            This part of Uniquest is still being built and isn’t available yet.
          </p>
          <Button asChild variant="outline" className="mt-8">
            <Link to={paths.home}>
              <ArrowLeft aria-hidden="true" />
              Back to home
            </Link>
          </Button>
        </Container>
      </section>
    </>
  )
}
