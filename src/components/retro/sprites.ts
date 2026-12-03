// Sprites 100% originais em pixel art (matrizes 16×16 e 24×24) para o jogo "Chegou?".
// '.' representa transparência; demais letras mapeiam cores da paleta do tema + --px-*.

import type { CompassDirection } from '../../lib/vila'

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

/** Fachada da loja fechada (24×24): placa "LOJA", toldo listrado, vitrine escura e porta fechada. */
export const LOJA: string[] = [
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

/** Fachada da loja aberta (24×24): placa iluminada, vitrine acesa com Nébula e porta aberta dourada. */
export const LOJA_ABERTA: string[] = [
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

/** Console Nébula inventado (16×16): gabinete hexagonal com visor de nebulosa roxa/ciano e controle ao lado. */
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

/** Cliente comemorando a compra (16×16): frente, braços erguidos e brilhos de vitória. */
export const CLIENTE_FELIZ: string[] = [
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

/** Sino parado / quadro 1 (16×16) para a Rodada 3. */
export const SINO_A: string[] = [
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

/** Sino tremendo / quadro 2 (16×16) com badalo deslocado e ondas de som. */
export const SINO_B: string[] = [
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

/** Troféu dourado de arcade (16×16) para o 1º lugar e campeão. */
export const TROFEU: string[] = [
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

/** Estrela brilhante (16×16) para destaque do campeão. */
export const ESTRELA: string[] = [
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

/** Ícone genérico de produto (16×16) para os distratores nas rodadas 2 e 3. */
export const PRODUTO_GENERICO: string[] = [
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
  LOJA,
  LOJA_ABERTA,
  NEBULA,
  CLIENTE_FELIZ,
  SINO_A,
  SINO_B,
  TROFEU,
  ESTRELA,
  PRODUTO_GENERICO,
} as const

export type SpriteName = keyof typeof ALL_SPRITES

/* ---------- Herói da Rodada 1 (exatamente conforme docs/superpowers/specs/assets/heroi-referencia.py) ---------- */

export const HEROI_PALETTE: Record<string, string> = {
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

const HEROI_HEAD_F: readonly string[] = [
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

const HEROI_BODY_F: readonly string[] = ['...ojjjzzjjjo...', '..osjjjzzjjjso..', '...oJjjzzjjJo...', '....oppopppo....']

const HEROI_HEAD_B: readonly string[] = [
  ...HEROI_HEAD_F.slice(0, 5),
  '..ochhhhhhhhco..',
  '..ochhhhhhhhco..',
  '...ohhhhhhhho...',
  '...oHhhhhhhho...',
  '....oSSSSSSo....',
]

const HEROI_BODY_B: readonly string[] = ['...ojjjjjjjjo...', '..osjjjjjjjjso..', '...oJjjjjjjJo...', '....oppopppo....']

const HEROI_LEG_A: readonly string[] = ['....offo.ofo....', '....ooo..oo.....']
const HEROI_LEG_B: readonly string[] = ['....ofo.offo....', '.....oo..ooo....']

const HEROI_SIDE: readonly string[] = [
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

export const HEROI_BAIXO_A: string[] = [...HEROI_HEAD_F, ...HEROI_BODY_F, ...HEROI_LEG_A]
const HEROI_BAIXO_B: string[] = [...HEROI_HEAD_F, ...HEROI_BODY_F, ...HEROI_LEG_B]
const HEROI_CIMA_A: string[] = [...HEROI_HEAD_B, ...HEROI_BODY_B, ...HEROI_LEG_A]
const HEROI_CIMA_B: string[] = [...HEROI_HEAD_B, ...HEROI_BODY_B, ...HEROI_LEG_B]
const HEROI_ESQUERDA_A: string[] = [...HEROI_SIDE, '.....offo.......', '.....ooo........']
const HEROI_ESQUERDA_B: string[] = [...HEROI_SIDE, '....ofo.ofo.....', '....oo..oo......']
const HEROI_DIREITA_A: string[] = flipArt(HEROI_ESQUERDA_A)
const HEROI_DIREITA_B: string[] = flipArt(HEROI_ESQUERDA_B)

export const HEROI_FRAMES = {
  down: [HEROI_BAIXO_A, HEROI_BAIXO_B],
  up: [HEROI_CIMA_A, HEROI_CIMA_B],
  left: [HEROI_ESQUERDA_A, HEROI_ESQUERDA_B],
  right: [HEROI_DIREITA_A, HEROI_DIREITA_B],
} as const

/* ---------- Envelope original 8×6 px das Rodadas 2 e 3 ---------- */

export const ENVELOPE_PALETTE: Record<string, string> = {
  k: '#242840',
  w: '#ffffff',
  s: '#cfd6e6',
}

export const ENVELOPE_8X6: readonly string[] = ['kkkkkkkk', 'kswwwwsk', 'kwkwwkwk', 'kwwkkwwk', 'kwwwwwwk', 'kkkkkkkk']

/* ---------- Mini-ícones 10×10 px dos 6 produtos das casas da Rodada 3 (demais usam genérico) ---------- */

export const R3_PRODUCT_ICONS: Readonly<Record<string, readonly string[]>> = {
  /** Console Nébula em miniatura: gabinete com visor de nebulosa roxa/ciano. */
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
  /** Fone Prisma: arco ciano com almofadas laterais. */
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
  /** Teclado Órbita: compacto mecânico com teclas destacadas. */
  orbita: [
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
  /** Monitor Aurora: tela widescreen ciano/menta sobre suporte. */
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
  /** Controle Estrela: gamepad com direcional e botões coloridos. */
  estrela: [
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
  /** Webcam Halo: anel de luz amarelo em volta da lente. */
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
  return R3_PRODUCT_ICONS[productId] ?? PRODUTO_GENERICO
}

/* ---------- Setas pixel-art originais 9×9 px (8 direções) para referência da loja na Rodada 1 ---------- */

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
