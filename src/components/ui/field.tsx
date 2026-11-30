import { Label as LabelPrimitive } from 'radix-ui'
import { useId, type ComponentProps, type ReactElement, type ReactNode } from 'react'
import { cloneElement, isValidElement } from 'react'
import { cn } from '@/lib/utils'

export function Label({ className, ...props }: ComponentProps<typeof LabelPrimitive.Root>) {
  return (
    <LabelPrimitive.Root
      className={cn('text-sm leading-none font-medium text-ink select-none', className)}
      {...props}
    />
  )
}

interface ControlProps {
  id?: string
  'aria-describedby'?: string
  'aria-invalid'?: boolean
  'aria-required'?: boolean
}

export interface FieldProps {
  label: ReactNode
  /** A single form control (Input, Textarea, select…). Accessibility props are wired automatically. */
  children: ReactElement<ControlProps>
  hint?: ReactNode
  error?: string
  required?: boolean
  optional?: boolean
  className?: string
}

/**
 * Accessible form field: links label, hint and error message to the
 * control via id / aria-describedby / aria-invalid.
 */
export function Field({ label, children, hint, error, required, optional, className }: FieldProps) {
  const autoId = useId()
  const childId = isValidElement(children) ? children.props.id : undefined
  const id = childId ?? autoId
  const hintId = hint ? `${id}-hint` : undefined
  const errorId = error ? `${id}-error` : undefined
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined

  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <Label htmlFor={id}>
        {label}
        {required && (
          <span className="ml-0.5 text-danger" aria-hidden="true">
            *
          </span>
        )}
        {optional && <span className="ml-1.5 font-normal text-ink-secondary">(optional)</span>}
      </Label>
      {cloneElement(children, {
        id,
        'aria-describedby': describedBy,
        'aria-invalid': error ? true : undefined,
        'aria-required': required || undefined,
      })}
      {hint && !error && (
        <p id={hintId} className="text-[0.8125rem] text-ink-secondary">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} role="alert" className="text-[0.8125rem] font-medium text-danger">
          {error}
        </p>
      )}
    </div>
  )
}
