import { useState } from 'react'

/** New-password input(s) with one show/hide switch. `repeated` adds the confirmation input. */
export function PasswordField({ label, repeated = false }: { label: string; repeated?: boolean }) {
  const [shown, setShown] = useState(false)
  const type = shown ? 'text' : 'password'
  return (
    <>
      <label>
        {label}
        <input
          name="password"
          type={type}
          autoComplete="new-password"
          aria-describedby="user-password-hint"
          required
        />
      </label>
      {repeated ? (
        <label>
          Ulangi {label.toLocaleLowerCase('id')}
          <input name="password-repeat" type={type} autoComplete="new-password" required />
        </label>
      ) : null}
      <p id="user-password-hint" className="muted user-hint">
        Minimal 8 karakter.
      </p>
      <label className="user-check">
        <input
          type="checkbox"
          checked={shown}
          onChange={(event) => setShown(event.target.checked)}
        />
        Tampilkan kata sandi
      </label>
    </>
  )
}
