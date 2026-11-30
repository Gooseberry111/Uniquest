import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'
import { inputBaseClass } from './variants'

export function Input({ className, type = 'text', ...props }: ComponentProps<'input'>) {
  return <input type={type} className={cn(inputBaseClass, 'h-11', className)} {...props} />
}

export function Textarea({ className, ...props }: ComponentProps<'textarea'>) {
  return <textarea className={cn(inputBaseClass, 'min-h-28 resize-y py-3', className)} {...props} />
}
