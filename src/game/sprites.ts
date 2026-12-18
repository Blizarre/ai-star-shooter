// Hand-crafted 16-bit arcade pixel-art sprite cache rendered onto offscreen canvases.

export interface SpriteAtlas {
  playerCenter: HTMLCanvasElement;
  playerLeft: HTMLCanvasElement;
  playerRight: HTMLCanvasElement;
  wingman: HTMLCanvasElement;
  scout: HTMLCanvasElement;
  viper: HTMLCanvasElement;
  jungleTurretBase: HTMLCanvasElement;
  jungleTurretHead: HTMLCanvasElement;
  navalShip: HTMLCanvasElement;
  waterPylon: HTMLCanvasElement;
  gunship: HTMLCanvasElement;
  escort: HTMLCanvasElement;
  mineLayer: HTMLCanvasElement;
  freighter: HTMLCanvasElement;
  asteroidLarge: HTMLCanvasElement;
  asteroidSmall: HTMLCanvasElement;
  scrapSmall: HTMLCanvasElement;
  scrapLarge: HTMLCanvasElement;
  hiveDrone: HTMLCanvasElement;
  twinRed: HTMLCanvasElement;
  twinCyan: HTMLCanvasElement;
  drillerHead: HTMLCanvasElement;
  drillerSeg: HTMLCanvasElement;
}

function makePixelCanvas(
  grid: string[],
  palette: Record<string, string>,
  scale = 2
): HTMLCanvasElement {
  const h = grid.length;
  const w = grid[0].length;
  const canvas = document.createElement('canvas');
  canvas.width = w * scale;
  canvas.height = h * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;
  ctx.imageSmoothingEnabled = false;
  for (let y = 0; y < h; y++) {
    const row = grid[y];
    for (let x = 0; x < w; x++) {
      const ch = row[x];
      if (ch === '.' || ch === ' ') continue;
      const color = palette[ch];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(x * scale, y * scale, scale, scale);
    }
  }
  return canvas;
}

const PLAYER_PALETTE: Record<string, string> = {
  K: '#090D1C', // dark outline
  W: '#F8FAFC', // bright hull white
  S: '#CBD5E1', // silver shade
  B: '#64748B', // gunmetal shadow
  C: '#22D3EE', // electric cyan trim
  D: '#0284C7', // deep cyan canopy shade
  G: '#E0F2FE', // canopy specular
  R: '#F43F5E', // wingtip accent
  O: '#FBBF24', // thruster gold
};

const PLAYER_CENTER = [
  '.......KK.......',
  '......KWWK......',
  '......KWWK......',
  '.....KWGGWK.....',
  '.....KCDDCK.....',
  '....KWCDDCWK....',
  '....KWSSCCWK....',
  '...KWWSSSSWWK...',
  '..KWWCSSSSCWKK..',
  '.KWRCWSSSSWCRWK.',
  'KWWRCWBBBBWCRWWK',
  'KWSKKWBBBBWKKSWK',
  'KBBK.KCSSCK.KBBK',
  'KKK..KBBBBK..KKK',
  '.....KO..OK.....',
  '......K..K......',
];

const PLAYER_LEFT = [
  '......KK........',
  '.....KWWK.......',
  '.....KWWK.......',
  '....KWGGWK......',
  '....KCDDCK......',
  '...KWCDDCWK.....',
  '...KWSSCCWK.....',
  '..KWWSSSSWWK....',
  '.KWWCSSSSCWWK...',
  'KWRCWSSSSWCRWK..',
  'KWSKWBBBBWCRWWK.',
  'KBBKWBBBBWKKSWK.',
  'KKK.KCSSCK.KBBK.',
  '....KBBBBK..KKK.',
  '....KO..OK......',
  '.....K..K.......',
];

const PLAYER_RIGHT = PLAYER_LEFT.map((r) => r.split('').reverse().join(''));

const WINGMAN_GRID = [
  '...KK...',
  '..KWWK..',
  '.KWCCWK.',
  'KWCGGCWK',
  'KWSSSSWK',
  'KBBCCBBK',
  '.KKOOKK.',
  '...KK...',
];

const SCOUT_PALETTE: Record<string, string> = {
  K: '#12081A',
  R: '#EF4444',
  D: '#991B1B',
  P: '#A855F7',
  C: '#FDE047',
  W: '#FCA5A5',
};

const SCOUT_GRID = [
  '....KK..KK....',
  '...KDDKKDDK...',
  '..KDRRRRRRDK..',
  '.KDRWWPPWWRDK.',
  'KDRRPPCCPPDRDK',
  'KDDKRRCCRRKDDK',
  '.KK.KRRRRK.KK.',
  '....KDRRDK....',
  '.....KRRK.....',
  '......KK......',
];

const VIPER_PALETTE: Record<string, string> = {
  K: '#110820',
  V: '#C026D3',
  P: '#7E22CE',
  L: '#F0ABFC',
  Y: '#FACC15',
  R: '#F43F5E',
  S: '#475569',
};

const VIPER_GRID = [
  '..KK......KK..',
  '.KPPK....KPPK.',
  'KPVVK.KK.KVVP.',
  'KPLVKKSSKKVLPK',
  'KPVVVVVVVVVVPK',
  '.KPPVVRRVVPPK.',
  '..KKPVYYVPKK..',
  '....KVYYVK....',
  '.....KVVKK....',
  '......KK......',
];

const TURRET_PALETTE: Record<string, string> = {
  K: '#0A1210',
  G: '#475569',
  L: '#94A3B8',
  W: '#CBD5E1',
  D: '#334155',
  B: '#1E293B',
  R: '#EF4444',
  Y: '#FACC15',
  M: '#15803D',
  H: '#4ADE80',
};

const JUNGLE_TURRET_BASE = [
  '..KKKKKKKKKKKK..',
  '.KMMLLLLWWWWMMK.',
  'KMHLLGGGGGGLLHMK',
  'KMLGGDDDDDDGGLMK',
  'KWLGDGBBBBGDGLWK',
  'KWLGDBGGGGDBGLWK',
  'KWLGDBGLWGDBGLWK',
  'KWLGDBGGGGDBGLWK',
  'KWLGDGBBBBGDGLWK',
  'KMLGGDDDDDDGGLMK',
  'KMLLLGGGGGGLLLMK',
  '.KMMDDDDDDDDMMK.',
  '..KKKKKKKKKKKK..',
];

const JUNGLE_TURRET_HEAD = [
  '....KKKK....',
  '...KWWWWK...',
  '..KWLGGWLK..',
  '..KGGRRGGK..',
  '..KGGYYGGK..',
  '...KDDDDK...',
  '...KDKKDK...',
  '...KLKKLK...',
  '...KWKKWK...',
  '....K..K....',
];

const NAVAL_PALETTE: Record<string, string> = {
  K: '#061124',
  S: '#64748B',
  L: '#CBD5E1',
  W: '#F1F5F9',
  D: '#334155',
  B: '#1E293B',
  R: '#EF4444',
  C: '#22D3EE',
  Y: '#FBBF24',
  O: '#0284C7',
};

const NAVAL_SHIP_GRID = [
  '........KKKK........',
  '.......KWWWWK.......',
  '......KWLLLLWK......',
  '.....KWLSSSSSWK.....',
  '....KWLSSDDSSSWK....',
  '....KWLSDYYDSSWK....',
  '...KWLSSDDDDSSSWK...',
  '...KWLSSBWWBSSSWK...',
  '...KWLSSCCCCSSSWK...',
  '...KWLSSBOOBSSSWK...',
  '...KWLSSDDDDSSSWK...',
  '...KWLSSRRRRSSSWK...',
  '...KWLSSDDDDSSSWK...',
  '...KWLSDYYDDSSWK....',
  '....KWLSSSSSSSWK....',
  '....KWLSDDDDSSWK....',
  '.....KDDDDDDDDK.....',
  '......KWWKKWWK......',
  '.......KK..KK.......',
];

const WATER_PYLON_GRID = [
  '....KKKKKK....',
  '..KKCCCCCCKK..',
  '.KCCWWWWWWCCK.',
  'KCWLSSSSSSWLWK',
  'KCLSCCCCCCSLCK',
  'KCSCRRRRRRCSCK',
  'KCSCRYYYYRCSCK',
  'KCSCRRRRRRCSCK',
  'KCLSCCCCCCSLCK',
  'KCDLDDDDDDLDWK',
  '.KCCDDDDDDCCK.',
  '..KKDDDDDDKK..',
  '....KKKKKK....',
];

const GUNSHIP_PALETTE: Record<string, string> = {
  K: '#0B0A18',
  B: '#475569',
  L: '#94A3B8',
  D: '#1E293B',
  R: '#F43F5E',
  O: '#FB923C',
  Y: '#FDE047',
  C: '#38BDF8',
};

const GUNSHIP_GRID = [
  '....KKKK..KKKK....',
  '...KLLLLKKLLLLK...',
  '..KLBBBBBBBBBBKL..',
  '.KBBLLDDDDDDLLBBK.',
  'KBBLDDRRRRRRDDLBBK',
  'KBBDDRRYYYYRRDDBBK',
  'KBBDDDRRYYRRDDDBBK',
  'KBBLLDDDDDDDDLLBBK',
  '.KBBBBCCBBCCBBBBK.',
  '..KDDKBBBBBBKDDK..',
  '...KK.KRRRRK.KK...',
  '......KO..OK......',
];

const ESCORT_GRID = [
  '..KKKKKKKKKKKK..',
  '.KCCCCCCCCCCCCK.',
  'KCCLLLLLLLLLLCCK',
  'KCLBBBBBBBBBBCLK',
  '.KLBBDDRRDDBBLK.',
  '..KBBDRYYRDBBK..',
  '...KBBDDDDDBK...',
  '....KBBBBBBK....',
  '.....KK..KK.....',
];

const MINE_LAYER_GRID = [
  '....KKKKKK....',
  '..KKOOOOOOKK..',
  '.KOODDDDDDOOK.',
  'KODDRRYYRRDDOK',
  'KODDRYYYYRDDOK',
  'KODDRRYYRRDDOK',
  '.KOODDDDDDOOK.',
  '..KKOOOOOOKK..',
  '....KKKKKK....',
];

const FREIGHTER_PALETTE: Record<string, string> = {
  K: '#1A1104',
  G: '#FBBF24',
  Y: '#FEF08A',
  O: '#D97706',
  B: '#78350F',
  C: '#38BDF8',
};

const FREIGHTER_GRID = [
  '....KKKKKKKK....',
  '..KKGGGGGGGGKK..',
  '.KGGYYYYYYYYGGK.',
  'KGYGGOOOOOOGGYGK',
  'KGYGOCCCCCCOGYGK',
  'KGYGOCCCCCCOGYGK',
  'KGYGGOOOOOOGGYGK',
  '.KGGGBBBBBBGGGK.',
  '..KKGGBBBBGGKK..',
  '....KK....KK....',
];

const ASTEROID_PALETTE: Record<string, string> = {
  K: '#18100C',
  M: '#785A46',
  L: '#B48E72',
  D: '#4A362B',
  O: '#F59E0B',
  Y: '#FDE047',
};

const ASTEROID_LARGE = [
  '....KKKKKKK.....',
  '..KKLLMMMMMKK...',
  '.KLLMMLMMMMMDK..',
  'KLLMMMOYMMMMDDK.',
  'KLMMMMOOMMMMDDDK',
  'KMMDDDDMMMMMMMDK',
  'KMMDDDMMMMOOMDDK',
  'KMMMMMMMMLOYMDDK',
  '.KMMDDDDMMMMDDK.',
  '.KDDDDDDDDDDDK..',
  '..KKDDDDDDDKK...',
  '....KKKKKKK.....',
];

const ASTEROID_SMALL = [
  '..KKKKK..',
  '.KLLMMMK.',
  'KLMOYMMDK',
  'KMMOOMDDK',
  'KMDDDDDDK',
  '.KDDDDDK.',
  '..KKKKK..',
];

const SCRAP_PALETTE: Record<string, string> = {
  K: '#241400',
  G: '#FBBF24',
  Y: '#FEF08A',
  O: '#D97706',
};

const SCRAP_SMALL = [
  '..KK..',
  'KKYYKK',
  'KYKKGK',
  'KGKKOK',
  'KKOOKK',
  '..KK..',
];

const SCRAP_LARGE = [
  '...KK...',
  '.KKYYKK.',
  'KYYGGYYK',
  'KYGKKGYK',
  'KOGKKGOK',
  'KOOGGOOK',
  '.KKOOKK.',
  '...KK...',
];

const HIVE_DRONE_PALETTE: Record<string, string> = {
  K: '#0B1B0E',
  L: '#84CC16',
  G: '#BEF264',
  D: '#3F6212',
  M: '#E879F9',
};

const HIVE_DRONE = [
  '..KK..KK..',
  '.KGGKKGGK.',
  'KGLMMMMGLK',
  '.KLMMMMDK.',
  'KGDLDDLDGK',
  '.KKDDDDKK.',
  '...KKKK...',
];

const TWIN_RED_PALETTE: Record<string, string> = {
  K: '#160711',
  W: '#FCA5A5',
  M: '#EF4444',
  D: '#991B1B',
  C: '#FDE047',
  B: '#38BDF8',
};

const TWIN_CYAN_PALETTE: Record<string, string> = {
  K: '#051524',
  W: '#E0F2FE',
  M: '#06B6D4',
  D: '#0E7490',
  C: '#FDE047',
  B: '#F43F5E',
};

const TWIN_JET_GRID = [
  '......KK......',
  '.....KWWK.....',
  '....KWMMWK....',
  '...KWMCCMWK...',
  '..KWWMMMMWWK..',
  '.KWWMMMMMMWWK.',
  'KWWDDMMMMDDWWK',
  'KDDKKDMMDKKDDK',
  'KK...KBBK...KK',
  '.....KDDK.....',
  '......KK......',
];

const DRILLER_PALETTE: Record<string, string> = {
  K: '#16090B',
  R: '#DC2626',
  L: '#F87171',
  D: '#7F1D1D',
  S: '#64748B',
  W: '#CBD5E1',
  O: '#F97316',
  Y: '#FDE047',
};

const DRILLER_HEAD = [
  '....KKKKKKKK....',
  '..KKRRRRRRRRKK..',
  '.KRRLLSSSSLLRRK.',
  'KRRSSWWWWWWSSRRK',
  'KRDSWYYSSYYWSDRK',
  'KRDSWOOSSOOWSDRK',
  'KRRSSDDDDDDSSRRK',
  '.KRRDDYYYYDDRRK.',
  '..KRRDOOOODRRK..',
  '...KKRDDDDKKK...',
  '.....KKKKKK.....',
];

const DRILLER_SEG = [
  '...KKKKKKKK...',
  '.KKRRRRRRRRKK.',
  'KRRLLSSSSLLRRK',
  'KRDSSWWWWSSDRK',
  'KODSSDDDDSSDOK',
  'KRRDDDDDDDDRRK',
  '.KKDDDDDDDDKK.',
  '...KKKKKKKK...',
];

let cachedAtlas: SpriteAtlas | null = null;

export function getSpriteAtlas(): SpriteAtlas {
  if (cachedAtlas) return cachedAtlas;
  cachedAtlas = {
    playerCenter: makePixelCanvas(PLAYER_CENTER, PLAYER_PALETTE, 2),
    playerLeft: makePixelCanvas(PLAYER_LEFT, PLAYER_PALETTE, 2),
    playerRight: makePixelCanvas(PLAYER_RIGHT, PLAYER_PALETTE, 2),
    wingman: makePixelCanvas(WINGMAN_GRID, PLAYER_PALETTE, 2),
    scout: makePixelCanvas(SCOUT_GRID, SCOUT_PALETTE, 2),
    viper: makePixelCanvas(VIPER_GRID, VIPER_PALETTE, 2),
    jungleTurretBase: makePixelCanvas(JUNGLE_TURRET_BASE, TURRET_PALETTE, 2),
    jungleTurretHead: makePixelCanvas(JUNGLE_TURRET_HEAD, TURRET_PALETTE, 2),
    navalShip: makePixelCanvas(NAVAL_SHIP_GRID, NAVAL_PALETTE, 3),
    waterPylon: makePixelCanvas(WATER_PYLON_GRID, NAVAL_PALETTE, 2),
    gunship: makePixelCanvas(GUNSHIP_GRID, GUNSHIP_PALETTE, 2),
    escort: makePixelCanvas(ESCORT_GRID, GUNSHIP_PALETTE, 2),
    mineLayer: makePixelCanvas(MINE_LAYER_GRID, GUNSHIP_PALETTE, 2),
    freighter: makePixelCanvas(FREIGHTER_GRID, FREIGHTER_PALETTE, 2),
    asteroidLarge: makePixelCanvas(ASTEROID_LARGE, ASTEROID_PALETTE, 3),
    asteroidSmall: makePixelCanvas(ASTEROID_SMALL, ASTEROID_PALETTE, 2),
    scrapSmall: makePixelCanvas(SCRAP_SMALL, SCRAP_PALETTE, 2),
    scrapLarge: makePixelCanvas(SCRAP_LARGE, SCRAP_PALETTE, 2),
    hiveDrone: makePixelCanvas(HIVE_DRONE, HIVE_DRONE_PALETTE, 2),
    twinRed: makePixelCanvas(TWIN_JET_GRID, TWIN_RED_PALETTE, 3),
    twinCyan: makePixelCanvas(TWIN_JET_GRID, TWIN_CYAN_PALETTE, 3),
    drillerHead: makePixelCanvas(DRILLER_HEAD, DRILLER_PALETTE, 3),
    drillerSeg: makePixelCanvas(DRILLER_SEG, DRILLER_PALETTE, 3),
  };
  return cachedAtlas;
}
