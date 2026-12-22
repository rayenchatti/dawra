import { HOUSE } from './restaurant'

/** The four worlds of the opening. Colours come from the food, see STORYBOARD.md. */
const WORLD: Record<string, { word: string; color: string; ink: string; button: string }> = {
  classique: { word: 'Classique', color: '#8E1F12', ink: '#FFF1DE', button: '#8E1F12' },
  marsa: { word: 'Marsa', color: '#4F5A1E', ink: '#FFF1DE', button: '#3c4516' },
  houma: { word: 'Houma', color: '#E9A3A8', ink: '#3A0F14', button: '#FFE3E4' },
  double: { word: 'Double', color: '#4B1B38', ink: '#FFF1DE', button: '#4B1B38' },
}
export const DISHES = HOUSE.map((d) => ({ ...d, parts: d.parts!, ...WORLD[d.id] }))
