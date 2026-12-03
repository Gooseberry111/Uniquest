import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { resendConfirmation } from '@/features/authentication/auth-actions'
import { AuthNotice } from './AuthNotice'

/** "Send it again" for the email that confirms a new account. */
export function ResendConfirmation({ email }: { email: string }) {
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle')
  const [error, setError] = useState<string | null>(null)

  async function send() {
    setState('sending')
    setError(null)
    try {
      await resendConfirmation(email)
      setState('sent')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'We couldn’t send the email.')
      setState('idle')
    }
  }

  return (
    <div className="flex flex-col items-start gap-3">
      {error && <AuthNotice tone="error">{error}</AuthNotice>}
      {state === 'sent' ? (
        <AuthNotice tone="success">Sent. Check your inbox and spam folder.</AuthNotice>
      ) : (
        <Button variant="secondary" loading={state === 'sending'} onClick={() => void send()}>
          Send the email again
        </Button>
      )}
    </div>
  )
}
