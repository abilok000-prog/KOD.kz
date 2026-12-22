/**
 * Stops the most common third-party trademarks and characters in prompts and typed text.
 * It cannot see what is drawn inside an uploaded photo; there the customer confirms their rights.
 */
const EXACT = [
  "nike", "adidas", "puma", "reebok", "gucci", "prada", "chanel", "dior", "balenciaga", "versace", "hermes", "fendi", "givenchy", "burberry",
  "louis vuitton", "lv", "off-white", "off white", "supreme", "stussy", "bape", "carhartt", "jordan", "air jordan", "new balance", "converse", "under armour",
  "north face", "the north face", "tommy hilfiger", "calvin klein", "ralph lauren", "lacoste", "essentials fear of god", "yeezy", "stone island", "moncler",
  "ferrari", "lamborghini", "porsche", "bmw", "mercedes", "mercedes-benz", "audi", "tesla", "toyota", "coca-cola", "coca cola", "pepsi", "starbucks", "mcdonalds", "red bull",
  "playstation", "xbox", "nintendo", "minecraft", "roblox", "fortnite", "gta", "disney", "marvel", "dc comics", "pixar", "netflix", "warner bros",
  "mickey mouse", "minnie mouse", "winnie the pooh", "spiderman", "spider-man", "batman", "superman", "ironman", "iron man", "deadpool", "hulk", "joker", "harley quinn",
  "pokemon", "pikachu", "naruto", "sasuke", "itachi", "one piece", "luffy", "dragon ball", "goku", "attack on titan", "demon slayer", "jujutsu kaisen", "hello kitty", "kuromi", "totoro",
  "simpsons", "bart simpson", "spongebob", "minions", "shrek", "harry potter", "hogwarts", "star wars", "darth vader", "sonic", "super mario", "barbie", "labubu",
  "real madrid", "barcelona fc", "fc barcelona", "manchester united", "juventus", "nba", "nfl", "ufc", "uefa", "fifa",
];
/** Cyrillic spellings match with any case ending: «найктың», «адидаса». */
const STEMS = [
  "найк", "адидас", "гуччи", "баленсиага", "луи виттон", "суприм", "версаче", "феррари", "ламборгини", "порше", "мерседес", "кока-кол", "кока кол", "пепси", "старбакс", "макдональдс",
  "дисней", "марвел", "микки маус", "винни-пух", "винни пух", "человек-паук", "человек паук", "өрмекші адам", "бэтмен", "супермен", "железный человек", "дэдпул", "покемон", "пикачу", "наруто", "саске",
  "атака титанов", "хелло китти", "губка боб", "губк боб", "миньон", "шрек", "гарри поттер", "звездные войны", "симпсон", "майнкрафт", "роблокс", "плейстейшн", "лабубу", "реал мадрид",
];
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const RE = new RegExp(`(?<![\\p{L}\\p{N}])(?:(?:${EXACT.map(esc).join("|")})(?![\\p{L}\\p{N}])|(?:${STEMS.map(esc).join("|")}))`, "iu");

export function findProtected(text: string): string | null {
  const t = text.normalize("NFKC").replace(/ё/gi, "е").replace(/[’'`]/g, "").replace(/\s+/g, " ");
  return RE.exec(t)?.[0] ?? null;
}
