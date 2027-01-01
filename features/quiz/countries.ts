// Supported international cricket teams. West Indies is a regional team.
export const QUIZ_COUNTRIES = [
  { code: 'IN', name: 'India', flag: '🇮🇳' },
  { code: 'AU', name: 'Australia', flag: '🇦🇺' },
  { code: 'EN', name: 'England', flag: '🏴' },
  { code: 'PK', name: 'Pakistan', flag: '🇵🇰' },
  { code: 'NZ', name: 'New Zealand', flag: '🇳🇿' },
  { code: 'ZA', name: 'South Africa', flag: '🇿🇦' },
  { code: 'LK', name: 'Sri Lanka', flag: '🇱🇰' },
  { code: 'WI', name: 'West Indies', flag: '🌴' },
  { code: 'BD', name: 'Bangladesh', flag: '🇧🇩' },
  { code: 'AF', name: 'Afghanistan', flag: '🇦🇫' },
  { code: 'ZW', name: 'Zimbabwe', flag: '🇿🇼' },
  { code: 'IE', name: 'Ireland', flag: '🇮🇪' },
  { code: 'NP', name: 'Nepal', flag: '🇳🇵' },
  { code: 'NL', name: 'Netherlands', flag: '🇳🇱' },
  { code: 'SC', name: 'Scotland', flag: '🏴' },
  { code: 'US', name: 'United States', flag: '🇺🇸' },
  { code: 'AE', name: 'United Arab Emirates', flag: '🇦🇪' },
  { code: 'CA', name: 'Canada', flag: '🇨🇦' },
  { code: 'OM', name: 'Oman', flag: '🇴🇲' },
] as const

export function isQuizCountry(value: string): boolean {
  return QUIZ_COUNTRIES.some((country) => country.code === value)
}
