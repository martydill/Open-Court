// Each page has one league. The address keeps two open tabs independent,
// including when storage is unavailable or the game runs from a file.
export const WOMEN = new URLSearchParams(globalThis.location?.search).get('mode') === 'women';
