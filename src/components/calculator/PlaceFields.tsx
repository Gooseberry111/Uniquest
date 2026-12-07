import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import { COUNTRIES_BY_REGION, DEGREE_LEVELS, STUDENT_CATEGORY_LABEL } from '@/constants/catalog'
import { parseProgrammeFilters, parseUniversityFilters } from '@/features/discovery/filters'
import { useProgrammeSearch, useUniversitySearch } from '@/features/discovery/queries'
import { isMonths } from '@/features/finances/draft'
import type { DegreeLevelCode, StudentCategory } from '@/types/catalog'
import { formatDuration } from '@/utils/format'
import type { Calculator } from './use-calculator'

const CATEGORIES = Object.keys(STUDENT_CATEGORY_LABEL) as StudentCategory[]

/** Where, which programme and for how long. Everything here is optional. */
export function PlaceFields({ calc }: { calc: Calculator }) {
  const { draft, update, setPlace, programme, countrySlug, universitySlug } = calc
  const universities = useUniversitySearch(
    {
      ...parseUniversityFilters(new URLSearchParams()),
      countries: countrySlug ? [countrySlug] : ['no-country-chosen'],
      sort: 'name',
    },
    50,
  )
  const programmes = useProgrammeSearch(
    {
      ...parseProgrammeFilters(new URLSearchParams()),
      levels: draft.level ? [draft.level] : [],
      sort: 'name',
    },
    { universities: [universitySlug || 'no-university-chosen'], pageSize: 50 },
  )

  // The chosen one stays in its list, whatever the list was narrowed to.
  const withChosen = (items: { slug: string; name: string }[], slug: string, name?: string) =>
    !slug || items.some((i) => i.slug === slug)
      ? items
      : [{ slug, name: name ?? 'Your choice' }, ...items]
  const universityOptions = withChosen(
    (countrySlug && universities.data?.items) || [],
    universitySlug,
    calc.universityName,
  )
  const programmeOptions = withChosen(
    ((universitySlug && programmes.data?.items) || []).map((p) => ({
      slug: p.slug,
      name: p.title,
    })),
    draft.programme,
    programme?.title,
  )
  const feeCategories = CATEGORIES.filter((c) => programme?.tuition.some((t) => t.category === c))
  const length = formatDuration(programme?.durationMonths)

  return (
    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
      <Field label="Country">
        <NativeSelect
          value={countrySlug}
          onChange={(e) => setPlace({ country: e.target.value, university: '', programme: '' })}
        >
          <option value="">Choose a country</option>
          {COUNTRIES_BY_REGION.map(({ region, countries }) => (
            <optgroup key={region} label={region}>
              {countries.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.name}
                </option>
              ))}
            </optgroup>
          ))}
        </NativeSelect>
      </Field>
      <Field
        label="University"
        hint={
          countrySlug && universities.isSuccess && !universityOptions.length
            ? 'None published in this country yet. You can enter the costs yourself.'
            : undefined
        }
      >
        <NativeSelect
          value={universitySlug}
          disabled={!universityOptions.length}
          onChange={(e) => setPlace({ university: e.target.value, programme: '' })}
        >
          <option value="">{countrySlug ? 'Any university' : 'Choose a country first'}</option>
          {universityOptions.map((u) => (
            <option key={u.slug} value={u.slug}>
              {u.name}
            </option>
          ))}
        </NativeSelect>
      </Field>
      <Field label="Degree level">
        <NativeSelect
          value={programme?.degreeLevel.code ?? draft.level}
          onChange={(e) => {
            const level = e.target.value as DegreeLevelCode | ''
            // A programme of another level no longer fits.
            if (programme && level && level !== programme.degreeLevel.code)
              setPlace({ programme: '' })
            update({ level })
          }}
        >
          <option value="">Any level</option>
          {DEGREE_LEVELS.map((l) => (
            <option key={l.code} value={l.code}>
              {l.name}
            </option>
          ))}
        </NativeSelect>
      </Field>
      <Field
        label="Programme"
        hint={
          universitySlug && programmes.isSuccess && !programmeOptions.length
            ? 'None published for this choice yet. You can enter the tuition yourself.'
            : undefined
        }
      >
        <NativeSelect
          value={draft.programme}
          disabled={!programmeOptions.length}
          onChange={(e) => setPlace({ programme: e.target.value })}
        >
          <option value="">
            {universitySlug ? 'No specific programme' : 'Choose a university first'}
          </option>
          {programmeOptions.map((p) => (
            <option key={p.slug} value={p.slug}>
              {p.name}
            </option>
          ))}
        </NativeSelect>
      </Field>
      <Field
        label="Length in months"
        hint={length ? `This programme takes ${length}.` : 'A two-year programme is 24 months.'}
        error={
          draft.months && !isMonths(draft.months) ? 'Enter a number between 1 and 120' : undefined
        }
      >
        <Input
          inputMode="numeric"
          maxLength={3}
          placeholder={String(programme?.durationMonths ?? 12)}
          value={draft.months}
          onChange={(e) => update({ months: e.target.value.trim() })}
        />
      </Field>
      {feeCategories.length > 1 && (
        <Field
          label="Which fee applies to you?"
          hint="It depends on your nationality and residence."
        >
          <NativeSelect
            value={calc.category}
            onChange={(e) => update({ feeCategory: e.target.value as StudentCategory })}
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c} disabled={!feeCategories.includes(c)}>
                {STUDENT_CATEGORY_LABEL[c]}
              </option>
            ))}
          </NativeSelect>
        </Field>
      )}
    </div>
  )
}
