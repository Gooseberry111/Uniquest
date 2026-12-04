import {
  BILLING_PERIOD_LABEL,
  FUNDING_TYPES,
  INSTITUTION_TYPES,
  LANGUAGE_TEST_LABEL,
  MONTHS,
  PROVIDER_TYPES,
  STUDENT_CATEGORY_LABEL,
  STUDY_MODE_LABEL,
  TEACHING_LANGUAGES,
} from '@/constants/catalog'
import {
  describeMinimum,
  GRADING_SCALES,
  QUALIFICATIONS,
  TEST_RANGES,
  UK_CLASSES,
} from '@/features/student/grades'
import type { GradingScale, QualificationLevel } from '@/features/student/types'
import type { LanguageTest } from '@/types/catalog'
import { formatMoney } from '@/utils/format'
import type { EntityConfig, EntityKey, FieldDef, SelectOption } from './types'

const toOptions = (labels: Record<string, string>): SelectOption[] =>
  Object.entries(labels).map(([value, label]) => ({ value, label }))

const ACADEMIC_YEAR = {
  pattern: /^\d{4}\/\d{2}$/,
  patternMessage: 'Use the format 2026/27',
  placeholder: '2026/27',
}

const SOURCE: FieldDef = {
  name: 'source_id',
  label: 'Official source',
  type: 'source',
  hint: 'The official page these details come from. Required before a reviewer can verify the record.',
  wide: true,
}

const studentCategories = toOptions(STUDENT_CATEGORY_LABEL)
const monthOptions = MONTHS.map((m, i) => ({ value: String(i + 1), label: m }))

/** The database enforces the same rules; these messages say what to fix. */
function validateEntryRequirement(v: Record<string, unknown>): Record<string, string> {
  const scale = v.grade_scale as GradingScale | null
  const grade = v.min_grade as number | null
  if (!scale)
    return {
      ...(grade !== null && { grade_scale: 'Choose the system this minimum is in' }),
      ...(v.min_class !== null && { grade_scale: 'Choose UK honours class' }),
    }
  if (scale === 'uk_honours')
    return {
      ...(v.min_class === null && { min_class: 'Choose the minimum class' }),
      ...(grade !== null && { min_grade: 'Leave this empty for UK honours' }),
    }
  const [min, max] = GRADING_SCALES[scale].range!
  return {
    ...((grade === null || grade < min || grade > max) && {
      min_grade: `Enter a number between ${min} and ${max}`,
    }),
    ...(v.min_class !== null && { min_class: 'Only for UK honours' }),
  }
}

function validateLanguageRequirement(v: Record<string, unknown>): Record<string, string> {
  const [min, max] = TEST_RANGES[v.test as LanguageTest] ?? [0, 1000]
  const bad = (n: unknown) => typeof n === 'number' && (n < min || n > max)
  return {
    ...(bad(v.min_overall) && { min_overall: `Between ${min} and ${max}` }),
    ...(bad(v.min_component) && { min_component: `Between ${min} and ${max}` }),
  }
}

export const ENTITIES: Record<EntityKey, EntityConfig> = {
  universities: {
    key: 'universities',
    singular: 'university',
    plural: 'universities',
    labelField: 'name',
    sections: [
      {
        title: 'Identity',
        fields: [
          {
            name: 'name',
            label: 'Official name',
            type: 'text',
            required: true,
            maxLength: 200,
            wide: true,
          },
          {
            name: 'short_name',
            label: 'Short name',
            type: 'text',
            maxLength: 40,
            placeholder: 'e.g. TUM',
          },
          { name: 'slug', label: 'URL slug', type: 'slug', from: 'name', required: true },
          {
            name: 'institution_type',
            label: 'Institution type',
            type: 'select',
            required: true,
            options: INSTITUTION_TYPES.map((t) => ({ value: t.value, label: t.label })),
          },
          { name: 'founded_year', label: 'Founded', type: 'integer', min: 800, max: 2100 },
        ],
      },
      {
        title: 'Location and links',
        fields: [
          {
            name: 'country_id',
            label: 'Country',
            type: 'relation',
            source: 'countries',
            required: true,
          },
          {
            name: 'city_id',
            label: 'City',
            type: 'relation',
            source: 'cities',
            dependsOn: 'country_id',
          },
          { name: 'website_url', label: 'Official website', type: 'url', wide: true },
          { name: 'logo_url', label: 'Logo image URL', type: 'url' },
          { name: 'cover_image_url', label: 'Cover image URL', type: 'url' },
        ],
      },
      {
        title: 'Profile',
        fields: [
          {
            name: 'description',
            label: 'Description',
            type: 'textarea',
            maxLength: 4000,
            wide: true,
            rows: 5,
          },
          {
            name: 'campus_info',
            label: 'Campus information',
            type: 'textarea',
            maxLength: 3000,
            wide: true,
          },
          {
            name: 'accepts_international',
            label: 'Accepts international students',
            type: 'tristate',
          },
          {
            name: 'international_info',
            label: 'International students',
            type: 'textarea',
            maxLength: 3000,
            wide: true,
          },
          {
            name: 'student_services',
            label: 'Student services',
            type: 'textarea',
            maxLength: 3000,
            wide: true,
          },
          { name: 'is_featured', label: 'Feature on the homepage', type: 'boolean' },
        ],
      },
      { title: 'Source', fields: [SOURCE] },
    ],
    children: [
      {
        table: 'campuses',
        foreignKey: 'university_id',
        title: 'Campuses',
        orderBy: 'name',
        fields: [
          {
            name: 'name',
            label: 'Campus name',
            type: 'text',
            required: true,
            maxLength: 160,
            wide: true,
          },
          { name: 'address', label: 'Address', type: 'text', maxLength: 300, wide: true },
          { name: 'is_main', label: 'Main campus', type: 'boolean' },
        ],
        summary: (r) => ({
          title: String(r.name),
          detail: [r.is_main ? 'Main campus' : null, r.address].filter(Boolean).join(' · '),
        }),
      },
      {
        table: 'faculties',
        foreignKey: 'university_id',
        title: 'Faculties and schools',
        orderBy: 'name',
        fields: [
          { name: 'name', label: 'Name', type: 'text', required: true, maxLength: 200, wide: true },
          { name: 'website_url', label: 'Website', type: 'url', wide: true },
        ],
        summary: (r) => ({
          title: String(r.name),
          detail: r.website_url ? String(r.website_url) : undefined,
        }),
      },
    ],
  },

  programmes: {
    key: 'programmes',
    singular: 'programme',
    plural: 'programmes',
    labelField: 'title',
    sections: [
      {
        title: 'Programme',
        fields: [
          {
            name: 'title',
            label: 'Programme title',
            type: 'text',
            required: true,
            maxLength: 200,
            wide: true,
          },
          { name: 'slug', label: 'URL slug', type: 'slug', from: 'title', required: true },
          {
            name: 'award_title',
            label: 'Award',
            type: 'text',
            maxLength: 120,
            placeholder: 'e.g. Master of Science (MSc)',
          },
          {
            name: 'university_id',
            label: 'University',
            type: 'relation',
            source: 'universities',
            required: true,
            wide: true,
          },
          {
            name: 'degree_level_id',
            label: 'Degree level',
            type: 'relation',
            source: 'degree_levels',
            required: true,
          },
          {
            name: 'subject_category_id',
            label: 'Subject area',
            type: 'relation',
            source: 'subjects',
          },
        ],
      },
      {
        title: 'Structure',
        fields: [
          {
            name: 'duration_months',
            label: 'Duration (months)',
            type: 'integer',
            min: 1,
            max: 120,
          },
          { name: 'ects_credits', label: 'ECTS credits', type: 'integer', min: 1, max: 600 },
          {
            name: 'study_mode',
            label: 'Study mode',
            type: 'select',
            required: true,
            options: toOptions(STUDY_MODE_LABEL),
          },
          {
            name: 'teaching_languages',
            label: 'Languages of instruction',
            type: 'tags',
            suggestions: TEACHING_LANGUAGES,
            wide: true,
          },
          {
            name: 'description',
            label: 'Description',
            type: 'textarea',
            maxLength: 4000,
            wide: true,
            rows: 5,
          },
        ],
      },
      {
        title: 'Links',
        fields: [
          { name: 'official_url', label: 'Official programme page', type: 'url', wide: true },
          { name: 'application_url', label: 'Official application page', type: 'url', wide: true },
          { name: 'is_featured', label: 'Feature on the homepage', type: 'boolean' },
        ],
      },
      { title: 'Source', fields: [SOURCE] },
    ],
    children: [
      {
        table: 'tuition_fees',
        foreignKey: 'programme_id',
        title: 'Tuition fees',
        description:
          'Enter fees exactly as published, per student category, in their original currency.',
        orderBy: 'academic_year',
        fields: [
          {
            name: 'student_category',
            label: 'Student category',
            type: 'select',
            required: true,
            options: studentCategories,
          },
          {
            name: 'amount',
            label: 'Amount',
            type: 'number',
            required: true,
            min: 0,
            step: 0.01,
            hint: 'Enter 0 if there is no tuition fee',
          },
          {
            name: 'currency_code',
            label: 'Currency',
            type: 'relation',
            source: 'currencies',
            required: true,
          },
          {
            name: 'billing_period',
            label: 'Billed',
            type: 'select',
            required: true,
            options: toOptions(BILLING_PERIOD_LABEL),
          },
          {
            name: 'academic_year',
            label: 'Academic year',
            type: 'text',
            required: true,
            ...ACADEMIC_YEAR,
          },
          { name: 'notes', label: 'Notes', type: 'text', maxLength: 300, wide: true },
        ],
        summary: (r) => ({
          title: `${STUDENT_CATEGORY_LABEL[r.student_category as keyof typeof STUDENT_CATEGORY_LABEL]} · ${r.academic_year}`,
          detail: `${formatMoney(Number(r.amount), String(r.currency_code))} ${BILLING_PERIOD_LABEL[r.billing_period as keyof typeof BILLING_PERIOD_LABEL]}`,
        }),
      },
      {
        table: 'programme_intakes',
        foreignKey: 'programme_id',
        title: 'Intakes and deadlines',
        orderBy: 'academic_year',
        fields: [
          {
            name: 'intake_month',
            label: 'Intake month',
            type: 'select',
            required: true,
            options: monthOptions,
          },
          {
            name: 'academic_year',
            label: 'Academic year',
            type: 'text',
            required: true,
            ...ACADEMIC_YEAR,
          },
          { name: 'applications_open', label: 'Applications open', type: 'date' },
          { name: 'application_deadline', label: 'Application deadline', type: 'date' },
          {
            name: 'applies_to',
            label: 'Applies to',
            type: 'select',
            options: studentCategories,
            placeholder: 'All applicants',
          },
          { name: 'notes', label: 'Notes', type: 'text', maxLength: 300, wide: true },
        ],
        summary: (r) => ({
          title: `${MONTHS[Number(r.intake_month) - 1]} intake · ${r.academic_year}`,
          detail: r.application_deadline
            ? `Deadline ${r.application_deadline}`
            : 'No deadline recorded',
        }),
      },
      {
        table: 'admission_requirements',
        foreignKey: 'programme_id',
        title: 'Academic entry requirements',
        description:
          'Matching checks students against the level and minimum grade. If the university publishes its minimum in several grading systems, add one entry per system. Never convert a grade yourself.',
        orderBy: 'sort_order',
        validate: validateEntryRequirement,
        fields: [
          {
            name: 'description',
            label: 'Requirement',
            type: 'textarea',
            required: true,
            maxLength: 1000,
            wide: true,
          },
          {
            name: 'required_qualification',
            label: 'Qualification',
            type: 'text',
            maxLength: 200,
            placeholder: 'e.g. Bachelor’s in Computer Science',
          },
          {
            name: 'required_level',
            label: 'Level needed',
            type: 'select',
            placeholder: 'Not specified',
            options: toOptions(QUALIFICATIONS).filter((o) => o.value !== 'other'),
            hint: 'The qualification applicants must have completed.',
          },
          {
            name: 'grade_scale',
            label: 'Grading system',
            type: 'select',
            placeholder: 'No minimum grade',
            options: Object.entries(GRADING_SCALES)
              .filter(([value]) => value !== 'other')
              .map(([value, s]) => ({ value, label: s.label })),
          },
          {
            name: 'min_grade',
            label: 'Minimum grade',
            type: 'number',
            min: 0,
            step: 0.01,
            hint: 'As published, in the system you chose.',
          },
          {
            name: 'min_class',
            label: 'Minimum UK class',
            type: 'select',
            placeholder: 'Only for UK honours',
            options: toOptions(UK_CLASSES),
          },
          { name: 'sort_order', label: 'Order', type: 'integer', min: 0, max: 100 },
        ],
        summary: (r) => ({
          title: String(r.description).slice(0, 120),
          detail:
            [
              r.required_qualification,
              r.required_level && QUALIFICATIONS[r.required_level as QualificationLevel],
              describeMinimum({
                scale: (r.grade_scale as GradingScale | null) ?? null,
                minGrade: r.min_grade == null ? null : Number(r.min_grade),
                minClass: (r.min_class as string | null) ?? null,
              }),
            ]
              .filter(Boolean)
              .join(', ') || undefined,
        }),
      },
      {
        table: 'language_requirements',
        foreignKey: 'programme_id',
        title: 'English language requirements',
        description: 'One entry per accepted test. Meeting any one of them is enough.',
        validate: validateLanguageRequirement,
        fields: [
          {
            name: 'test',
            label: 'Test',
            type: 'select',
            required: true,
            options: toOptions(LANGUAGE_TEST_LABEL),
          },
          { name: 'min_overall', label: 'Minimum overall', type: 'number', min: 0, step: 0.5 },
          {
            name: 'min_component',
            label: 'Minimum per component',
            type: 'number',
            min: 0,
            step: 0.5,
          },
          { name: 'notes', label: 'Notes', type: 'text', maxLength: 300, wide: true },
        ],
        summary: (r) => ({
          title: LANGUAGE_TEST_LABEL[r.test as keyof typeof LANGUAGE_TEST_LABEL],
          detail: [
            r.min_overall != null && `Overall ${r.min_overall}`,
            r.min_component != null && `each ${r.min_component}`,
          ]
            .filter(Boolean)
            .join(', '),
        }),
      },
      {
        table: 'required_documents',
        foreignKey: 'programme_id',
        title: 'Required documents',
        orderBy: 'sort_order',
        fields: [
          {
            name: 'name',
            label: 'Document',
            type: 'text',
            required: true,
            maxLength: 200,
            wide: true,
          },
          { name: 'notes', label: 'Notes', type: 'text', maxLength: 300, wide: true },
          { name: 'sort_order', label: 'Order', type: 'integer', min: 0, max: 100 },
        ],
        summary: (r) => ({ title: String(r.name), detail: r.notes ? String(r.notes) : undefined }),
      },
      {
        table: 'application_fees',
        foreignKey: 'programme_id',
        title: 'Application fees',
        fields: [
          { name: 'amount', label: 'Amount', type: 'number', required: true, min: 0, step: 0.01 },
          {
            name: 'currency_code',
            label: 'Currency',
            type: 'relation',
            source: 'currencies',
            required: true,
          },
          {
            name: 'applies_to',
            label: 'Applies to',
            type: 'select',
            options: studentCategories,
            placeholder: 'All applicants',
          },
          { name: 'notes', label: 'Notes', type: 'text', maxLength: 300, wide: true },
        ],
        summary: (r) => ({
          title: formatMoney(Number(r.amount), String(r.currency_code)),
          detail: r.notes ? String(r.notes) : undefined,
        }),
      },
    ],
  },

  scholarships: {
    key: 'scholarships',
    singular: 'scholarship',
    plural: 'scholarships',
    labelField: 'name',
    sections: [
      {
        title: 'Scholarship',
        fields: [
          {
            name: 'name',
            label: 'Scholarship name',
            type: 'text',
            required: true,
            maxLength: 200,
            wide: true,
          },
          { name: 'slug', label: 'URL slug', type: 'slug', from: 'name', required: true },
          {
            name: 'provider_name',
            label: 'Provider',
            type: 'text',
            required: true,
            maxLength: 200,
          },
          {
            name: 'provider_type',
            label: 'Provider type',
            type: 'select',
            required: true,
            options: PROVIDER_TYPES.map((p) => ({ value: p.value, label: p.label })),
          },
          {
            name: 'university_id',
            label: 'University (if university-specific)',
            type: 'relation',
            source: 'universities',
            wide: true,
          },
          { name: 'country_id', label: 'Study country', type: 'relation', source: 'countries' },
          {
            name: 'description',
            label: 'Description',
            type: 'textarea',
            maxLength: 4000,
            wide: true,
            rows: 5,
          },
        ],
      },
      {
        title: 'Funding',
        fields: [
          {
            name: 'funding_type',
            label: 'Funding type',
            type: 'select',
            required: true,
            options: FUNDING_TYPES.map((f) => ({ value: f.value, label: f.label })),
          },
          {
            name: 'amount',
            label: 'Amount',
            type: 'number',
            min: 0,
            step: 0.01,
            hint: 'Leave empty if the provider does not publish an amount',
          },
          { name: 'currency_code', label: 'Currency', type: 'relation', source: 'currencies' },
          {
            name: 'amount_period',
            label: 'Amount period',
            type: 'text',
            maxLength: 60,
            placeholder: 'e.g. per year',
          },
          { name: 'covers_tuition', label: 'Covers tuition', type: 'tristate' },
          {
            name: 'living_allowance',
            label: 'Living allowance',
            type: 'text',
            maxLength: 300,
            wide: true,
          },
          {
            name: 'other_benefits',
            label: 'Other benefits',
            type: 'textarea',
            maxLength: 2000,
            wide: true,
          },
        ],
      },
      {
        title: 'Eligibility and application',
        fields: [
          {
            name: 'open_to_all_nationalities',
            label: 'Open to all nationalities',
            type: 'boolean',
            description: 'Untick to choose eligible nationalities below.',
          },
          {
            name: 'academic_requirements',
            label: 'Academic requirements',
            type: 'textarea',
            maxLength: 2000,
            wide: true,
          },
          {
            name: 'required_documents',
            label: 'Required documents',
            type: 'textarea',
            maxLength: 2000,
            wide: true,
          },
          { name: 'application_deadline', label: 'Application deadline', type: 'date' },
          { name: 'deadline_notes', label: 'Deadline notes', type: 'text', maxLength: 300 },
          {
            name: 'official_url',
            label: 'Official application page',
            type: 'url',
            required: true,
            wide: true,
          },
          { name: 'is_featured', label: 'Feature on the homepage', type: 'boolean' },
        ],
      },
      { title: 'Source', fields: [SOURCE] },
    ],
    junctions: [
      {
        table: 'scholarship_degree_levels',
        foreignKey: 'scholarship_id',
        valueKey: 'degree_level_id',
        title: 'Degree levels',
        description: 'Leave empty if not restricted.',
        options: 'degree_levels',
      },
      {
        table: 'scholarship_subjects',
        foreignKey: 'scholarship_id',
        valueKey: 'subject_category_id',
        title: 'Subjects',
        description: 'Leave empty if not restricted.',
        options: 'subjects',
      },
      {
        table: 'scholarship_eligibility',
        foreignKey: 'scholarship_id',
        valueKey: 'nationality_iso2',
        title: 'Eligible nationalities',
        options: 'nationalities',
        hiddenWhen: 'open_to_all_nationalities',
      },
      {
        table: 'scholarship_programmes',
        foreignKey: 'scholarship_id',
        valueKey: 'programme_id',
        title: 'Eligible programmes',
        description: 'Only if the scholarship is limited to specific programmes.',
        options: 'programmes',
      },
    ],
    validate: (v): Record<string, string> => {
      const hasAmount = v.amount !== null && v.amount !== undefined && v.amount !== ''
      const hasCurrency = Boolean(v.currency_code)
      if (hasAmount && !hasCurrency) return { currency_code: 'Choose the currency of the amount' }
      if (!hasAmount && hasCurrency) return { amount: 'Enter the amount, or clear the currency' }
      return {}
    },
  },
}

/** Every field of an entity, flattened from its sections. */
export function entityFields(config: EntityConfig): FieldDef[] {
  return config.sections.flatMap((s) => s.fields)
}
