// How long the quarters of a game may be, in minutes. Game itself takes the length of the whole game, in seconds
export const QUARTERS = [1, 3, 6, 12], USUAL = 3;
export const gameOf = minutes => minutes * 4 * 60, quarterOf = len => len / 4 / 60;
