// Personal details belong to Supabase Auth. Public author profiles and access
// decisions are managed independently of this user-editable metadata.
export const profileFields = [
  ['first_name', 'First name', 'given-name'],
  ['last_name', 'Last name', 'family-name'],
  ['country', 'Country', 'country-name'],
  ['phone_number', 'Phone number', 'tel'],
] as const

export function profileValue(value: unknown) {
  return typeof value === 'string' ? value.trim() : ''
}

export function readProfile(form: FormData) {
  const data: Record<string, string> = {}
  for (const [name, label] of profileFields) {
    const value = profileValue(form.get(name))
    if (name === 'phone_number') {
      if (value && (!/^\+?[0-9 ()-]{7,24}$/.test(value) || !/^\d{7,15}$/.test(value.replace(/\D/g, '')))) {
        return { error: 'Enter a phone number with 7 to 15 digits or leave it blank.' }
      }
    } else if (!/\p{L}/u.test(value) || value.length > 80) {
      return { error: 'Enter your ' + label.toLowerCase() + ' using up to 80 characters.' }
    }
    data[name] = value
  }
  return { data }
}
