import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { ProfileForm } from '@/components/profile-form'
import { InterviewForm } from '../interview/interview-form'
import { PageHeader } from '@/components/ui'
import { DeleteAccount } from './delete-account'
import { TwoStepLogin } from './two-step-login'
import type { ProductValueTier, CompensationAsk } from '@/lib/deal-preferences'

export default async function AccountPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const [{ data: profile }, { data: interview }] = await Promise.all([
    supabase
      .from('profiles')
      .select(
        'full_name, school, sport, division, instagram_followers, tiktok_followers, other_followers, citizenship_status',
      )
      .eq('id', user.id)
      .single(),
    supabase
      .from('interviews')
      .select('interests, brands_used, deal_preferences, raw_answers')
      .eq('athlete_id', user.id)
      .maybeSingle(),
  ])

  const prefs = (interview?.deal_preferences ?? {}) as Partial<Record<ProductValueTier, CompensationAsk>> & {
    notes?: string
  }

  return (
    <div className="flex flex-col gap-12">
      <PageHeader title="Profile & account" description={`Signed in as ${user.email}`} />

      <section className="flex flex-col gap-6 border-t border-ink pt-6">
        <div className="flex max-w-[560px] flex-col gap-2">
          <h2 className="display text-[32px]">Your profile</h2>
          <p className="body-serif text-[20px] leading-snug text-muted">
            Keep follower counts current. They shape what your copilot asks brands for.
          </p>
        </div>
        {profile && <ProfileForm userId={user.id} mode="edit" initial={profile} />}
      </section>

      <section id="interview" className="flex scroll-mt-8 flex-col gap-6 border-t border-ink pt-6">
        <div className="flex max-w-[560px] flex-col gap-2">
          <h2 className="display text-[32px]">Your interview</h2>
          <p className="body-serif text-[20px] leading-snug text-muted">
            This is how the copilot learns which brands actually fit you, and what to ask for on your behalf.
            Update it anytime.
          </p>
        </div>
        <InterviewForm
          submitLabel="Save and find brands"
          initial={
            interview
              ? {
                  interests: interview.interests,
                  brands_used: interview.brands_used,
                  what_matters:
                    ((interview.raw_answers as Record<string, unknown> | null)?.what_matters as string) ?? '',
                  deal_preferences: prefs,
                }
              : undefined
          }
        />
      </section>

      <TwoStepLogin enabled={user.factors?.some((factor) => factor.status === 'verified') ?? false} />

      <section className="flex max-w-[560px] flex-col gap-4 border-t border-ink pt-6 text-sm text-ink">
        <h2 className="display text-[32px]">What Rookie Pitch stores about you</h2>
        <ul className="flex flex-col gap-2 text-[15px] leading-relaxed text-muted">
          <li>Your profile: name, school and sport if you gave them, follower counts, and citizenship/visa status</li>
          <li>Your interview answers and the voice profile made from them</li>
          <li>Your brand matches, deals, drafted emails, and brand replies you pasted in</li>
        </ul>
        <p className="text-[15px] leading-relaxed text-muted">
          Other people using the app never see any of it. Nothing is sent to a brand unless you send it yourself.
        </p>
      </section>

      <DeleteAccount />
    </div>
  )
}
