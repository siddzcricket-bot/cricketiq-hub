const collectionLabels: Record<string, string> = {
  ipl: 'IPL',
  'world-cup': 'World Cup',
  women: "Women's Cricket",
  eras: 'Cricket Eras',
  matches: 'Famous Matches',
  records: 'Cricket Records',
  laws: 'Laws of Cricket',
  grounds: 'Cricket Grounds',
}

export function guestOptionLabel(value: string): string {
  return collectionLabels[value] ?? value.replace(/[_-]/g, ' ').replace(/\b[a-z]/g, c => c.toUpperCase())
}
