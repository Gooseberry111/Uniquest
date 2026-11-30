import { Plus } from 'lucide-react'
import { Accordion as AccordionPrimitive } from 'radix-ui'
import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

export interface AccordionItemData {
  id: string
  title: ReactNode
  content: ReactNode
}

export function Accordion({
  items,
  className,
}: {
  items: readonly AccordionItemData[]
  className?: string
}) {
  return (
    <AccordionPrimitive.Root
      type="single"
      collapsible
      className={cn('flex flex-col gap-3', className)}
    >
      {items.map((item) => (
        <AccordionPrimitive.Item
          key={item.id}
          value={item.id}
          className="overflow-hidden rounded-2xl border border-line bg-white transition-[border-color,box-shadow] data-[state=open]:border-primary/25 data-[state=open]:shadow-soft"
        >
          <AccordionPrimitive.Header>
            <AccordionPrimitive.Trigger className="group flex w-full items-center justify-between gap-6 px-5 py-4 text-left text-[0.9375rem] font-semibold text-ink sm:px-6 sm:py-5 sm:text-base">
              {item.title}
              <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-lavender-soft text-primary transition-[transform,background-color] duration-300 group-data-[state=open]:rotate-45 group-data-[state=open]:bg-primary group-data-[state=open]:text-white">
                <Plus className="size-4" aria-hidden="true" />
              </span>
            </AccordionPrimitive.Trigger>
          </AccordionPrimitive.Header>
          <AccordionPrimitive.Content className="overflow-hidden data-[state=closed]:animate-accordion-up data-[state=open]:animate-accordion-down">
            <div className="px-5 pb-5 text-[0.9375rem] leading-relaxed text-ink-secondary sm:px-6 sm:pb-6">
              {item.content}
            </div>
          </AccordionPrimitive.Content>
        </AccordionPrimitive.Item>
      ))}
    </AccordionPrimitive.Root>
  )
}
