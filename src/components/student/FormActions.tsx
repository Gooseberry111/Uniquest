import { CheckCircle2 } from 'lucide-react'
import type { ReactNode } from 'react'
import { Button } from '@/components/ui/button'

export interface ProfileFormProps<T> {
  initial: T
  /** Called with validated values. Throw to show an error. */
  onSave: (values: T) => Promise<void>
  submitLabel?: string
  /** Extra controls next to the submit button (Back, Skip). */
  actions?: ReactNode
}

export function FormActions({
  submitLabel = 'Save changes',
  saving,
  saved,
  error,
  actions,
}: {
  submitLabel?: string
  saving: boolean
  saved: boolean
  error: string | undefined
  actions?: ReactNode
}) {
  return (
    <div className="flex flex-col gap-3 border-t border-line pt-5">
      {error && (
        <p
          role="alert"
          className="rounded-xl bg-danger-soft px-4 py-3 text-sm font-medium text-danger"
        >
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" loading={saving}>
          {submitLabel}
        </Button>
        {actions}
        <span role="status" className="text-sm font-medium text-success">
          {saved && (
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="size-4" aria-hidden="true" />
              Saved
            </span>
          )}
        </span>
      </div>
    </div>
  )
}
