export interface PlayOption {
  id: number
  text: string
}

// A question as sent to the browser: no correct answer and no explanation.
export interface PlayQuestion {
  id: number
  text: string
  difficulty: string
  options: PlayOption[]
}
