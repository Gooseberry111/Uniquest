import type { ComponentProps, ElementType } from 'react'
import { cn } from '@/lib/utils'

type ContainerProps<T extends ElementType> = {
  as?: T
} & ComponentProps<T>

/** Centres content at the standard desktop width (1400px) with responsive gutters. */
export function Container<T extends ElementType = 'div'>({
  as,
  className,
  ...props
}: ContainerProps<T>) {
  const Component = as ?? 'div'
  return (
    <Component
      className={cn('mx-auto w-full max-w-[1400px] px-4 sm:px-6 lg:px-8', className)}
      {...props}
    />
  )
}
