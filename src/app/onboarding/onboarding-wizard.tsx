'use client'

import { useState } from 'react'
import {
  ProfileStep1Fields,
  ProfileStep2Fields,
  useProfileForm,
  type ProfileFields,
} from '@/components/profile-form'
import {
  InterviewStep3Fields,
  InterviewStep4Fields,
  useInterviewForm,
  type InterviewInitial,
} from '@/app/(app)/interview/interview-form'
import { Button, Logo, Notice } from '@/components/ui'

type Step = 1 | 2 | 3 | 4

const STEP_NAMES: Record<Step, string> = {
  1: 'About you',
  2: 'Citizenship and visa',
  3: "What you're into",
  4: 'What a deal is worth to you',
}

const STEP_SUBTITLES: Record<Step, string> = {
  1: 'The basics brands will ask about. Keep it quick.',
  2: 'We ask this early on purpose. On some visas, income from brand deals can affect your status, and you should know that before you pitch anyone.',
  3: 'Be specific. "Trail running" finds better brands than "sports."',
  4: 'This drives what your copilot asks for in every draft.',
}

export function OnboardingWizard({
  userId,
  initialStep,
  profileInitial,
  interviewInitial,
}: {
  userId: string
  initialStep: 1 | 3
  profileInitial?: ProfileFields
  interviewInitial?: InterviewInitial
}) {
  const [step, setStep] = useState<Step>(initialStep)
  const profile = useProfileForm({ userId, mode: 'onboarding', initial: profileInitial })
  const interview = useInterviewForm(interviewInitial)

  async function handleContinue() {
    if (step === 1) {
      if (profile.validateStep1()) setStep(2)
      return
    }
    if (step === 2) {
      if (!profile.validateStep2()) return
      const ok = await profile.save()
      if (ok) setStep(3)
      return
    }
    if (step === 3) {
      if (interview.validateStep3()) setStep(4)
    }
  }

  function handleBack() {
    if (step === 2) setStep(1)
    if (step === 4) setStep(3)
  }

  const canBack = step === 2 || step === 4
  const nextLabel = step === 4 ? 'Finish and find brands' : 'Continue'
  const blocked = step === 2 && !profile.citizenship
  const minutesLeft = Math.max(1, 5 - step)

  return (
    <div className="flex min-h-screen flex-col">
      <header className="flex items-center justify-between gap-4 border-b border-line-soft px-5 py-3 sm:px-8">
        <Logo />
        <span className="text-sm text-muted">Takes a few minutes</span>
      </header>

      <main id="main" className="flex flex-1 justify-center px-5 sm:px-8">
        <div className="flex w-full max-w-[560px] flex-1 flex-col pt-8 sm:pt-12">
          <div className="flex flex-col gap-3">
            <div
              role="progressbar"
              aria-valuemin={1}
              aria-valuemax={4}
              aria-valuenow={step}
              aria-valuetext={`Step ${step} of 4, ${STEP_NAMES[step]}, about ${minutesLeft} min left`}
              aria-label="Onboarding progress"
              className="grid grid-cols-4 gap-1 md:gap-1.5"
            >
              {([1, 2, 3, 4] as const).map((n) => (
                <span
                  key={n}
                  className={`h-[3px] ${n < step ? 'bg-ink' : n === step ? 'bg-accent' : 'bg-subtle/40'}`}
                />
              ))}
            </div>
            <p className="flex justify-between text-[13px]" aria-hidden="true">
              <span className="font-semibold text-accent-text">Step {step} of 4</span>
              <span className="text-subtle">About {minutesLeft} min left</span>
            </p>
          </div>

          <div className="mt-8 flex flex-col gap-3">
            <h1 className="display text-[44px] sm:text-[52px]">{STEP_NAMES[step]}</h1>
            <p className="body-serif text-[20px] leading-snug text-muted text-pretty md:text-[23px]">
              {STEP_SUBTITLES[step]}
            </p>
          </div>

          <div className="mt-9 flex flex-col gap-6">
            {step === 1 && <ProfileStep1Fields form={profile} />}
            {step === 2 && (
              <>
                <ProfileStep2Fields form={profile} />
                {profile.formError && <Notice tone="error">{profile.formError}</Notice>}
              </>
            )}
            {step === 3 && <InterviewStep3Fields form={interview} />}
            {step === 4 && (
              <>
                <InterviewStep4Fields form={interview} />
                {interview.formError && <Notice tone="error">{interview.formError}</Notice>}
              </>
            )}

            {step === 3 && (
              <p className="text-[13px] text-muted">
                Profile saved. You can edit it anytime from your account.
              </p>
            )}
          </div>

          {/* Pinned to the bottom on phones so the next move is always in thumb reach. */}
          <div className="sticky bottom-0 -mx-5 mt-10 flex flex-col-reverse gap-1 border-t border-line-soft bg-bg px-5 pt-3 pb-[max(env(safe-area-inset-bottom),16px)] sm:static sm:mx-0 sm:flex-row sm:items-center sm:border-t-0 sm:bg-transparent sm:px-0 sm:pt-0 sm:pb-16">
            {canBack && (
              <Button variant="text" onClick={handleBack}>
                Back
              </Button>
            )}
            <Button
              size="lg"
              onClick={step === 4 ? () => interview.submit() : handleContinue}
              disabled={blocked || profile.saving || interview.pending}
              className="w-full sm:ml-auto sm:w-auto"
            >
              {step === 2 && profile.saving
                ? 'Saving…'
                : step === 4 && interview.pending
                  ? 'Saving…'
                  : nextLabel}
            </Button>
          </div>
        </div>
      </main>
    </div>
  )
}
