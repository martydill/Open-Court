// Where you can practice, and what the light and the sound are like there. How each place looks is in the file with its name.
import { english } from '../../i18n.js';
// says: a line for the menu. open: out of doors. stand: half the room taken up by what the basket hangs from, in metres, or 0 where nothing stands on the floor.
// key, back and fill are the lamps: colour, power and, where it matters, the direction they shine from. shine: how much the floor reflects, where 1 is the arena's. env: light from all around. rim: light along a man's edges.
// far: how many metres can be seen, where that is more than in the arena
// wet: echo, where 1 is the practice gym's. air: what is heard all the time, one of AIR in sound/bank.js
export const PLACES = [
  { id: 'gym', name: english('Practice gym'), says: english('Block walls, high windows and your club’s own floor'), key: [0xfff4e2, 3.3], back: [0xdcebff, 2.9], fill: [0xeaf2ff, 1.1], shine: .25, exposure: .98, env: 1.05, rim: .55, wet: 1 },
  { id: 'facility', name: english('Team facility'), says: english('Where the club trains: glass, long lamps and a second court'), key: [0xffffff, 3.3], back: [0xe4efff, 3.0], fill: [0xf2f6ff, 1.2], shine: .34, exposure: .96, env: 1.05, rim: .6, wet: .76 },
  { id: 'school', name: english('School gym'), says: english('Wooden bleachers, a stage and volleyball lines on the floor'), stand: 0, key: [0xffecd0, 3.2], back: [0xffe9cf, 2.6], fill: [0xfff3e0, 1.1], shine: .22, exposure: .96, env: 1.0, rim: .5, wet: 1.35 },
  { id: 'park', name: english('City park'), says: english('Painted asphalt behind a chain-link fence, on a sunny afternoon'), open: true, stand: .42, far: 420, key: [0xffecd0, 6.8, -8.7, 8.7, -6.0], back: [0xbcd8ff, 1.0, 5, 13.6, 6], fill: [0xcfe2ff, .7], shine: 0, exposure: 1.06, env: .85, rim: .5, wet: 0, air: 'street' },
  { id: 'rooftop', name: english('Rooftop at night'), says: english('Floodlights, a painted floor and the city all around'), open: true, stand: .42, night: 1, far: 420, key: [0xffe9c8, 4.2, 6, 11.5, 5], back: [0xb9ccff, 3.4, -6, 11.5, -5], fill: [0x8f9dff, 1.0], shine: .30, exposure: .96, env: 1.0, rim: .9, wet: 0, air: 'night' },
  { id: 'beach', name: english('Beach'), says: english('Palm trees, warm sand and the sun going down over the sea'), open: true, stand: .42, far: 520, key: [0xffbe7c, 6.0, 8.8, 4.7, 9.6], back: [0xa9c4ff, 1.5, -6, 12, -6], fill: [0xffd9c0, 1.0], shine: 0, exposure: 1.0, env: .9, rim: .8, wet: 0, air: 'surf' }
];
export const placeOf = id => PLACES.find(p => p.id === id) || PLACES[0];
