// Builds one of the places in places.js.
import { buildBeach } from './beach.js';
import { buildFacility } from './facility.js';
import { buildGym } from './gym.js';
import { buildPark } from './park.js';
import { buildRooftop } from './rooftop.js';
import { buildSchool } from './school.js';
import { Site } from './site.js';
import { FLOOR, recede } from '../../render/order.js';
export const BUILD = { gym: buildGym, facility: buildFacility, school: buildSchool, park: buildPark, rooftop: buildRooftop, beach: buildBeach };
// o: what a Site needs. The baskets that come with it stand at the +z end, and render/baskets.js makes the other
export function buildPlace(world, place, o) { const s = new Site(world, { ...o, place }); BUILD[place.id](s); recede(s.group, place.open); if (s.floor) s.floor.renderOrder = FLOOR; if (s.hoop) world.add(s.hoop); s.show(false); return s; }
