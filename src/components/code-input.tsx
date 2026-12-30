import type { ComponentProps } from 'react'

type Props = Omit<ComponentProps<'input'>, 'onChange'> & { onChange: (code: string) => void }

// Digits only, so a pasted "123 456" works. `one-time-code` lets phones and
// password managers offer the code.
export function CodeInput({ onChange, className = '', ...props }: Props) {
  return (
    <input
      type="text"
      inputMode="numeric"
      autoComplete="one-time-code"
      required
      onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, 6))}
      className={`${className} tracking-[0.3em] tabular-nums`}
      {...props}
    />
  )
}
