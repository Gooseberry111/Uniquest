import { BookOpen, Building2, Globe2, HandCoins, Target, type LucideIcon } from 'lucide-react'
import { LAUNCH_COUNTRIES } from '@/constants/catalog'
import { paths } from '@/routes/paths'

export const SITE = {
  name: 'Uniquest',
  tagline: 'Find where you belong.',
  description:
    'Discover universities and programmes that match your qualifications, budget and ambitions. Then compare, plan and apply with confidence.',
} as const

export interface NavItem {
  label: string
  to: string
}

export interface ExploreItem extends NavItem {
  description: string
  icon: LucideIcon
}

/** Items in the header's "Explore" menu. */
export const EXPLORE_NAV: readonly ExploreItem[] = [
  {
    label: 'Universities',
    to: paths.universities,
    description: 'Search institutions by country, city and subject',
    icon: Building2,
  },
  {
    label: 'Programmes',
    to: paths.programmes,
    description: 'Bachelor’s, Master’s and PhD courses',
    icon: BookOpen,
  },
  {
    label: 'Countries',
    to: paths.countries,
    description: 'Costs, languages and official visa resources',
    icon: Globe2,
  },
  {
    label: 'Scholarships',
    to: paths.scholarships,
    description: 'Funding linked to official providers',
    icon: HandCoins,
  },
  {
    label: 'Find my university',
    to: paths.findMyUniversity,
    description: 'Get matched to programmes that fit you',
    icon: Target,
  },
]

/** Top-level links shown next to "Explore". */
export const PRIMARY_NAV: readonly NavItem[] = [
  { label: 'Compare', to: paths.compare },
  { label: 'Scholarships', to: paths.scholarships },
  { label: 'Calculator', to: paths.costCalculator },
]

export interface FooterGroup {
  title: string
  links: readonly NavItem[]
}

export const FOOTER_NAV: readonly FooterGroup[] = [
  {
    title: 'Discover',
    links: [
      { label: 'Universities', to: paths.universities },
      { label: 'Programmes', to: paths.programmes },
      { label: 'Countries', to: paths.countries },
      { label: 'Scholarships', to: paths.scholarships },
    ],
  },
  {
    title: 'Destinations',
    links: [
      { label: 'United States', to: paths.country('united-states') },
      { label: 'United Kingdom', to: paths.country('united-kingdom') },
      { label: 'Canada', to: paths.country('canada') },
      { label: 'Australia', to: paths.country('australia') },
      { label: `All ${LAUNCH_COUNTRIES.length} countries`, to: paths.countries },
    ],
  },
  {
    title: 'Plan',
    links: [
      { label: 'Find my university', to: paths.findMyUniversity },
      { label: 'Compare', to: paths.compare },
      { label: 'Cost calculator', to: paths.costCalculator },
    ],
  },
  {
    title: 'Account',
    links: [
      { label: 'Log in', to: paths.login },
      { label: 'Create an account', to: paths.register },
      { label: 'Dashboard', to: paths.dashboard },
    ],
  },
]

/** Supported interface languages. Only English ships at launch. */
export const LANGUAGES = [{ code: 'en', label: 'English', short: 'EN' }] as const
