import { STUDENT_CATEGORY_LABEL } from '@/constants/catalog'
import type { ApplicationSchedule } from '@/services/workspace'
import type { ProgrammeDetail, StudentCategory } from '@/types/catalog'
import { formatDate } from '@/utils/format'
import { describeStart, isoDay, startYear } from './labels'

/** From the intakes on record to the schedule of an application. */

export type Intake = ProgrammeDetail['intakes'][number]

export const fromIntake = (i: Intake): Omit<ApplicationSchedule, 'remindDays'> => ({
  intakeId: i.id,
  month: i.intakeMonth,
  year: startYear(i.intakeMonth, i.academicYear, i.applicationDeadline),
  deadline: i.applicationDeadline,
})

/** The first intake that is still open and meant for this student, if there is one. */
export function suggestSchedule(
  intakes: readonly Intake[],
  category: StudentCategory,
): ApplicationSchedule {
  const today = isoDay()
  const mine = intakes
    .filter((i) => !i.appliesTo || i.appliesTo === category)
    .filter((i) => !i.applicationDeadline || i.applicationDeadline >= today)
    .sort((a, b) =>
      (a.applicationDeadline ?? '9999').localeCompare(b.applicationDeadline ?? '9999'),
    )[0]
  return {
    ...(mine ? fromIntake(mine) : { intakeId: null, month: null, year: null, deadline: null }),
    remindDays: null,
  }
}

export const intakeLabel = (i: Intake) =>
  [
    describeStart({
      month: i.intakeMonth,
      year: startYear(i.intakeMonth, i.academicYear, i.applicationDeadline),
    }),
    i.applicationDeadline
      ? `apply by ${formatDate(i.applicationDeadline)}`
      : 'no deadline on record',
    i.appliesTo && `${STUDENT_CATEGORY_LABEL[i.appliesTo]} students`,
  ]
    .filter(Boolean)
    .join(', ')
