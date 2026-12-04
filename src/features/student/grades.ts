import type { LanguageTest } from '@/types/catalog'
import type { AcademicRecord, GradingScale, QualificationLevel } from './types'

/** Qualifications, grading systems and test scales, shared by forms, matching and public pages. */

export const QUALIFICATIONS: Record<QualificationLevel, string> = {
  secondary: 'Secondary school / high school',
  diploma: 'Diploma or foundation',
  bachelor: 'Bachelor’s degree',
  master: 'Master’s degree',
  other: 'Other qualification',
}

interface ScaleInfo {
  label: string
  /** Numeric range, when the scale uses numbers. */
  range?: [min: number, max: number]
  hint: string
}

export const GRADING_SCALES: Record<GradingScale, ScaleInfo> = {
  gpa_4: { label: 'GPA out of 4.0', range: [0, 4], hint: 'For example 3.4' },
  gpa_5: { label: 'GPA or CGPA out of 5.0', range: [0, 5], hint: 'For example 4.2' },
  cgpa_10: { label: 'CGPA out of 10', range: [0, 10], hint: 'For example 8.1' },
  percentage: { label: 'Percentage', range: [0, 100], hint: 'For example 72' },
  uk_honours: { label: 'UK honours class', hint: 'For example Upper second (2:1)' },
  german: { label: 'German scale (1.0 is best)', range: [1, 5], hint: 'For example 1.7' },
  french_20: { label: 'French scale out of 20', range: [0, 20], hint: 'For example 14' },
  ib_45: { label: 'IB Diploma out of 45', range: [0, 45], hint: 'For example 36' },
  other: { label: 'Another system', hint: 'For example WAEC 6 credits, or A levels AAB' },
}

export const UK_CLASSES = {
  first: 'First class',
  upper_second: 'Upper second (2:1)',
  lower_second: 'Lower second (2:2)',
  third: 'Third class',
  pass: 'Pass',
} as const

export const TEST_RANGES: Record<LanguageTest, [min: number, max: number]> = {
  ielts: [0, 9],
  toefl_ibt: [0, 120],
  pte_academic: [10, 90],
  cambridge_c1_advanced: [142, 210],
  duolingo: [10, 160],
  other: [0, 1000],
}

/** Describe a grade with its scale. Grades are never shown without one. */
export function describeGrade(a: AcademicRecord): string | null {
  if (!a.gradingScale) return null
  const scale = GRADING_SCALES[a.gradingScale]
  if (a.gradingScale === 'uk_honours')
    return a.gradeText ? UK_CLASSES[a.gradeText as keyof typeof UK_CLASSES] : null
  if (a.gradingScale === 'other') return a.gradeText
  return a.gradeValue === null ? null : `${a.gradeValue} (${scale.label})`
}

export interface PublishedMinimum {
  scale: GradingScale | null
  minGrade: number | null
  minClass: string | null
}

/** A published minimum grade with its scale, or null when there is none. */
export function describeMinimum(r: PublishedMinimum) {
  if (!r.scale) return null
  if (r.scale === 'uk_honours')
    return r.minClass ? UK_CLASSES[r.minClass as keyof typeof UK_CLASSES] : null
  return r.minGrade === null ? null : `${r.minGrade} (${GRADING_SCALES[r.scale].label})`
}
