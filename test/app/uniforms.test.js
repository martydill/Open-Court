import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { pickKits } from '../../src/app/uniforms.js';
const club = (home, away, alt) => ({ kits: { home: [home], away: [away], alt: [alt] } }), AUTO = ['auto', 'auto'];
const red = club('#ffffff', '#c01010', '#101010'), blue = club('#ffffff', '#1030c0', '#e0c020');
describe('uniforms', () => {
  test('the host wears the home set', () => { assert.deepEqual(pickKits([red, blue], AUTO, 0), ['home', 'away']); assert.deepEqual(pickKits([red, blue], AUTO, 1), ['away', 'home']); });
  test('a chosen set is worn', () => assert.deepEqual(pickKits([red, blue], ['alt', 'auto'], 0), ['alt', 'away']));
  test('two shirts alike: the side that did not choose changes', () => { assert.deepEqual(pickKits([red, blue], ['away', 'home'], 0), ['away', 'home']); const [a, b] = pickKits([red, blue], ['auto', 'home'], 0); assert.equal(b, 'home'); assert.notEqual(a, 'home'); assert.equal(pickKits([red, blue], ['home', 'auto'], 1)[0], 'home'); assert.notEqual(pickKits([red, blue], ['home', 'auto'], 1)[1], 'home'); });
});
