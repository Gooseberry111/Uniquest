import {
  AffordableDestinations,
  FeaturedScholarships,
  FeaturedUniversities,
  PopularProgrammes,
} from '@/components/home/CatalogueHighlights'
import { Faq } from '@/components/home/Faq'
import { FinalCta } from '@/components/home/FinalCta'
import { Hero } from '@/components/home/Hero'
import { HowItWorks } from '@/components/home/HowItWorks'
import { PopularDestinations } from '@/components/home/PopularDestinations'
import { QuickAccess } from '@/components/home/QuickAccess'
import { StatsBand } from '@/components/home/StatsBand'
import { WhyUniquest } from '@/components/home/WhyUniquest'

export default function HomePage() {
  return (
    <>
      <title>Uniquest | Find where you belong</title>
      <Hero />
      <QuickAccess />
      <PopularDestinations />
      <HowItWorks />
      <StatsBand />
      <FeaturedUniversities />
      <PopularProgrammes />
      <AffordableDestinations />
      <FeaturedScholarships />
      <WhyUniquest />
      <Faq />
      <FinalCta />
    </>
  )
}
