// The publisher supplied these public ad unit IDs. No credentials or arbitrary
// HTML are accepted from visitors, database rows, or administrative forms.
export type AdUnit = 'desktop' | 'mobile' | 'rectangle' | 'native'
export type AdPlacement = 'home' | 'articles' | 'article' | 'history'

// The release remains ad-free until the owner explicitly enables advertising.
export const ADS_ENABLED = process.env.NEXT_PUBLIC_ADS_ENABLED === 'true'

export const adUnits = {
  desktop: { key: 'c81a57ff12e23f70dd122a41c4997599', width: 728, height: 90 },
  mobile: { key: '62dc41ff11888bae70d702fec7998c18', width: 320, height: 50 },
  rectangle: { key: '47d489a95aaf7ba9a49b5cfe65111dec', width: 300, height: 250 },
  native: { key: '6be857acfdb8d1784cf1245e3fea02b2', width: 960, height: 260 },
} satisfies Record<AdUnit, { key: string; width: number; height: number }>

// Keep the initial rollout to one placement per public content page.
// Never load both mobile and desktop scripts and merely hide one with CSS.
export function selectAdUnit(placement: AdPlacement, availableWidth: number): AdUnit | null {
  if (placement === 'article') return availableWidth >= 300 ? 'rectangle' : null
  if (placement === 'home' && availableWidth >= 728) return 'desktop'
  if ((placement === 'articles' || placement === 'history') && availableWidth >= 768) {
    return 'native'
  }
  return availableWidth >= 320 ? 'mobile' : null
}

// Each unit runs in its own isolated document. In particular, the provider's
// global atOptions must never be shared between units or the application.
// Assign a deletable Window property: Adsterra deletes atOptions after reading it.
// A top-level "var" creates a non-configurable property and breaks its script.
export function adDocument(unit: AdUnit): string {
  const { key, width, height } = adUnits[unit]
  const code =
    unit === 'native'
      ? `<div id="container-${key}"></div>
         <script async fetchpriority="high" data-cfasync="false" src="https://bicea.org/21/${key}"></script>`
      : `<script>window.atOptions = ${JSON.stringify({ key, format: 'iframe', height, width, params: {} })};</script>
         <script data-cfasync="false" src="https://bicea.org/22/${key}"></script>`

  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <style>html,body{margin:0;padding:0;width:100%;min-height:100%;text-align:center;background:transparent}iframe{border:0;max-width:100%}</style>
    </head><body>${code}</body></html>`
}
