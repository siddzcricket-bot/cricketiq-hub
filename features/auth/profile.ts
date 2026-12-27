// Personal details belong to Supabase Auth. Public author profiles and access
// decisions are managed independently of this user-editable metadata.
import { parsePhoneNumberFromString } from 'libphonenumber-js/max'
import { findCountry } from './country-options.ts'

export function profileValue(value: unknown) {
  return typeof value === 'string' ? value.trim() : ''
}

export function readProfile(form: FormData) {
  const first_name = profileValue(form.get('first_name'))
  const last_name = profileValue(form.get('last_name'))
  const country = findCountry(form.get('country'))
  const phone = profileValue(form.get('phone_number'))

  for (const [value, label] of [
    [first_name, 'first name'],
    [last_name, 'last name'],
  ]) {
    if (!/\p{L}/u.test(value) || value.length > 80) {
      return { error: 'Enter your ' + label + ' using up to 80 characters.' }
    }
  }
  if (!country) return { error: 'Select your country from the list.' }

  let phone_number = ''
  if (phone) {
    const parsed = /^[+0-9 ()-]{1,32}$/.test(phone)
      ? parsePhoneNumberFromString(phone, { defaultCountry: country.code, extract: false })
      : undefined
    if (!parsed || parsed.country !== country.code || !parsed.isValid()) {
      return {
        error:
          'Enter a valid phone number for ' +
          country.name +
          ' (' +
          country.dialCode +
          '), or leave it blank.',
      }
    }
    // Store a canonical international number, without formatting or a trunk prefix.
    phone_number = parsed.number
  }
  return { data: { first_name, last_name, country: country.name, phone_number } }
}
