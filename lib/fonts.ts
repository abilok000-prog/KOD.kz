/** Every family here was checked to contain all Kazakh Cyrillic letters, Latin and digits. */
export const FONTS = [
  { id: "geologica", name: "Geologica", family: "Geologica Variable", weight: 900 },
  { id: "tektur", name: "Tektur", family: "Tektur", weight: 700 },
  { id: "oswald", name: "Oswald", family: "Oswald", weight: 700 },
  { id: "montserrat", name: "Montserrat", family: "Montserrat", weight: 800 },
  { id: "golos", name: "Golos", family: "Golos Text", weight: 500 },
  { id: "rubik", name: "Rubik", family: "Rubik", weight: 900 },
  { id: "comfortaa", name: "Comfortaa", family: "Comfortaa", weight: 700 },
  { id: "yeseva", name: "Yeseva", family: "Yeseva One", weight: 400 },
  { id: "lobster", name: "Lobster", family: "Lobster", weight: 400 },
  { id: "pacifico", name: "Pacifico", family: "Pacifico", weight: 400 },
  { id: "caveat", name: "Caveat", family: "Caveat", weight: 700 },
  { id: "bad-script", name: "Bad Script", family: "Bad Script", weight: 400 },
  { id: "press", name: "Press Start", family: "Press Start 2P", weight: 400 },
  { id: "glitch", name: "Glitch", family: "Rubik Glitch", weight: 400 },
  { id: "wet", name: "Wet Paint", family: "Rubik Wet Paint", weight: 400 },
  { id: "spray", name: "Spray", family: "Rubik Spray Paint", weight: 400 },
] as const;
export type FontId = (typeof FONTS)[number]["id"];
export const fontById = (id: string) => FONTS.find((f) => f.id === id) ?? FONTS[0];
export const fontByFamily = (family: string) => FONTS.find((f) => f.family === family) ?? FONTS[0];
