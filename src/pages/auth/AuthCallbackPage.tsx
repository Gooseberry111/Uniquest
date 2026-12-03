import { MailWarning } from 'lucide-react'
import { useEffect } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { AuthShell } from '@/components/auth/AuthShell'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/feedback'
import { safeRedirect, useAuth } from '@/features/authentication/auth-context'
import { emailLinkResult, passwordRecovery } from '@/features/authentication/auth-link'
import { paths } from '@/routes/paths'

/** Landing page for links in our emails: finish signing in, then continue. */
export default function AuthCallbackPage() {
  const { status } = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const next = safeRedirect(params.get('next'), paths.dashboard)
  const resetting = next === paths.resetPassword
  const ready = status !== 'loading'
  // A link that failed must never fall through to someone else's open session.
  const ok = ready && status === 'signed_in' && emailLinkResult() !== 'failed'

  useEffect(() => {
    if (!ok) return
    if (resetting && emailLinkResult() === 'worked') passwordRecovery.start()
    navigate(next, { replace: true })
  }, [ok, resetting, next, navigate])

  if (!ready || ok)
    return (
      <div className="flex flex-1 items-center justify-center py-24">
        <title>Signing you in | Uniquest</title>
        <Spinner className="size-7" label="Signing you in" />
      </div>
    )

  return (
    <AuthShell
      documentTitle="Link not accepted"
      icon={MailWarning}
      title="That link didn’t work"
      subtitle={
        resetting
          ? 'It may have expired, been used already, or been opened in a different browser from the one you asked from.'
          : 'It may have expired or been used already. If you opened it in a different browser, your address is probably confirmed and you can simply log in.'
      }
      panelTitle="Links work once."
      points={[
        'They expire soon, to keep your account safe',
        'Open them on the device you asked from',
      ]}
    >
      <Button asChild size="lg" className="mt-7">
        {resetting ? (
          <Link to={paths.forgotPassword}>Send me a new link</Link>
        ) : (
          <Link to={`${paths.login}?${new URLSearchParams({ next }).toString()}`}>Log in</Link>
        )}
      </Button>
    </AuthShell>
  )
}
