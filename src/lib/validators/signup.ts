import { z } from 'zod'

const TERMS_REQUIRED = 'Agree to the Terms and Privacy Policy to continue'

export const passwordSchema = z.string().min(8, 'Password must be at least 8 characters').max(200)

export const signupSchema = z.object({
  email: z.string().trim().email('Enter a valid email'),
  password: passwordSchema,
  // Passed through to Supabase, which is what checks it (src/components/captcha.tsx).
  captchaToken: z.string().max(4096).optional(),
  // Checked on the server too: the checkbox alone is only a UI hint.
  acceptedTerms: z.literal(true, { error: TERMS_REQUIRED }),
})
