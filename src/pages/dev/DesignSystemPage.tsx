import { BookOpen, Filter, Heart, Inbox, SearchX, ShieldCheck } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { LogoMark, Logo } from '@/components/brand/Logo'
import { Container } from '@/components/layout/Container'
import { SectionHeading } from '@/components/layout/SectionHeading'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { EmptyState, ErrorState, Skeleton, Spinner } from '@/components/ui/feedback'
import { Field } from '@/components/ui/field'
import { IconBadge } from '@/components/ui/icon-badge'
import { Input, Textarea } from '@/components/ui/input'
import { SearchBar } from '@/components/ui/search-bar'
import { Sheet, SheetContent, SheetTrigger } from '@/components/ui/sheet'

/**
 * DEVELOPMENT ONLY (/_design): living reference for the Uniquest design
 * system. Not registered in production builds.
 */
const COLORS = [
  ['primary', '#5426D9', 'bg-primary'],
  ['primary-deep', '#32118C', 'bg-primary-deep'],
  ['primary-bright', '#7046F5', 'bg-primary-bright'],
  ['lavender', '#EAE3FF', 'bg-lavender'],
  ['lavender-soft', '#F6F3FF', 'bg-lavender-soft'],
  ['surface', '#FBFAFF', 'bg-surface'],
  ['line', '#EAE6F4', 'bg-line'],
  ['ink', '#17133B', 'bg-ink'],
  ['ink-secondary', '#66627D', 'bg-ink-secondary'],
  ['ink-muted', '#89859F', 'bg-ink-muted'],
] as const

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-5 border-t border-line py-10">
      <h2 className="text-xl font-bold tracking-tight text-ink">{title}</h2>
      {children}
    </section>
  )
}

export default function DesignSystemPage() {
  const [lastSearch, setLastSearch] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  return (
    <Container className="py-12">
      <title>Design system | Uniquest</title>
      <SectionHeading
        as="h1"
        eyebrow="Development only"
        title="Uniquest design system"
        description="Tokens and components used across the platform. Defined in src/index.css and src/components/ui."
      />

      <Block title="Logo">
        <div className="flex flex-wrap items-center gap-8">
          <Logo />
          <Logo variant="icon" size={40} />
          <div className="rounded-2xl bg-primary-deep p-4">
            <Logo tone="inverse" />
          </div>
          <LogoMark size={64} />
          <LogoMark size={16} />
        </div>
      </Block>

      <Block title="Colour">
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-5">
          {COLORS.map(([name, hex, cls]) => (
            <div key={name} className="overflow-hidden rounded-2xl border border-line">
              <div className={`h-16 ${cls}`} />
              <div className="p-3">
                <p className="text-sm font-semibold">{name}</p>
                <p className="text-xs text-ink-secondary">{hex}</p>
              </div>
            </div>
          ))}
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="h-20 rounded-2xl bg-brand-gradient" />
          <div className="h-20 rounded-2xl border border-line bg-hero-gradient" />
          <div className="h-20 rounded-2xl border border-line bg-section-fade" />
        </div>
      </Block>

      <Block title="Typography">
        <p className="text-hero-sm font-extrabold sm:text-hero">
          Find where you <span className="text-brand-gradient">belong.</span>
        </p>
        <p className="text-section-sm font-bold sm:text-section">Section heading</p>
        <p className="text-lg font-semibold">Card heading</p>
        <p className="max-w-2xl text-base text-ink-secondary">
          Body text: readable at 15 to 16px with comfortable line height for long descriptions of
          programmes and requirements.
        </p>
        <p className="text-sm text-ink-secondary">Supporting text: 13 to 14px.</p>
      </Block>

      <Block title="Buttons">
        <div className="flex flex-wrap items-center gap-3">
          <Button>Primary</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="outline">Outline</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="link">Link</Button>
          <Button variant="danger">Danger</Button>
          <Button disabled>Disabled</Button>
          <Button
            loading={loading}
            onClick={() => {
              setLoading(true)
              setTimeout(() => setLoading(false), 1500)
            }}
          >
            {loading ? 'Saving…' : 'Click to load'}
          </Button>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button size="sm">Small</Button>
          <Button size="md">Medium</Button>
          <Button size="lg">Large</Button>
          <Button size="icon" variant="outline" aria-label="Save">
            <Heart aria-hidden="true" />
          </Button>
        </div>
      </Block>

      <Block title="Badges & icons">
        <div className="flex flex-wrap items-center gap-2">
          <Badge>Brand</Badge>
          <Badge variant="soft">Soft</Badge>
          <Badge variant="neutral">Neutral</Badge>
          <Badge variant="success">
            <ShieldCheck aria-hidden="true" />
            Verified
          </Badge>
          <Badge variant="warning">Verification due</Badge>
          <Badge variant="danger">Unavailable</Badge>
          <Badge variant="info">Info</Badge>
        </div>
        <div className="flex items-center gap-3">
          <IconBadge icon={BookOpen} size="sm" />
          <IconBadge icon={BookOpen} />
          <IconBadge icon={BookOpen} size="lg" />
          <IconBadge icon={BookOpen} tone="solid" />
          <IconBadge icon={BookOpen} tone="white" />
        </div>
      </Block>

      <Block title="Forms">
        <SearchBar onSearch={setLastSearch} className="max-w-2xl" />
        {lastSearch !== null && (
          <p className="text-sm text-ink-secondary">Submitted: “{lastSearch}”</p>
        )}
        <div className="grid max-w-2xl grid-cols-1 gap-5 sm:grid-cols-2">
          <Field label="Email" required hint="We’ll never share your email.">
            <Input type="email" placeholder="you@example.com" />
          </Field>
          <Field label="GPA" error="Enter a number between 0 and 4.">
            <Input inputMode="decimal" defaultValue="5.2" />
          </Field>
          <Field label="Notes" optional className="sm:col-span-2">
            <Textarea placeholder="Anything else we should know?" />
          </Field>
        </div>
      </Block>

      <Block title="Cards">
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
          <Card>
            <CardHeader>
              <CardTitle>Static card</CardTitle>
              <CardDescription>Default surface with soft shadow.</CardDescription>
            </CardHeader>
            <CardContent className="text-sm">Content area</CardContent>
            <CardFooter>
              <Button size="sm" variant="secondary">
                Action
              </Button>
            </CardFooter>
          </Card>
          <Card interactive>
            <CardHeader>
              <CardTitle>Interactive card</CardTitle>
              <CardDescription>Lifts on hover.</CardDescription>
            </CardHeader>
          </Card>
          <Card className="p-6">
            <div className="flex flex-col gap-3">
              <Skeleton className="h-32" />
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-4 w-1/2" />
            </div>
          </Card>
        </div>
      </Block>

      <Block title="States">
        <div className="flex items-center gap-3 text-sm text-ink-secondary">
          <Spinner /> Loading…
        </div>
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <EmptyState
            icon={SearchX}
            title="No universities match your filters"
            description="Try removing a filter or searching for a different subject."
            action={<Button variant="outline">Clear all filters</Button>}
          />
          <ErrorState action={<Button>Try again</Button>} />
        </div>
        <EmptyState icon={Inbox} title="Nothing saved yet" />
      </Block>

      <Block title="Sheet (mobile menu / filter drawer)">
        <div className="flex gap-3">
          <Sheet>
            <SheetTrigger asChild>
              <Button variant="outline">Open right sheet</Button>
            </SheetTrigger>
            <SheetContent title="Right sheet" description="Used for the mobile menu.">
              <p className="text-sm text-ink-secondary">Panel content</p>
            </SheetContent>
          </Sheet>
          <Sheet>
            <SheetTrigger asChild>
              <Button variant="outline">
                <Filter aria-hidden="true" />
                Open bottom sheet
              </Button>
            </SheetTrigger>
            <SheetContent side="bottom" title="Filters">
              <p className="pb-6 text-sm text-ink-secondary">Mobile filters will live here.</p>
            </SheetContent>
          </Sheet>
        </div>
      </Block>
    </Container>
  )
}
