// Original pixel-art sprites (16x16 and 24x24 grids) for the "Arrived?" game.
// '.' represents transparency; other letters map to theme palette + --px-* colors.

import type { CompassDirection } from '../../lib/village'

export const SPRITE_PALETTE: Record<string, string> = {
  k: 'var(--px-shadow)',
  d: 'var(--deep)',
  p: 'var(--panel)',
  b: 'var(--line)',
  s: 'var(--line-strong)',
  m: 'var(--muted)',
  w: 'var(--ink)',
  y: 'var(--yellow)',
  n: 'var(--px-nebula)',
  c: 'var(--px-cyan)',
  r: 'var(--px-coral)',
  g: 'var(--px-mint)',
  o: 'var(--px-amber)',
}

/** Closed storefront (24x24): sign, striped awning, dark window, and closed door. */
export const STORE_FRONT: string[] = [
  '..kkkkkkkkkkkkkkkkkkkk..',
  '.kddddddddddddddddddddk.',
  '.kddydddyyydddyddyydddk.',
  '.kddydddydydddydyddyddk.',
  '.kddydddydydydydyyyyddk.',
  '.kddyyydyyydyyydyddyddk.',
  '.kddddddddddddddddddddk.',
  'kkkkkkkkkkkkkkkkkkkkkkkk',
  'krrwwrrwwrrwwrrwwrrwwrrk',
  'krrwwrrwwrrwwrrwwrrwwrrk',
  'koommoommoommoommoommook',
  '.kkkkkkkkkkkkkkkkkkkkkk.',
  '.kppppppppppppppppppppk.',
  '.kpkkkkkkkkkkkpkkkkkkpk.',
  '.kpkdddddddddkpkbbbbkpk.',
  '.kpkddmsdddddkpkbrrbkpk.',
  '.kpkdmsddddddkpkbbbbkpk.',
  '.kpkdsddddnndkpkbbbykpk.',
  '.kpkdddddncndkpkbbbbkpk.',
  '.kpkkkkkkkkkkkpkbbbbkpk.',
  '.kpppppppppppppkbbbbkpk.',
  '.kpppppppppppppkbbbbkpk.',
  '.ksssssssssssssksssskpk.',
  'kkkkkkkkkkkkkkkkkkkkkkkk',
]

/** Open storefront (24x24): lit sign, illuminated window with Nebula, and golden open door. */
export const STORE_OPEN: string[] = [
  '..kkkkkkkkkkkkkkkkkkkk..',
  '.kggddddddddddddddddggk.',
  '.kddydddyyydddyddyydddk.',
  '.kddydddydydddydyddyddk.',
  '.kddydddydydydydyyyyddk.',
  '.kddyyydyyydyyydyddyddk.',
  '.kggddddddddddddddddggk.',
  'kkkkkkkkkkkkkkkkkkkkkkkk',
  'krrwwrrwwrrwwrrwwrrwwrrk',
  'krrwwrrwwrrwwrrwwrrwwrrk',
  'koommoommoommoommoommook',
  '.kkkkkkkkkkkkkkkkkkkkkk.',
  '.kppppppppppppppggggppk.',
  '.kpkkkkkkkkkkkpkkkkkkpk.',
  '.kpkcccyyyccckpkwwwwkpk.',
  '.kpkccynnyccckpkwyyykpk.',
  '.kpkcycnwcycckpkwwwwkpk.',
  '.kpkccynnyccckpkwyyykpk.',
  '.kpkcccyyyccckpkwwwwkpk.',
  '.kpkkkkkkkkkkkpkyyyykpk.',
  '.kpppppppppppppkwwwwkpk.',
  '.kpppppppppppppkwwwwkpk.',
  '.kssssssssssssskywwykpk.',
  'kkkkkkkkkkkkkkkkkkkkkkkk',
]

/** Fictional Nebula console (16x16): hexagonal body with purple/cyan nebula visor and controller beside it. */
export const NEBULA: string[] = [
  '....y...........',
  '..kkkkkkkkkk....',
  '.kssssssssssk...',
  '.ksddddddddsk..c',
  '.ksddnnnnndsk...',
  '.ksdnncwwndsk...',
  '.ksdncwnnndsk...',
  '.ksdnncnnndsk...',
  '.ksddnnnnndsk...',
  '.ksddddydddsk...',
  '.ksbbbbbbbbkk...',
  '.kkkkkkkkkpppk..',
  '..kddddddkpcryk.',
  '....kkkkkkpppk..',
  '..........kkk...',
  '................',
]

/** Customer celebrating a purchase (16x16): front view, arms raised, and victory sparkles. */
export const HAPPY_CUSTOMER: string[] = [
  '.y...kkkkk...y..',
  '....kpppppk.....',
  '.k..kpppppk..k..',
  'kok.kooooook.kok',
  'kck.kokookok.kck',
  '.kckkooooookkck.',
  '..kckkcccckkck..',
  '...kkccwwcckk...',
  '....kcccccck....',
  '....kcccccck....',
  '....kbbbbbbk....',
  '....kbbkkbbk....',
  '....kbbkkbbk....',
  '....kddkkddk....',
  '....kkk..kkk....',
  '................',
]

/** Still bell / frame 1 (16x16) for Round 3. */
export const BELL_A: string[] = [
  '.......kk.......',
  '......kyyk......',
  '.....kwwwwk.....',
  '....kwyyyyok....',
  '....kwyyyyok....',
  '...kwyyyyyyok...',
  '...kwyyyyyyok...',
  '...kwyyyyyyok...',
  '..kwyyyyyyyyok..',
  '..kwyyyyyyyyok..',
  '.kwoooooooooook.',
  '.kkkkkkkkkkkkkk.',
  '......kooky.....',
  '......kooky.....',
  '.......kk.......',
  '................',
]

/** Ringing bell / frame 2 (16x16) with shifted clapper and sound waves. */
export const BELL_B: string[] = [
  '........kk......',
  '.c.....kyyk...c.',
  'c.r...kwwwwk.r.c',
  '.r...kwyyyyok.r.',
  '.....kwyyyyok...',
  '....kwyyyyyyok..',
  '....kwyyyyyyok..',
  '....kwyyyyyyok..',
  '...kwyyyyyyyyok.',
  '...kwyyyyyyyyok.',
  '..kwoooooooooook',
  '..kkkkkkkkkkkkkk',
  '.....kyyk.......',
  '.....kook.......',
  '......kk........',
  '................',
]

/** Golden arcade trophy (16x16) for 1st place and champion. */
export const TROPHY: string[] = [
  '................',
  '...kkkkkkkkkk...',
  '.kkkwyyyyyyokkk.',
  'kyk.kwyyyyok.kok',
  'kyk.kwyyyyok.kok',
  '.kk.kwyyyyok.kk.',
  '..kkkwwyyyokkk..',
  '....kkwyyokk....',
  '.....kkyykk.....',
  '......kyok......',
  '.....kkyykk.....',
  '....kbbbbbbk....',
  '...kbbccbbbbk...',
  '...kddddddddk...',
  '..kkkkkkkkkkkk..',
  '................',
]

/** Shining star (16x16) for champion highlight. */
export const STAR: string[] = [
  '.......k........',
  '..c...kwk...c...',
  '......kyk.......',
  '.....kwyok......',
  '.....kwyok......',
  '.kkkkwyyyokkkk..',
  'kwwwyyyyyyyooook',
  '.kkwyyyyyyyyokk.',
  '...kwyyyyyyok...',
  '...kwyyyyyyok...',
  '..kwyyykkoyyok..',
  '..kwyok..koyok..',
  '.kwyok....koyok.',
  '.kkkk......kkkk.',
  '..c..........c..',
  '................',
]

/** Generic product icon (16x16) for distractor items in Rounds 2 and 3. */
export const GENERIC_PRODUCT: string[] = [
  '................',
  '....kkkkkkkk....',
  '..kksssssssskk..',
  '.kssmmmmmmmmssk.',
  '.ksbbbbbbbbbbsk.',
  '.kkkkkkkkkkkkkk.',
  '.kpppppmmpppppk.',
  '.kpppppmmpppppk.',
  '.kpppppmmpppppk.',
  '.kppppppppppppk.',
  '.kppbbppppppppk.',
  '.kppbbppppppppk.',
  '.kddddddddddddk.',
  '..kkkkkkkkkkkk..',
  '................',
  '................',
]

export const ALL_SPRITES = {
  STORE_FRONT,
  STORE_OPEN,
  NEBULA,
  HAPPY_CUSTOMER,
  BELL_A,
  BELL_B,
  TROPHY,
  STAR,
  GENERIC_PRODUCT,
} as const

export type SpriteName = keyof typeof ALL_SPRITES

/* ---------- Round 1 Hero (matches docs/superpowers/specs/assets/heroi-referencia.py) ---------- */

export const HERO_PALETTE: Record<string, string> = {
  o: '#241c2c',
  h: '#46345a',
  H: '#685082',
  c: '#3cd2dc',
  C: '#1e8ca0',
  s: '#fad4b0',
  S: '#dea680',
  e: '#1c1824',
  w: '#ffffff',
  j: '#f48030',
  J: '#c45420',
  z: '#ffecc8',
  p: '#344278',
  P: '#242c54',
  f: '#5a3c2c',
  r: '#e84050',
}

const HERO_HEAD_F: readonly string[] = [
  '................',
  '.....oooooo.....',
  '....oHHHhhho....',
  '...oHHhhhhhho...',
  '..ochhhhhhhhco..',
  '..ochshhhhshco..',
  '..ocssssssssco..',
  '...osesssseso...',
  '...osesssseso...',
  '....osrssrso....',
]

const HERO_BODY_F: readonly string[] = ['...ojjjzzjjjo...', '..osjjjzzjjjso..', '...oJjjzzjjJo...', '....oppopppo....']

const HERO_HEAD_B: readonly string[] = [
  ...HERO_HEAD_F.slice(0, 5),
  '..ochhhhhhhhco..',
  '..ochhhhhhhhco..',
  '...ohhhhhhhho...',
  '...oHhhhhhhho...',
  '....oSSSSSSo....',
]

const HERO_BODY_B: readonly string[] = ['...ojjjjjjjjo...', '..osjjjjjjjjso..', '...oJjjjjjjJo...', '....oppopppo....']

const HERO_LEG_A: readonly string[] = ['....offo.ofo....', '....ooo..oo.....']
const HERO_LEG_B: readonly string[] = ['....ofo.offo....', '.....oo..ooo....']

const HERO_SIDE: readonly string[] = [
  '................',
  '.....oooooo.....',
  '....oHHHhhho....',
  '...oHHhhhhhho...',
  '...ohhhhhhhhho..',
  '...ohhhhhhcCho..',
  '..osssshhhcCho..',
  '..ossesshhhho...',
  '..ossesSshho....',
  '...osrssSSo.....',
  '.....ojjjjo.....',
  '....ojjjjjso....',
  '.....oJjjJo.....',
  '.....oppPo......',
]

const flipArt = (art: readonly string[]): string[] => art.map((row) => [...row].reverse().join(''))

export const HERO_BAIXO_A: string[] = [...HERO_HEAD_F, ...HERO_BODY_F, ...HERO_LEG_A]
const HERO_BAIXO_B: string[] = [...HERO_HEAD_F, ...HERO_BODY_F, ...HERO_LEG_B]
const HERO_CIMA_A: string[] = [...HERO_HEAD_B, ...HERO_BODY_B, ...HERO_LEG_A]
const HERO_CIMA_B: string[] = [...HERO_HEAD_B, ...HERO_BODY_B, ...HERO_LEG_B]
const HERO_ESQUERDA_A: string[] = [...HERO_SIDE, '.....offo.......', '.....ooo........']
const HERO_ESQUERDA_B: string[] = [...HERO_SIDE, '....ofo.ofo.....', '....oo..oo......']
const HERO_DIREITA_A: string[] = flipArt(HERO_ESQUERDA_A)
const HERO_DIREITA_B: string[] = flipArt(HERO_ESQUERDA_B)

export const HERO_FRAMES = {
  down: [HERO_BAIXO_A, HERO_BAIXO_B],
  up: [HERO_CIMA_A, HERO_CIMA_B],
  left: [HERO_ESQUERDA_A, HERO_ESQUERDA_B],
  right: [HERO_DIREITA_A, HERO_DIREITA_B],
} as const

/* ---------- Original 8x6 px envelope for Rounds 2 and 3 ---------- */

export const ENVELOPE_PALETTE: Record<string, string> = {
  k: '#242840',
  w: '#ffffff',
  s: '#cfd6e6',
}

export const ENVELOPE_8X6: readonly string[] = ['kkkkkkkk', 'kswwwwsk', 'kwkwwkwk', 'kwwkkwwk', 'kwwwwwwk', 'kkkkkkkk']

/* ---------- 10x10 px mini-icons for the 6 Round 3 map house products (others use generic) ---------- */

export const R3_PRODUCT_ICONS: Readonly<Record<string, readonly string[]>> = {
  /** Miniature Nebula console: body with purple/cyan nebula visor. */
  nebula: [
    '.kkkkkkkk.',
    'kssssssssk',
    'ksdnnnnnsk',
    'ksdnwcwnsk',
    'ksdnnnnnsk',
    'ksddyyddsk',
    'kkkkkkkkkk',
    '.kddddddk.',
    '..kkkkkk..',
    '..........',
  ],
  /** Prisma headphones: cyan headband with side earcups. */
  prisma: [
    '..kkkkkk..',
    '.kcccccck.',
    'kckkkkkkck',
    'kck....kck',
    'kkwk..kwkk',
    'kcwk..kwck',
    'kcwk..kwck',
    'kcwk..kwck',
    '.kkk..kkk.',
    '..........',
  ],
  /** Orbit keyboard: compact mechanical with highlighted keys. */
  orbit: [
    '..........',
    'kkkkkkkkkk',
    'kssssssssk',
    'krwkwkwksk',
    'kssssssssk',
    'kwkwkwkwsk',
    'ksswwwwssk',
    'kddddddddk',
    'kkkkkkkkkk',
    '..........',
  ],
  /** Aurora monitor: cyan/mint widescreen display on stand. */
  aurora: [
    'kkkkkkkkkk',
    'kddddddddk',
    'kdccggccdk',
    'kdcggggcdk',
    'kdcggcccdk',
    'kddddddddk',
    'kkkkkkkkkk',
    '...kssk...',
    '..kssssk..',
    '..kkkkkk..',
  ],
  /** Star controller: gamepad with D-pad and colored buttons. */
  star: [
    '..........',
    '.kkkkkkkk.',
    'kssssssssk',
    'ksswsssrsk',
    'kswwwsgysk',
    'ksswsssssk',
    'ksskkkkssk',
    'ksk....ksk',
    '.kk....kk.',
    '..........',
  ],
  /** Halo webcam: yellow ring light around the lens. */
  halo: [
    '..kkkkkk..',
    '.kyyyyyyk.',
    'kykddddkyk',
    'kydkcckdyk',
    'kydkcwkdyk',
    'kykddddkyk',
    '.kyyyyyyk.',
    '..kkkkkk..',
    '.kssssssk.',
    '.kkkkkkkk.',
  ],
}

export function productMiniIcon(productId: string): readonly string[] {
  return R3_PRODUCT_ICONS[productId] ?? GENERIC_PRODUCT
}

/* ---------- Original 9x9 px pixel-art arrows (8 directions) for Round 1 store pointer ---------- */

const flipVertical = (art: readonly string[]): string[] => [...art].reverse()
const transposeArt = (art: readonly string[]): string[] =>
  art[0].split('').map((_, x) => art.map((row) => row[x]).join(''))

const ARROW_E: readonly string[] = [
  '...kk....',
  '...kwk...',
  'kkkkwyk..',
  'kwwwyyyk.',
  'kyyyyyyyk',
  'kooooyyk.',
  'kkkkoyk..',
  '...kok...',
  '...kk....',
]

const ARROW_SE: readonly string[] = [
  '.kk......',
  'kwwk...k.',
  'kwywk.kwk',
  '.koywkwyk',
  '..koyyyyk',
  '...koyyyk',
  '..kooyyyk',
  '.kooooyyk',
  '..kkkkkkk',
]

const ARROW_S = transposeArt(ARROW_E)
const ARROW_N = flipVertical(ARROW_S)
const ARROW_W = flipArt(ARROW_E)
const ARROW_SW = flipArt(ARROW_SE)
const ARROW_NE = flipVertical(ARROW_SE)
const ARROW_NW = flipVertical(ARROW_SW)

export const SHOP_ARROWS: Readonly<Record<CompassDirection, readonly string[]>> = {
  N: ARROW_N,
  NE: ARROW_NE,
  E: ARROW_E,
  SE: ARROW_SE,
  S: ARROW_S,
  SW: ARROW_SW,
  W: ARROW_W,
  NW: ARROW_NW,
}
