import { z } from '@/lib/zod'

/** Same rules as supabase/config.toml: at least 8 characters, mixed case and a digit. */
export const PASSWORD_RULES = [
  { label: 'At least 8 characters', test: (v: string) => v.length >= 8 },
  {
    label: 'Upper and lower case letters',
    test: (v: string) => /[a-z]/.test(v) && /[A-Z]/.test(v),
  },
  { label: 'A number', test: (v: string) => /\d/.test(v) },
] as const

export const newPasswordSchema = z
  .string()
  .max(72, 'Keep this under 72 characters')
  .refine((v) => PASSWORD_RULES.every((r) => r.test(v)), 'Your password doesn’t meet the rules yet')

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email('Enter a valid email address'))

export const fullNameSchema = z
  .string()
  .trim()
  .min(1, 'Enter your name')
  .max(120, 'Keep this under 120 characters')
