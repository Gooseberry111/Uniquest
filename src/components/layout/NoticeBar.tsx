import { CircleAlert, CircleCheck, X } from 'lucide-react'
import { Link } from 'react-router'
import { closeNotice, useNotice } from '@/lib/notice'
import { cn } from '@/lib/utils'

export function NoticeBar() {
  const notice = useNotice()
  const error = notice?.tone === 'error'
  const Icon = error ? CircleAlert : CircleCheck
  return (
    // Always in the page, so screen readers announce what appears in it.
    <div
      role="status"
      className="pointer-events-none fixed inset-x-0 top-24 z-[60] flex justify-center px-4"
    >
      {notice && (
        <div className="pointer-events-auto flex max-w-md min-w-0 animate-fade-in items-center gap-3 rounded-2xl border border-line bg-white py-2.5 pr-2 pl-4 text-sm text-ink shadow-lift">
          <Icon
            className={cn('size-5 shrink-0', error ? 'text-danger' : 'text-success')}
            aria-hidden="true"
          />
          <span className="line-clamp-2 min-w-0 font-medium break-words">{notice.text}</span>
          {notice.link && (
            <Link
              to={notice.link.to}
              onClick={closeNotice}
              className="shrink-0 font-semibold text-primary hover:underline"
            >
              {notice.link.label}
            </Link>
          )}
          <button
            type="button"
            aria-label="Close message"
            onClick={closeNotice}
            className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-ink-secondary hover:bg-lavender-soft hover:text-primary"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  )
}
