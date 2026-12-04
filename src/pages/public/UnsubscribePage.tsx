import { useMutation } from '@tanstack/react-query'
import { MailX } from 'lucide-react'
import { Link, useSearchParams } from 'react-router'
import { AuthNotice } from '@/components/auth/AuthNotice'
import { Container } from '@/components/layout/Container'
import { Button } from '@/components/ui/button'
import { IconBadge } from '@/components/ui/icon-badge'
import { paths } from '@/routes/paths'
import { unsubscribeEmails } from '@/services/workspace'

/**
 * Stops reminder emails without logging in. It takes a click, because mail
 * programs open the links in an email on their own to check them.
 */
export default function UnsubscribePage() {
  const [params] = useSearchParams()
  const token = params.get('token') ?? ''
  const stop = useMutation({ mutationFn: () => unsubscribeEmails(token) })
  const valid = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(token) && stop.data !== false
  return (
    <Container className="flex max-w-xl flex-col items-center py-16 text-center sm:py-24">
      <title>Stop reminder emails | Uniquest</title>
      <meta name="robots" content="noindex" />
      <IconBadge icon={MailX} size="lg" />
      <h1 className="mt-6 text-3xl font-bold tracking-tight text-ink">
        {stop.data ? 'You won’t get any more reminder emails' : 'Stop reminder emails'}
      </h1>
      <p className="mt-3 mb-8 text-ink-secondary">
        {stop.data
          ? 'Your reminders still appear under Notifications in your dashboard.'
          : valid
            ? 'We keep showing your reminders in your dashboard.'
            : 'This link is incomplete or no longer works. You can switch the emails off in your dashboard.'}
      </p>
      {stop.error && (
        <div className="mb-6">
          <AuthNotice tone="error">{stop.error.message}</AuthNotice>
        </div>
      )}
      {!stop.data && valid ? (
        <Button size="lg" loading={stop.isPending} onClick={() => stop.mutate()}>
          Stop the emails
        </Button>
      ) : (
        <Button asChild variant="outline">
          <Link to={paths.dashboardNotifications}>Open notifications</Link>
        </Button>
      )}
    </Container>
  )
}
