'use client'

import { useState, useTransition } from 'react'
import {
  COMPENSATION_ASK_LABELS,
  PRODUCT_VALUE_TIER_LABELS,
  type CompensationAsk,
  type ProductValueTier,
} from '@/lib/deal-preferences'
import {
  Button,
  Field,
  FormSection,
  Notice,
  inputClass,
  textareaClass,
  type HeadingLevel,
} from '@/components/ui'
import { CheckIcon } from '@/components/icons'
import { splitList } from '@/lib/split-list'
import { submitInterview } from './actions'

const TIERS: ProductValueTier[] = ['low', 'mid', 'high']
const ASKS = Object.keys(COMPENSATION_ASK_LABELS) as CompensationAsk[]

const parseLines = splitList

export interface InterviewInitial {
  interests: string[]
  brands_used: string[]
  what_matters: string
  deal_preferences: Partial<Record<ProductValueTier, CompensationAsk>> & { notes?: string }
}

// Shared by onboarding (split across steps 3-4) and the Account page
// (single page). The save logic — submitInterview, which redirects to
// /brands — lives in exactly one place.
export function useInterviewForm(initial?: InterviewInitial) {
  const [interests, setInterests] = useState(initial?.interests.join('\n') ?? '')
  const [brandsUsed, setBrandsUsed] = useState(initial?.brands_used.join('\n') ?? '')
  const [whatMatters, setWhatMatters] = useState(initial?.what_matters ?? '')
  const [prefs, setPrefs] = useState<Record<ProductValueTier, CompensationAsk>>({
    low: initial?.deal_preferences.low ?? 'product_only',
    mid: initial?.deal_preferences.mid ?? 'product_plus_payment',
    high: initial?.deal_preferences.high ?? 'payment_required',
  })
  const [notes, setNotes] = useState(initial?.deal_preferences.notes ?? '')
  const [interestsError, setInterestsError] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const [pending, startTransition] = useTransition()

  function validateStep3(): boolean {
    if (parseLines(interests).length === 0) {
      setInterestsError('Share at least one genuine interest')
      return false
    }
    setInterestsError(null)
    return true
  }

  function submit() {
    setFormError(null)
    setSaved(false)
    startTransition(async () => {
      const result = await submitInterview({
        interests: parseLines(interests),
        brands_used: parseLines(brandsUsed),
        what_matters: whatMatters,
        deal_preferences: { ...prefs, notes: notes.trim() === '' ? undefined : notes },
      })
      if (result?.error) setFormError(result.error)
      else setSaved(true)
    })
  }

  return {
    interests,
    setInterests,
    brandsUsed,
    setBrandsUsed,
    whatMatters,
    setWhatMatters,
    prefs,
    setPrefs,
    notes,
    setNotes,
    interestsError,
    formError,
    saved,
    pending,
    validateStep3,
    submit,
  }
}

export type InterviewFormState = ReturnType<typeof useInterviewForm>

// Step 3 ("What you're into").
export function InterviewStep3Fields({ form }: { form: InterviewFormState }) {
  return (
    <div className="flex flex-col gap-6">
      <Field
        label="What are you genuinely into?"
        hint="One per line or separated by commas, whatever's easier."
        error={form.interestsError}
      >
        <textarea
          required
          rows={5}
          value={form.interests}
          onChange={(e) => form.setInterests(e.target.value)}
          placeholder={'sustainable outdoor gear\ntrail running\nbackpacking'}
          className={textareaClass}
        />
      </Field>

      <Field
        label="Brands or products you actually use and like"
        hint="Optional, but these make the strongest pitches."
      >
        <textarea
          rows={3}
          value={form.brandsUsed}
          onChange={(e) => form.setBrandsUsed(e.target.value)}
          placeholder="e.g. the bars you eat before meets"
          className={textareaClass}
        />
      </Field>
    </div>
  )
}

// Step 4 ("What a deal is worth to you"): two ruled sections and a note on
// how the answers are used.
export function InterviewStep4Fields({
  form,
  level = 2,
}: {
  form: InterviewFormState
  level?: HeadingLevel
}) {
  return (
    <div className="flex flex-col gap-10">
      <FormSection title="What you care about" level={level}>
        <Field label="What matters to you in a partnership?">
          <textarea
            rows={3}
            value={form.whatMatters}
            onChange={(e) => form.setWhatMatters(e.target.value)}
            placeholder="e.g. I'd rather work with small brands I believe in than chase the biggest check"
            className={textareaClass}
          />
        </Field>
      </FormSection>

      <FormSection title="What would make it worth it?" level={level} as="fieldset">
        <div className="flex flex-col gap-6">
          {TIERS.map((tier) => (
            <Field key={tier} label={PRODUCT_VALUE_TIER_LABELS[tier]}>
              <select
                value={form.prefs[tier]}
                onChange={(e) => form.setPrefs((p) => ({ ...p, [tier]: e.target.value as CompensationAsk }))}
                className={`${inputClass} cursor-pointer`}
              >
                {ASKS.map((ask) => (
                  <option key={ask} value={ask}>
                    {COMPENSATION_ASK_LABELS[ask]}
                  </option>
                ))}
              </select>
            </Field>
          ))}
          <Field label="Anything else about compensation? (optional)">
            <input
              value={form.notes}
              onChange={(e) => form.setNotes(e.target.value)}
              className={inputClass}
            />
          </Field>
        </div>
      </FormSection>

      <p className="border-t border-line-soft pt-4 text-[13px] leading-relaxed text-muted">
        <span className="font-semibold text-ink">How your answers are used:</span> they decide which brands
        the copilot researches for you, and it also uses them to learn how you talk, so the emails it drafts
        for you sound like you, not a template. Other people using Rookie Pitch never see them.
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

// Single-page edit mode used on the Account page.
export function InterviewForm({
  initial,
  submitLabel = 'Save and see brands',
}: {
  initial?: InterviewInitial
  submitLabel?: string
}) {
  const form = useInterviewForm(initial)

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!form.validateStep3()) return
    form.submit()
  }

  return (
    <form onSubmit={handleSubmit} className="flex max-w-[560px] flex-col gap-10">
      <FormSection title="What you're into" level={3}>
        <InterviewStep3Fields form={form} />
      </FormSection>
      <InterviewStep4Fields form={form} level={3} />

      {form.formError && <Notice tone="error">{form.formError}</Notice>}

      <div className="flex flex-wrap items-center gap-4">
        <Button type="submit" variant="outline" disabled={form.pending} className="max-sm:w-full">
          {form.pending ? 'Saving…' : submitLabel}
        </Button>
        <div aria-live="polite">{form.saved && <SavedLine />}</div>
      </div>
    </form>
  )
}
