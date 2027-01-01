'use client'

import { useState } from 'react'
import { countries, findCountry } from '@/features/auth/country-options'

export type ProfileDetails = {
  first_name?: string
  last_name?: string
  country?: string
  phone_number?: string
}

export function RequiredMark() {
  return (
    <span aria-hidden="true" className="ml-1 font-bold text-status-error">
      *
    </span>
  )
}

// Shared registration and profile fields. The server independently validates
// the selected country and phone against its international numbering plan.
export default function ProfileFields({ initial = {} }: { initial?: ProfileDetails }) {
  const [firstName, setFirstName] = useState(initial.first_name ?? '')
  const [lastName, setLastName] = useState(initial.last_name ?? '')
  const originalCountry = findCountry(initial.country)
  const [countryCode, setCountryCode] = useState<string>(originalCountry?.code ?? '')
  const [phone, setPhone] = useState(() => {
    const saved = initial.phone_number ?? ''
    return originalCountry && saved.startsWith(originalCountry.dialCode)
      ? saved.slice(originalCountry.dialCode.length).trim()
      : saved
  })
  const selected = findCountry(countryCode)

  function changeCountry(code: string) {
    // Avoid silently assigning a previously entered number to another country.
    if (countryCode && countryCode !== code) setPhone('')
    setCountryCode(code)
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <label className="text-sm font-semibold">
        First Name
        <RequiredMark />
        <input
          name="first_name"
          autoComplete="given-name"
          required
          maxLength={80}
          value={firstName}
          onChange={(e) => setFirstName(e.target.value)}
        />
      </label>
      <label className="text-sm font-semibold">
        Last Name
        <RequiredMark />
        <input
          name="last_name"
          autoComplete="family-name"
          required
          maxLength={80}
          value={lastName}
          onChange={(e) => setLastName(e.target.value)}
        />
      </label>
      <label className="text-sm font-semibold">
        Country
        <RequiredMark />
        <select
          name="country"
          autoComplete="country"
          required
          value={countryCode}
          onChange={(e) => changeCountry(e.target.value)}
        >
          <option value="">Select Country</option>
          {countries.map((c) => (
            <option key={c.code} value={c.code}>
              {c.name} ({c.dialCode})
            </option>
          ))}
        </select>
      </label>
      <label className="min-w-0 text-sm font-semibold">
        Phone Number <span className="font-normal text-ink-400">(optional)</span>
        <span className="flex items-baseline gap-2">
          <span className="shrink-0 rounded-md border border-navy-700 px-3 py-3 text-sm tabular-nums">
            {selected?.dialCode ?? '—'}
          </span>
          <input
            name="phone_number"
            type="tel"
            autoComplete="tel"
            inputMode="tel"
            disabled={!selected}
            maxLength={32}
            placeholder={selected ? 'Enter phone number' : 'Select country first'}
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
        </span>
        <span className="mt-1 block text-xs font-normal text-ink-400">
          Enter a valid phone number.
        </span>
      </label>
    </div>
  )
}
