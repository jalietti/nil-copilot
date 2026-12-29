import { z } from 'zod'

const followerCount = z
  .number()
  .int()
  .min(0)
  .max(1_000_000_000)
  .nullable()

// Anyone can use the app. Having a school on the profile is what marks someone
// as a school athlete, which turns on the compliance steps; null means they
// said they don't play for one.
export const onboardingSchema = z
  .object({
    full_name: z.string().trim().min(1, 'Name is required').max(200),
    school: z.string().trim().min(1, 'School is required').max(200).nullable(),
    sport: z.string().trim().min(1, 'Sport is required').max(100).nullable(),
    division: z.string().trim().max(50).nullable(),
    instagram_followers: followerCount,
    tiktok_followers: followerCount,
    other_followers: followerCount,
    citizenship_status: z.enum([
      'us_citizen',
      'permanent_resident',
      'f1_visa',
      'other_visa',
      'prefer_not_to_say',
    ]),
  })
  .refine((p) => p.school === null || p.sport !== null, { message: 'Sport is required', path: ['sport'] })

export type OnboardingInput = z.infer<typeof onboardingSchema>
