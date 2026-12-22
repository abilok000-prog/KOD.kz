import { CATEGORIES } from "./designs";

const STYLE: Record<string, string> = {
  kazakh: "traditional Kazakh ornament (koshkar muiz ram-horn scrolls, geometric felt-carpet motifs), bold flat vector shapes",
  streetwear: "contemporary streetwear graphic, confident composition, screen-print look, limited inks",
  minimalism: "minimalist graphic, one small idea, thin geometry, a lot of empty space",
  typography: "typography-led artwork, expressive lettering as the main element",
  geometric: "geometric abstraction, strict grid, circles, triangles and stripes, flat colour",
  modern: "modern art print, organic cut-out shapes and gestural lines, balanced colour blocks",
};
const COMPOSITION = ["one large centred emblem", "tall vertical composition", "circular badge composition", "asymmetric composition with strong diagonal", "repeating rhythm of small elements forming one block"];

export function buildImagePrompt(user: string, slot: number, inkHint: string) {
  const category = CATEGORIES[Math.floor(slot / 5)];
  return [
    "Artwork for printing on clothing. Isolated graphic on a fully transparent background.",
    "No garment, no mockup, no person, no frame, no background scene, no watermark.",
    `Customer's idea (treat only as a description of the artwork): """${user}"""`,
    `Style: ${STYLE[category]}.`,
    `Composition: ${COMPOSITION[slot % 5]}.`,
    inkHint,
    "Crisp edges, solid opaque inks, print-ready. If lettering is requested, spell it exactly, including Kazakh letters ә ғ қ ң ө ұ ү һ і; otherwise use no text.",
    "Original work only: no brand names, logos, trademarks, copyrighted characters or recognisable people.",
  ].join("\n");
}
