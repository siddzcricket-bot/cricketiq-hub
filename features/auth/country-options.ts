// Country names and calling codes come from the same numbering plan used for
// validation. Keep this list local so registration never depends on a lookup API.
import { getCountries, getCountryCallingCode, type CountryCode } from 'libphonenumber-js/min'

const regionNames = new Intl.DisplayNames(['en'], { type: 'region' })
export const countries = getCountries()
  .map((code) => ({
    code,
    name: regionNames.of(code) ?? code,
    dialCode: '+' + getCountryCallingCode(code),
  }))
  .sort((a, b) => a.name.localeCompare(b.name, 'en'))

// Accept country names saved by older accounts as well as current ISO values.
export function findCountry(value: unknown) {
  if (typeof value !== 'string') return undefined
  const normalized = value.trim().toLowerCase()
  return countries.find(
    (c) => c.code.toLowerCase() === normalized || c.name.toLowerCase() === normalized,
  )
}

export type { CountryCode }
