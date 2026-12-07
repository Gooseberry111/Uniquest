import { Link } from 'react-router'
import { Container } from '@/components/layout/Container'
import { SectionHeading } from '@/components/layout/SectionHeading'
import { Accordion } from '@/components/ui/accordion'
import { LAUNCH_COUNTRIES, REGIONS } from '@/constants/catalog'
import { paths } from '@/routes/paths'

const FAQ_ITEMS = [
  {
    id: 'free',
    title: 'Is Uniquest free to use?',
    content:
      'Yes. Searching, comparing, saving and planning are free for students. We do not sell personal data.',
  },
  {
    id: 'sources',
    title: 'Where does Uniquest’s information come from?',
    content:
      'From official university websites, scholarship providers and government portals. Each record shows its source and when it was last verified. Always confirm the details with the institution before you apply.',
  },
  {
    id: 'match',
    title: 'Does a high match mean I will be admitted?',
    content:
      'No. Uniquest shows eligibility (whether you appear to meet the published entry requirements) separately from preference match (how well a programme fits what you want). Only universities make admission decisions.',
  },
  {
    id: 'countries',
    title: 'Which countries does Uniquest cover?',
    content: (
      <>
        We are launching with {LAUNCH_COUNTRIES.length} countries across {REGIONS.length} regions:{' '}
        Africa, Asia, Europe, the Middle East, North America and Oceania. Every region is treated
        equally, and more destinations will follow.{' '}
        <Link
          to={paths.countries}
          className="font-semibold text-primary underline-offset-4 hover:underline"
        >
          Explore countries
        </Link>
      </>
    ),
  },
  {
    id: 'account',
    title: 'Do I need an account?',
    content:
      'No. You can browse universities, programmes, countries and scholarships as a guest. A free account lets you save options, get personalised matches and track your applications.',
  },
  {
    id: 'currency',
    title: 'How are costs converted between currencies?',
    content:
      'We always show the original amount alongside an indicative conversion, with the exchange rate date and source. Conversions are estimates: you pay in the currency the university charges.',
  },
] as const

export function Faq() {
  return (
    <section aria-labelledby="faq-heading" className="bg-section-fade py-16 sm:py-24">
      <Container className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,22rem)_1fr] lg:gap-16">
        <SectionHeading
          eyebrow="FAQ"
          title={<span id="faq-heading">Questions, answered</span>}
          description="Everything you need to know before you start exploring."
          className="lg:sticky lg:top-32 lg:self-start"
        />
        <Accordion items={FAQ_ITEMS} />
      </Container>
    </section>
  )
}
