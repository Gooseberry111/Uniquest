import { Link } from 'react-router'
import { Logo } from '@/components/brand/Logo'
import { FOOTER_NAV, SITE } from '@/constants/site'
import { paths } from '@/routes/paths'
import { Container } from './Container'

const CURRENT_YEAR = new Date().getFullYear()

export function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-line bg-surface">
      <Container className="grid grid-cols-1 gap-10 py-12 sm:py-16 lg:grid-cols-[1fr_2.3fr] lg:gap-16">
        <div className="flex max-w-sm flex-col gap-4">
          <Link to={paths.home} className="self-start rounded-xl" aria-label="Uniquest home">
            <Logo size={32} />
          </Link>
          <p className="text-[0.9375rem] font-semibold text-ink">{SITE.tagline}</p>
          <p className="text-sm leading-relaxed text-ink-secondary">{SITE.description}</p>
        </div>

        <nav aria-label="Footer" className="grid grid-cols-2 gap-8 sm:grid-cols-4">
          {FOOTER_NAV.map((group) => (
            <div key={group.title}>
              <h2 className="text-sm font-semibold text-ink">{group.title}</h2>
              <ul className="mt-4 flex flex-col gap-3">
                {group.links.map((link) => (
                  <li key={link.to}>
                    <Link
                      to={link.to}
                      className="rounded text-sm text-ink-secondary transition-colors hover:text-primary"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </Container>

      <div className="border-t border-line">
        <Container className="flex flex-col gap-2 py-6 text-[0.8125rem] text-ink-secondary md:flex-row md:items-center md:justify-between md:gap-8">
          <p className="shrink-0">
            © {CURRENT_YEAR} Uniquest. Free for students.{' '}
            <Link to={paths.privacy} className="font-medium hover:text-primary hover:underline">
              How we use your data
            </Link>
          </p>
          <p className="max-w-xl md:text-right">
            Always confirm fees, requirements and deadlines with the official institution before
            applying.
          </p>
        </Container>
      </div>
    </footer>
  )
}
