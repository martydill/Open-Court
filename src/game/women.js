// The 2026 markets, with original clubs. Each borrows a matching emblem,
// floor pattern and uniform cut from the game's catalogue.
const markets = [
  // city, club, code, conference, division, palette, hall, coach, rallying cry
  ['New York', 'Breakers', 'NY', 0, 0, '153053 55e5ca f5feff', 'Pier One', 'Lena Barlow', 'BREAK THE WAVE'],
  ['Uncasville', 'Sentinels', 'CON', 0, 0, '49275a ffaa45 fff3ca', 'Riverlight Hall', 'Daphne Mills', 'HOLD THE LINE'],
  ['Chicago', 'Tempest', 'CHI', 0, 1, '174673 ffdc61 e2f5fc', 'Lakeshore Center', 'Tessa Ng', 'BRACE FOR IMPACT'],
  ['Washington', 'Harriers', 'WAS', 0, 2, '9c2541 172646 f3eee6', 'Potomac Hall', 'Morgan Niles', 'TAKE FLIGHT'],
  ['Toronto', 'Fireballs', 'TOR', 0, 0, '522b9e fa5955 f3efff', 'Orbit Centre', 'Céline Morel', 'BLAZE A TRAIL'],
  ['Indianapolis', 'Steel', 'IND', 0, 1, '17274e f19d26 e8e9f2', 'The Foundry', 'Jody Sutton', 'FORGED TOGETHER'],
  ['Atlanta', 'Vixens', 'ATL', 0, 2, '6f1834 f96b43 fff0d5', 'Peachtree Arena', 'Keisha Warner', 'RUN WILD'],
  ['San Francisco', 'Express', 'SF', 1, 0, '164642 fd9551 f3f8eb', 'Bay Terminal', 'Mika Diaz', 'ALL ABOARD'],
  ['Minneapolis', 'Snow Owls', 'MIN', 1, 1, '302761 88d6f4 f9fffe', 'Frost Fieldhouse', 'Reese Owens', 'WIN THE NIGHT'],
  ['Portland', 'Blackthorns', 'POR', 1, 0, '79254c fe90ac f1dd85', 'Rosewood Hall', 'Alicia Osei', 'FEAR THE THORNS'],
  ['Phoenix', 'Flare', 'PHX', 1, 2, '491c56 ff732a ffe574', 'Solstice Center', 'Rita Kern', 'BRING THE HEAT'],
  ['Seattle', 'Terrapins', 'SEA', 1, 0, '074238 86e4ab ffda69', 'Sound Pavilion', 'Kendra Jordan', 'SHELL SHOCK'],
  ['Las Vegas', 'Eclipse', 'LV', 1, 2, '211c35 dabc76 f06ca5', 'Neon Forum', 'Sofia Dixon', 'LIGHTS OUT'],
  ['Dallas', 'Renegades', 'DAL', 1, 1, '185283 89d7bc fffbda', 'Railway Arena', 'Janice Webb', 'BREAK THE RULES'],
  ['Los Angeles', 'Kestrels', 'LA', 1, 2, '902843 fbd436 49dfc9', 'Sunset Pavilion', 'Eva Soto', 'HUNT THE SKY']
];
export function womenClubs(catalogue) {
  return markets.map(([city, nick, code, c, d, colors, hall, name, cry], i) => {
    const [, , , , , , arena, floor, kit, coach, strength] = catalogue[i];
    const col = colors.split(' ').map(x => '#' + x);
    return [city, nick, code, c, d, col, [hall, arena[1], arena[2], col[0], arena[4], arena[5]],
      [floor[0], col[0], col[0], floor[3], 0], kit, [name, i % 2 ? 'f2' : 'f1', '', coach[3]],
      strength, [cry, 'GO ' + nick.toUpperCase()]];
  });
}
export const names = `Aaliyah Ada Adela Aisha Alana Alejandra Alexis Amara Amber Amira Ana Anika Arielle Ashley Ayana Azra Bella Bianca Blair Bria Camille Carmen Cassandra Celia Chantal Chloe Ciara Claire Danielle Dara Dawn Demi Diana Dominique Eden Elena Elisa Ella Ellis Emilia Erin Esme Evelyn Faith Felicia Gabrielle Georgia Grace Hana Harper Hayley Helen Imani Ingrid Iris Isabelle Jade Jana Jasmine Jayla Jenna Jess Jiayi Jocelyn Jordan Joy Julia Kamila Kara Kayla Keira Kiana Kim Laila Lana Lauren Leah Lena Lexi Lina Lucia Luna Malia Maya Megan Melina Mia Mina Monique Naomi Natalia Nia Nadia Noelle Olivia Paige Petra Priya Rachel Rae Raina Renee Riley Rosa Ruby Sabrina Sadie Samantha Sasha Serena Shanice Simone Skylar Sonia Sophie Sydney Talia Tamika Taylor Tessa Trinity Valentina Vanessa Victoria Yara Yuki Zara Zoe`.split(' ');
// Scans without facial hair, grouped by skin tone.
export const faces = {
  deep: ['D3', 'k05', 'k06', 'k01', 'hero', 'k02', 'c03'],
  brown: ['D4', 'k07', 'k10', 'k11', 'k12', 'm02'],
  light: ['a01', 'a02', 'a16', 'b03', 'k24', 'k27', 'k29', 'p08', 's04'],
  east: ['a09', 'b02', 'p05']
};
