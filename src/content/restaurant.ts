/** Dawra is an invented restaurant. Every name, price, address and number here is made up for the demo. */
export const RESTAURANT = {
  name: 'Dawra',
  line: 'Mlewi roulé à la main',
  about: 'Une plaque chaude, une pâte étirée à la commande, et toi qui choisis. Chez Dawra, le mlewi se roule devant toi, ou par toi.',
  address: 'Impasse Dawra, La Marsa',
  phone: '+216 00 000 000', // cannot be a real number
  hours: [
    ['Lundi au jeudi', '11:00 à 23:00'],
    ['Vendredi et samedi', '11:00 à 01:00'],
    ['Dimanche', '12:00 à 23:00'],
  ],
  demo: 'Dawra est un restaurant fictif. Site de démonstration, aucune commande n’est envoyée.',
} as const

/** Prices in dinars. Kept inside the range seen on real menus, see BRIEF.md. */
export type Dish = { id: string; name: string; text: string; price: number; parts?: string[] }

export const HOUSE: Dish[] = [
  { id: 'classique', name: 'Le Classique', text: 'Harissa, thon, omelette, fromage, oignons', price: 9, parts: ['harissa', 'thon', 'omelette', 'fromage', 'oignons'] },
  { id: 'marsa', name: 'Le Marsa', text: 'Mechouia, escalope, fromage, frites', price: 10, parts: ['mechouia', 'escalope', 'fromage', 'frites'] },
  { id: 'houma', name: 'Le Houma', text: 'Harissa, salami, omelette, fromage, frites', price: 9, parts: ['harissa', 'salami', 'omelette', 'fromage', 'frites'] },
  { id: 'double', name: 'La Double Dawra', text: 'Harissa, mechouia, double escalope, double fromage, oignons', price: 14.5, parts: ['harissa', 'mechouia', 'escalope', 'escalope', 'fromage', 'fromage', 'oignons'] },
]
export const SIDES: Dish[] = [
  { id: 'frites', name: 'Frites', text: 'Grande portion, sel et harissa à part', price: 4.5 },
  { id: 'mechouia', name: 'Salade mechouia', text: 'Poivrons et tomates grillés, huile d’olive', price: 5 },
  { id: 'brik', name: 'Brik à l’œuf', text: 'Œuf coulant, thon, persil', price: 4 },
]
export const DRINKS: Dish[] = [
  { id: 'citronnade', name: 'Citronnade maison', text: 'Citron entier mixé, menthe', price: 4 },
  { id: 'the', name: 'Thé à la menthe', text: 'Servi brûlant', price: 2.5 },
  { id: 'soda', name: 'Soda', text: 'Canette 24 cl', price: 3 },
  { id: 'eau', name: 'Eau', text: '50 cl', price: 1.5 },
]
