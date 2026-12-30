'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { NOT_SAVED, saveFailed } from '@/lib/action-errors'
import { createClient } from '@/lib/supabase/client'
import { onboardingSchema } from '@/lib/validators/onboarding'
import { getVisaGuidance } from '@/lib/visa-guidance'
import { parseFollowers } from '@/lib/followers'
import type { CitizenshipStatus, Profile } from '@/lib/supabase/types'
import { CheckIcon, InfoIcon } from './icons'
import { Button, Field, FieldError, FormSection, Notice, inputClass, type HeadingLevel } from './ui'

export const CITIZENSHIP_OPTIONS: { value: CitizenshipStatus; label: string }[] = [
  { value: 'us_citizen', label: 'US citizen' },
  { value: 'permanent_resident', label: 'US permanent resident (green card)' },
  { value: 'f1_visa', label: 'International student (F-1 visa)' },
  { value: 'other_visa', label: 'Other visa' },
  { value: 'prefer_not_to_say', label: 'Prefer not to say' },
]

export type ProfileFields = Pick<
  Profile,
  | 'full_name'
  | 'school'
  | 'sport'
  | 'division'
  | 'instagram_followers'
  | 'tiktok_followers'
  | 'other_followers'
  | 'citizenship_status'
>

const asText = (n: number | null | undefined) => (n === null || n === undefined ? '' : String(n))

type ProfileFieldErrors = Partial<{
  full_name: string
  playsForSchool: string
  school: string
  sport: string
  instagram: string
  tiktok: string
  other: string
  citizenship: string
}>

// Onboarding (step 1-2 of the wizard) and the Account page (single page,
// edit anytime) share this hook, so field rendering and save logic — the
// zod schema, the visa-guidance lookup, the onboarding_completed_at /
// visa_guidance_shown_at bookkeeping — live in exactly one place.
export function useProfileForm({
  userId,
  mode,
  initial,
}: {
  userId: string
  mode: 'onboarding' | 'edit'
  initial?: ProfileFields
}) {
  const router = useRouter()
  const [fullName, setFullName] = useState(initial?.full_name ?? '')
  const [citizenship, setCitizenship] = useState<CitizenshipStatus | ''>(initial?.citizenship_status ?? '')
  // Unanswered until onboarding is done; after that, no school means "no".
  const [playsForSchool, setPlaysForSchool] = useState<boolean | null>(
    initial?.school ? true : mode === 'edit' ? false : null,
  )
  const [school, setSchool] = useState(initial?.school ?? '')
  const [sport, setSport] = useState(initial?.sport ?? '')
  const [division, setDivision] = useState(initial?.division ?? '')
  const [instagram, setInstagram] = useState(asText(initial?.instagram_followers))
  const [tiktok, setTiktok] = useState(asText(initial?.tiktok_followers))
  const [other, setOther] = useState(asText(initial?.other_followers))
  const [fieldErrors, setFieldErrors] = useState<ProfileFieldErrors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)

  const guidance = citizenship ? getVisaGuidance(citizenship) : null

  function validateStep1(): boolean {
    const errors: ProfileFieldErrors = {}
    if (fullName.trim() === '') errors.full_name = 'Add your name'
    if (playsForSchool === null) errors.playsForSchool = 'Pick one to continue'
    if (playsForSchool && school.trim() === '') errors.school = 'Add your school'
    if (playsForSchool && sport.trim() === '') errors.sport = 'Add your sport'
    const ig = parseFollowers(instagram)
    if ('error' in ig) errors.instagram = ig.error
    const tk = parseFollowers(tiktok)
    if ('error' in tk) errors.tiktok = tk.error
    const ot = parseFollowers(other)
    if ('error' in ot) errors.other = ot.error
    // Clear only the fields this step owns; leave citizenship's error alone.
    setFieldErrors((e) => ({
      full_name: errors.full_name,
      playsForSchool: errors.playsForSchool,
      school: errors.school,
      sport: errors.sport,
      instagram: errors.instagram,
      tiktok: errors.tiktok,
      other: errors.other,
      citizenship: e.citizenship,
    }))
    return Object.keys(errors).length === 0
  }

  function validateStep2(): boolean {
    if (!citizenship) {
      setFieldErrors((e) => ({ ...e, citizenship: 'Pick one to continue' }))
      return false
    }
    setFieldErrors((e) => ({ ...e, citizenship: undefined }))
    return true
  }

  // Validates everything and saves. Used by onboarding step 2 (Continue)
  // and the Account page's single-page edit form (Save profile).
  async function save(): Promise<boolean> {
    setFormError(null)
    const ig = parseFollowers(instagram)
    const tk = parseFollowers(tiktok)
    const ot = parseFollowers(other)
    if ('error' in ig || 'error' in tk || 'error' in ot || !citizenship || playsForSchool === null) {
      // A step's Continue should have already caught this; re-validate to
      // be safe (e.g. the single-page Account form has no separate steps).
      validateStep1()
      validateStep2()
      return false
    }

    const parsed = onboardingSchema.safeParse({
      full_name: fullName,
      school: playsForSchool ? school : null,
      sport: sport.trim() === '' ? null : sport,
      division: playsForSchool && division.trim() !== '' ? division : null,
      instagram_followers: ig.value,
      tiktok_followers: tk.value,
      other_followers: ot.value,
      citizenship_status: citizenship,
    })
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? 'Please check the form')
      return false
    }

    setSaving(true)
    setSaved(false)
    const supabase = createClient()
    const now = new Date().toISOString()
    const { error: updateError } = await supabase
      .from('profiles')
      .update({
        ...parsed.data,
        // Records that an athlete who needs visa guidance was shown it; an
        // earlier record is kept if their status no longer needs it.
        ...(guidance ? { visa_guidance_shown_at: now } : {}),
        ...(mode === 'onboarding' ? { onboarding_completed_at: now } : {}),
      })
      .eq('id', userId)

    setSaving(false)
    if (updateError) {
      setFormError(saveFailed(updateError, 'saveProfile', NOT_SAVED))
      return false
    }
    setSaved(true)
    router.refresh()
    return true
  }

  return {
    fullName,
    setFullName,
    citizenship,
    setCitizenship,
    playsForSchool,
    setPlaysForSchool,
    school,
    setSchool,
    sport,
    setSport,
    division,
    setDivision,
    instagram,
    setInstagram,
    tiktok,
    setTiktok,
    other,
    setOther,
    fieldErrors,
    formError,
    saving,
    saved,
    guidance,
    validateStep1,
    validateStep2,
    save,
  }
}

export type ProfileFormState = ReturnType<typeof useProfileForm>

// Step 1 of onboarding ("About you"), also the first section of the Account
// page's profile form.
export function ProfileStep1Fields({ form }: { form: ProfileFormState }) {
  return (
    <div className="flex flex-col gap-6">
      <Field label="Full name" error={form.fieldErrors.full_name}>
        <input
          required
          autoComplete="name"
          value={form.fullName}
          onChange={(e) => form.setFullName(e.target.value)}
          className={inputClass}
        />
      </Field>

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-3 p-0 text-sm font-semibold text-ink">
          Do you play for a school team?{' '}
          <span className="block text-[13px] font-normal text-muted">
            School athletes have extra rules to follow, so we ask to show you the right ones.
          </span>
        </legend>
        <div className="flex gap-6">
          {[
            { label: 'Yes', value: true },
            { label: 'No', value: false },
          ].map((option) => (
            <label key={option.label} className="flex min-h-11 cursor-pointer items-center gap-2.5 text-base">
              <input
                type="radio"
                name="plays-for-school"
                checked={form.playsForSchool === option.value}
                onChange={() => form.setPlaysForSchool(option.value)}
                className="size-5 shrink-0 accent-accent"
              />
              {option.label}
            </label>
          ))}
        </div>
        {form.fieldErrors.playsForSchool && <FieldError>{form.fieldErrors.playsForSchool}</FieldError>}
      </fieldset>

      {form.playsForSchool && (
        <Field label="School" error={form.fieldErrors.school}>
          <input
            required
            value={form.school}
            onChange={(e) => form.setSchool(e.target.value)}
            className={inputClass}
          />
        </Field>
      )}

      {form.playsForSchool !== null && (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 sm:gap-4">
          <Field
            label={
              form.playsForSchool ? (
                'Sport'
              ) : (
                <>
                  Sport or activity <span className="font-normal text-muted">(optional)</span>
                </>
              )
            }
            error={form.fieldErrors.sport}
          >
            <input
              required={form.playsForSchool}
              value={form.sport}
              onChange={(e) => form.setSport(e.target.value)}
              className={inputClass}
            />
          </Field>
          {form.playsForSchool && (
            <Field
              label={
                <>
                  Division <span className="font-normal text-muted">(optional)</span>
                </>
              }
            >
              <input
                value={form.division}
                onChange={(e) => form.setDivision(e.target.value)}
                placeholder="e.g. D1"
                className={inputClass}
              />
            </Field>
          )}
        </div>
      )}

      <fieldset className="flex flex-col gap-3 border-t border-line-soft pt-5">
        <legend className="float-left mb-3 w-full p-0 text-sm font-semibold text-ink">
          Followers{' '}
          <span className="block text-[13px] font-normal text-muted sm:inline">
            Leave blank if none. Small counts are fine.
          </span>
        </legend>
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-3 sm:gap-4">
          <Field label="Instagram" error={form.fieldErrors.instagram}>
            <input
              inputMode="numeric"
              value={form.instagram}
              onChange={(e) => form.setInstagram(e.target.value)}
              placeholder="e.g. 450 or 1.2k"
              className={inputClass}
            />
          </Field>
          <Field label="TikTok" error={form.fieldErrors.tiktok}>
            <input
              inputMode="numeric"
              value={form.tiktok}
              onChange={(e) => form.setTiktok(e.target.value)}
              className={inputClass}
            />
          </Field>
          <Field label="Other" error={form.fieldErrors.other}>
            <input
              inputMode="numeric"
              value={form.other}
              onChange={(e) => form.setOther(e.target.value)}
              className={inputClass}
            />
          </Field>
        </div>
      </fieldset>
    </div>
  )
}

// The visa guidance as an editorial note: ink rule, serif headline, readable
// points, then the disclaimer set apart under a hairline. Always fully visible
// once a status is picked; never collapsed.
function VisaGuidanceNote({
  guidance,
  level,
}: {
  guidance: NonNullable<ProfileFormState['guidance']>
  level: HeadingLevel
}) {
  const Heading = `h${level}` as 'h2' | 'h3' | 'h4'
  return (
    <section className="flex flex-col gap-4 border-t border-ink pt-5">
      <p className="eyebrow">What this means for you</p>
      <Heading className="serif text-[26px] leading-tight text-pretty md:text-[30px]">
        {guidance.headline}
      </Heading>
      <ul className="flex flex-col gap-3 text-base leading-relaxed text-ink">
        {guidance.points.map((point) => (
          <li key={point} className="flex gap-3">
            <span aria-hidden="true" className="mt-[11px] h-px w-3 shrink-0 bg-ink" />
            <span>{point}</span>
          </li>
        ))}
      </ul>
      <p className="flex gap-2.5 border-t border-line-soft pt-4 text-sm leading-relaxed text-muted">
        <InfoIcon size={18} className="mt-0.5 shrink-0 text-wait" />
        <span>{guidance.disclaimer}</span>
      </p>
    </section>
  )
}

// Step 2 of onboarding ("Citizenship and visa"), also a section of the
// Account page's profile form. Asked early on purpose: visa status can make
// deal income a serious immigration problem, and people need to know before
// going further. Never skippable, never buried.
export function ProfileStep2Fields({ form, level = 2 }: { form: ProfileFormState; level?: HeadingLevel }) {
  return (
    <div className="flex flex-col gap-6">
      <fieldset>
        <legend className="sr-only">Citizenship / visa status</legend>
        <div className="border-t border-ink">
          {CITIZENSHIP_OPTIONS.map((option) => {
            const checked = form.citizenship === option.value
            return (
              <label
                key={option.value}
                className={`flex min-h-14 cursor-pointer items-center gap-3.5 border-b border-line-soft px-1 py-2 text-base has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-focus md:text-[15px] ${
                  checked
                    ? 'bg-accent-soft font-semibold text-ink'
                    : 'font-medium text-ink hover:bg-surface-2'
                }`}
              >
                <input
                  type="radio"
                  name="citizenship"
                  value={option.value}
                  checked={checked}
                  onChange={() => form.setCitizenship(option.value)}
                  className="size-5 shrink-0 accent-accent focus-visible:outline-none"
                />
                {option.label}
              </label>
            )
          })}
        </div>
      </fieldset>
      {form.fieldErrors.citizenship && <FieldError>{form.fieldErrors.citizenship}</FieldError>}

      <div aria-live="polite">
        {form.guidance && <VisaGuidanceNote guidance={form.guidance} level={level} />}
      </div>

      <p className="text-[13px] leading-relaxed text-muted">
        Anonymous brand-response outcomes (whether a brand replied or a deal happened, never your messages or
        who you are) help improve matching for other people.
      </p>
    </div>
  )
}

function SavedLine() {
  return (
    <p className="flex items-center gap-1.5 text-[13px] font-medium text-agreed">
      <CheckIcon size={16} className="shrink-0" />
      Saved
    </p>
  )
}

// Single-page edit mode used on the Account page: both steps' fields in one
// form, one submit, with their own save logic reused unchanged from the hook.
export function ProfileForm({
  userId,
  mode,
  initial,
}: {
  userId: string
  mode: 'onboarding' | 'edit'
  initial?: ProfileFields
}) {
  const form = useProfileForm({ userId, mode, initial })

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const step1Ok = form.validateStep1()
    const step2Ok = form.validateStep2()
    if (!step1Ok || !step2Ok) return
    await form.save()
  }

  return (
    <form onSubmit={handleSubmit} className="flex max-w-[560px] flex-col gap-10">
      <FormSection title="About you" level={3}>
        <ProfileStep1Fields form={form} />
      </FormSection>
      <FormSection title="Citizenship and visa" level={3}>
        <ProfileStep2Fields form={form} level={4} />
      </FormSection>

      {form.formError && <Notice tone="error">{form.formError}</Notice>}

      <div className="flex flex-wrap items-center gap-4">
        <Button type="submit" variant="outline" disabled={form.saving} className="max-sm:w-full">
          {form.saving ? 'Saving…' : 'Save profile'}
        </Button>
        <div aria-live="polite">{form.saved && <SavedLine />}</div>
      </div>
    </form>
  )
}
