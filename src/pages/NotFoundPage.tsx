import { Compass } from 'lucide-react'
import { Link } from 'react-router'
import { Container } from '@/components/layout/Container'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/feedback'
import { paths } from '@/routes/paths'

export default function NotFoundPage() {
  return (
    <>
      <title>Page not found | Uniquest</title>
      <Container className="flex flex-1 items-center py-16 sm:py-24">
        <EmptyState
          className="w-full"
          icon={Compass}
          titleAs="h1"
          title="We couldn’t find that page"
          description="The link may be broken or the page may have moved. Let’s get you back on your way."
          action={
            <>
              <Button asChild>
                <Link to={paths.home}>Go to homepage</Link>
              </Button>
              <Button asChild variant="outline">
                <Link to={paths.universities}>Explore universities</Link>
              </Button>
            </>
          }
        />
      </Container>
    </>
  )
}
