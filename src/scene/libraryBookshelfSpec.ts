export type SpineStyle = 'classicBands' | 'minimalModern' | 'editorialSerif' | 'monographRule';

export interface LibraryBookSpineSpec {
  id: number;
  title: string;
  author: string;
  clothHex: string;
  clothShadeHex: string;
  inkHex: string;
  accentHex: string;
  style: SpineStyle;
  editionMark: string;
}

export interface LibraryCoverSpec {
  id: number;
  titleLine1: string;
  titleLine2: string;
  subtitle: string;
  clothHex: string;
  clothShadeHex: string;
  inkHex: string;
  accentHex: string;
}

export interface UprightBookPlacement {
  kind: 'upright';
  x: number; // Center X in shelf-local coordinates [-0.514, +0.514]
  zOffset: number; // Subtle fore/aft natural shelf stagger
  thickness: number;
  height: number;
  depth: number;
  tiltZ: number;
  spineIndex: number;
  hasRaisedBands?: boolean;
}

export interface StackBookItem {
  w: number;
  h: number;
  d: number;
  rotY: number;
  offsetX: number;
  offsetZ: number;
  spineIndex: number;
  topCoverIndex?: number;
}

export interface HorizontalStackPlacement {
  kind: 'stack';
  x: number;
  z: number;
  books: StackBookItem[];
}

export interface BookendPlacement {
  kind: 'bookend';
  x: number;
  z: number;
  faceDir: -1 | 1; // -1 supports books to its left, +1 supports books to its right
}

export type ShelfEntry = UprightBookPlacement | HorizontalStackPlacement | BookendPlacement;

export interface ShelfBaySpec {
  bayIndex: number;
  shelfTopY: number;
  clearHeight: number;
  entries: ShelfEntry[];
}

export const BOOKSHELF_DIMS = {
  worldPos: { x: 2.448, y: 0, z: -0.29 },
  rotY: -Math.PI / 2,
  outerWidth: 1.12,
  outerHeight: 2.03,
  outerDepth: 0.36,
  sidePanelThickness: 0.028,
  pilasterWidth: 0.044,
  innerHalfWidth: 0.514,
  shelfThickness: 0.026,
  shelfFrontApron: 0.008,
  shelfDepth: 0.324,
  backPanelZ: -0.156,
  plinthHeight: 0.100,
  corniceBottomY: 1.946
} as const;

export const SPINE_ATLAS_GRID = {
  cols: 2,
  rows: 12,
  cellWidth: 1024,
  cellHeight: 128
} as const;

export const COVER_ATLAS_GRID = {
  cols: 3,
  rows: 2,
  cellWidth: 512,
  cellHeight: 640
} as const;

export function getAtlasUVRect(
  index: number,
  cols: number,
  rows: number,
  padU = 0.002,
  padV = 0.003
): { u0: number; u1: number; v0: number; v1: number } {
  const safeIdx = ((index % (cols * rows)) + cols * rows) % (cols * rows);
  const col = safeIdx % cols;
  const row = Math.floor(safeIdx / cols);
  // Canvas Y=0 is top, WebGL texture V=1 is top
  const u0 = col / cols + padU;
  const u1 = (col + 1) / cols - padU;
  const v1 = 1 - row / rows - padV;
  const v0 = 1 - (row + 1) / rows + padV;
  return { u0, u1, v0, v1 };
}

export const LIBRARY_BOOK_SPINES: LibraryBookSpineSpec[] = [
  {
    id: 0,
    title: 'ALGORITHMS & DATA',
    author: 'CORMEN',
    clothHex: '#67414F',
    clothShadeHex: '#553440',
    inkHex: '#FAF0E6',
    accentHex: '#DDAFA4',
    style: 'classicBands',
    editionMark: 'IV'
  },
  {
    id: 1,
    title: 'SYSTEM ARCHITECTURE',
    author: 'KLEPPMANN',
    clothHex: '#EADFD1',
    clothShadeHex: '#DDD0BF',
    inkHex: '#432A33',
    accentHex: '#C28A84',
    style: 'editorialSerif',
    editionMark: '2E'
  },
  {
    id: 2,
    title: 'CLEAN CODE CRAFT',
    author: 'MARTIN',
    clothHex: '#8C9E85',
    clothShadeHex: '#7A8C73',
    inkHex: '#FAF6EE',
    accentHex: '#EAE0D0',
    style: 'minimalModern',
    editionMark: 'CS'
  },
  {
    id: 3,
    title: 'DESIGNING INTERFACES',
    author: 'TIDWELL',
    clothHex: '#D7A3B0',
    clothShadeHex: '#C5909E',
    inkHex: '#3B232B',
    accentHex: '#F9ECEF',
    style: 'monographRule',
    editionMark: 'UX'
  },
  {
    id: 4,
    title: 'COMPUTER GRAPHICS',
    author: 'SHIRLEY',
    clothHex: '#5E453F',
    clothShadeHex: '#4D3732',
    inkHex: '#F6ECE2',
    accentHex: '#D7B29B',
    style: 'classicBands',
    editionMark: '3D'
  },
  {
    id: 5,
    title: 'TYPE & GRID SYSTEMS',
    author: 'BROCKMANN',
    clothHex: '#F3ECE1',
    clothShadeHex: '#E6DDD0',
    inkHex: '#3C272E',
    accentHex: '#B8807C',
    style: 'minimalModern',
    editionMark: '01'
  },
  {
    id: 6,
    title: 'DISTRIBUTED STORAGE',
    author: 'TANENBAUM',
    clothHex: '#798A96',
    clothShadeHex: '#687985',
    inkHex: '#F8F4EE',
    accentHex: '#E3CFC4',
    style: 'editorialSerif',
    editionMark: 'DB'
  },
  {
    id: 7,
    title: 'COMPILER PRINCIPLES',
    author: 'AHO · ULLMAN',
    clothHex: '#BA847C',
    clothShadeHex: '#A7726A',
    inkHex: '#FAF4EC',
    accentHex: '#F2DDD0',
    style: 'classicBands',
    editionMark: 'II'
  },
  {
    id: 8,
    title: 'EFFECTIVE JAVA',
    author: 'BLOCH',
    clothHex: '#C7B4A5',
    clothShadeHex: '#B5A192',
    inkHex: '#3A2629',
    accentHex: '#6C4752',
    style: 'monographRule',
    editionMark: '3E'
  },
  {
    id: 9,
    title: 'LINEAR ALGEBRA',
    author: 'STRANG',
    clothHex: '#6D7F6B',
    clothShadeHex: '#5D6E5B',
    inkHex: '#FAF6EE',
    accentHex: '#DFD2C0',
    style: 'classicBands',
    editionMark: '5E'
  },
  {
    id: 10,
    title: 'OPERATING SYSTEMS',
    author: 'ARPACI',
    clothHex: '#9E7380',
    clothShadeHex: '#8B626F',
    inkHex: '#FAF2EE',
    accentHex: '#EAD1C9',
    style: 'editorialSerif',
    editionMark: 'OS'
  },
  {
    id: 11,
    title: 'INTERACTION STUDIO',
    author: 'NORMAN',
    clothHex: '#E4CFC7',
    clothShadeHex: '#D6BEB5',
    inkHex: '#432932',
    accentHex: '#9B6573',
    style: 'minimalModern',
    editionMark: 'HC'
  },
  {
    id: 12,
    title: 'DATABASE INTERNALS',
    author: 'PETROV',
    clothHex: '#7B5461',
    clothShadeHex: '#684551',
    inkHex: '#FAF2EC',
    accentHex: '#DEB8AD',
    style: 'classicBands',
    editionMark: 'SQL'
  },
  {
    id: 13,
    title: 'TYPESCRIPT PATTERNS',
    author: 'VANDERKAM',
    clothHex: '#D9C8B8',
    clothShadeHex: '#C9B6A5',
    inkHex: '#3E2A2D',
    accentHex: '#8E626D',
    style: 'monographRule',
    editionMark: 'TS'
  },
  {
    id: 14,
    title: 'COLOR & LIGHT',
    author: 'GURNEY',
    clothHex: '#C28D97',
    clothShadeHex: '#AF7B85',
    inkHex: '#FDF7F4',
    accentHex: '#F3DFD6',
    style: 'editorialSerif',
    editionMark: 'ART'
  },
  {
    id: 15,
    title: 'WEB STANDARDS',
    author: 'VEROU',
    clothHex: '#99A892',
    clothShadeHex: '#879680',
    inkHex: '#FAF6EE',
    accentHex: '#EDE4D5',
    style: 'minimalModern',
    editionMark: 'CSS'
  },
  {
    id: 16,
    title: 'DISCRETE MATH',
    author: 'ROSEN',
    clothHex: '#684C49',
    clothShadeHex: '#573E3C',
    inkHex: '#F7EFE6',
    accentHex: '#D8B5A5',
    style: 'classicBands',
    editionMark: 'DM'
  },
  {
    id: 17,
    title: 'CLOUD NATIVE',
    author: 'BURNS',
    clothHex: '#EFE6DA',
    clothShadeHex: '#E0D5C7',
    inkHex: '#3C252D',
    accentHex: '#B67F79',
    style: 'editorialSerif',
    editionMark: 'K8S'
  },
  {
    id: 18,
    title: 'MODERN ARCHITECTURE',
    author: 'CHING',
    clothHex: '#85949D',
    clothShadeHex: '#74838C',
    inkHex: '#FAF7F2',
    accentHex: '#E5D3C8',
    style: 'monographRule',
    editionMark: 'VOL I'
  },
  {
    id: 19,
    title: 'DIGITAL TYPOGRAPHY',
    author: 'BRINGHURST',
    clothHex: '#C9968E',
    clothShadeHex: '#B6837B',
    inkHex: '#FFF8F3',
    accentHex: '#F5E3DA',
    style: 'classicBands',
    editionMark: 'ED.4'
  },
  {
    id: 20,
    title: 'GRAPH THEORY',
    author: 'DIESTEL',
    clothHex: '#7A686E',
    clothShadeHex: '#68575D',
    inkHex: '#FAF3ED',
    accentHex: '#DFC2B8',
    style: 'minimalModern',
    editionMark: 'GT'
  },
  {
    id: 21,
    title: 'HUMAN CENTERED AI',
    author: 'SHNEIDERMAN',
    clothHex: '#E2BFC8',
    clothShadeHex: '#D2ACB6',
    inkHex: '#3B232B',
    accentHex: '#7A4C5B',
    style: 'editorialSerif',
    editionMark: 'AI'
  },
  {
    id: 22,
    title: 'SOFTWARE ESSAYS',
    author: 'BROOKS',
    clothHex: '#B5A292',
    clothShadeHex: '#A28F7F',
    inkHex: '#352225',
    accentHex: '#F5ECE2',
    style: 'monographRule',
    editionMark: 'SE'
  },
  {
    id: 23,
    title: 'BOTANICAL STUDIES',
    author: 'STUDIO ARCHIVE',
    clothHex: '#778A74',
    clothShadeHex: '#657862',
    inkHex: '#FAF6EE',
    accentHex: '#E9DFCE',
    style: 'classicBands',
    editionMark: 'BOT'
  }
];

export const LIBRARY_COVER_SPECS: LibraryCoverSpec[] = [
  {
    id: 0,
    titleLine1: 'SPATIAL',
    titleLine2: 'TYPOGRAPHY',
    subtitle: 'PROPORTION · GRID · EDITORIAL FORM',
    clothHex: '#EAE0D2',
    clothShadeHex: '#DDD1C0',
    inkHex: '#462C35',
    accentHex: '#BE867F'
  },
  {
    id: 1,
    titleLine1: 'SYSTEMS',
    titleLine2: 'ARCHITECTURE',
    subtitle: 'DISTRIBUTED DESIGN & RESILIENCE',
    clothHex: '#66414F',
    clothShadeHex: '#53333F',
    inkHex: '#FAF0E6',
    accentHex: '#DDB1A6'
  },
  {
    id: 2,
    titleLine1: 'COLOR',
    titleLine2: '& LIGHT',
    subtitle: 'PHYSICAL SHADING IN PRACTICE',
    clothHex: '#8C9E85',
    clothShadeHex: '#7A8C73',
    inkHex: '#FAF6EE',
    accentHex: '#EAE1D2'
  },
  {
    id: 3,
    titleLine1: 'ALGORITHMS',
    titleLine2: 'ATLAS',
    subtitle: 'GRAPHS · TREES · COMPLEXITY',
    clothHex: '#D7A3B0',
    clothShadeHex: '#C58F9D',
    inkHex: '#3B232B',
    accentHex: '#FAF1F3'
  },
  {
    id: 4,
    titleLine1: 'ATELIER',
    titleLine2: 'MONOGRAPH',
    subtitle: 'MATERIAL CRAFT & OBJECT STUDIES',
    clothHex: '#C4B1A1',
    clothShadeHex: '#B29F8F',
    inkHex: '#372327',
    accentHex: '#F4EAE0'
  },
  {
    id: 5,
    titleLine1: 'COMPILER',
    titleLine2: 'DESIGN',
    subtitle: 'PARSERS · IR · OPTIMIZATION',
    clothHex: '#5E453F',
    clothShadeHex: '#4E3832',
    inkHex: '#F8EFE6',
    accentHex: '#D8B5A2'
  }
];

/**
 * Curated 5-shelf library arrangement combining varied heights, thicknesses,
 * natural spine-depth stagger, subtle tilted volumes, bookends, and horizontal stacks.
 */
export const LIBRARY_SHELF_BAYS: ShelfBaySpec[] = [
  // Bay 0 (Bottom Shelf): Oversized folios + two sturdy horizontal stacks
  {
    bayIndex: 0,
    shelfTopY: 0.100,
    clearHeight: 0.348,
    entries: [
      { kind: 'upright', x: -0.470, zOffset: 0.002, thickness: 0.042, height: 0.284, depth: 0.244, tiltZ: 0, spineIndex: 18, hasRaisedBands: true },
      { kind: 'upright', x: -0.425, zOffset: -0.004, thickness: 0.036, height: 0.272, depth: 0.236, tiltZ: 0, spineIndex: 4, hasRaisedBands: true },
      { kind: 'upright', x: -0.386, zOffset: 0.005, thickness: 0.034, height: 0.258, depth: 0.228, tiltZ: 0, spineIndex: 14 },
      { kind: 'upright', x: -0.348, zOffset: -0.002, thickness: 0.038, height: 0.280, depth: 0.242, tiltZ: 0, spineIndex: 1, hasRaisedBands: true },
      { kind: 'upright', x: -0.308, zOffset: 0.004, thickness: 0.030, height: 0.248, depth: 0.220, tiltZ: 0, spineIndex: 23 },
      { kind: 'upright', x: -0.274, zOffset: 0.000, thickness: 0.034, height: 0.264, depth: 0.232, tiltZ: 0, spineIndex: 19, hasRaisedBands: true },
      { kind: 'upright', x: -0.230, zOffset: 0.002, thickness: 0.028, height: 0.240, depth: 0.214, tiltZ: -0.09, spineIndex: 5 },
      { kind: 'bookend', x: -0.191, z: 0.014, faceDir: -1 },
      {
        kind: 'stack',
        x: 0.035,
        z: 0.010,
        books: [
          { w: 0.238, h: 0.036, d: 0.194, rotY: 0.03, offsetX: 0, offsetZ: 0, spineIndex: 16 },
          { w: 0.222, h: 0.032, d: 0.182, rotY: -0.04, offsetX: 0.004, offsetZ: 0.003, spineIndex: 0 },
          { w: 0.206, h: 0.028, d: 0.172, rotY: 0.06, offsetX: -0.003, offsetZ: -0.002, spineIndex: 3, topCoverIndex: 0 }
        ]
      },
      {
        kind: 'stack',
        x: 0.345,
        z: 0.012,
        books: [
          { w: 0.246, h: 0.038, d: 0.200, rotY: -0.02, offsetX: 0, offsetZ: 0, spineIndex: 6 },
          { w: 0.224, h: 0.030, d: 0.186, rotY: 0.05, offsetX: -0.004, offsetZ: 0.004, spineIndex: 17, topCoverIndex: 4 }
        ]
      }
    ]
  },

  // Bay 1: Left upright row + center 4-book stack + right monographs
  {
    bayIndex: 1,
    shelfTopY: 0.474,
    clearHeight: 0.342,
    entries: [
      { kind: 'upright', x: -0.474, zOffset: 0.000, thickness: 0.034, height: 0.248, depth: 0.214, tiltZ: 0, spineIndex: 8 },
      { kind: 'upright', x: -0.438, zOffset: 0.006, thickness: 0.030, height: 0.232, depth: 0.202, tiltZ: 0, spineIndex: 2 },
      { kind: 'upright', x: -0.402, zOffset: -0.003, thickness: 0.038, height: 0.262, depth: 0.218, tiltZ: 0, spineIndex: 0, hasRaisedBands: true },
      { kind: 'upright', x: -0.364, zOffset: 0.003, thickness: 0.028, height: 0.218, depth: 0.194, tiltZ: 0, spineIndex: 15 },
      { kind: 'upright', x: -0.332, zOffset: -0.002, thickness: 0.032, height: 0.242, depth: 0.208, tiltZ: 0, spineIndex: 10 },
      { kind: 'upright', x: -0.289, zOffset: 0.004, thickness: 0.026, height: 0.214, depth: 0.190, tiltZ: -0.10, spineIndex: 13 },
      { kind: 'bookend', x: -0.252, z: 0.012, faceDir: -1 },
      {
        kind: 'stack',
        x: -0.028,
        z: 0.012,
        books: [
          { w: 0.218, h: 0.032, d: 0.178, rotY: 0.02, offsetX: 0, offsetZ: 0, spineIndex: 9 },
          { w: 0.204, h: 0.028, d: 0.168, rotY: -0.05, offsetX: 0.005, offsetZ: 0.002, spineIndex: 11 },
          { w: 0.192, h: 0.026, d: 0.162, rotY: 0.04, offsetX: -0.004, offsetZ: 0.004, spineIndex: 21 },
          { w: 0.176, h: 0.024, d: 0.150, rotY: -0.07, offsetX: 0.002, offsetZ: -0.002, spineIndex: 7, topCoverIndex: 3 }
        ]
      },
      { kind: 'upright', x: 0.270, zOffset: 0.002, thickness: 0.032, height: 0.236, depth: 0.206, tiltZ: -0.09, spineIndex: 22 },
      { kind: 'upright', x: 0.324, zOffset: -0.004, thickness: 0.036, height: 0.256, depth: 0.216, tiltZ: 0, spineIndex: 12, hasRaisedBands: true },
      { kind: 'upright', x: 0.362, zOffset: 0.004, thickness: 0.030, height: 0.228, depth: 0.198, tiltZ: 0, spineIndex: 20 },
      { kind: 'upright', x: 0.396, zOffset: 0.000, thickness: 0.034, height: 0.246, depth: 0.210, tiltZ: 0, spineIndex: 3 },
      { kind: 'upright', x: 0.434, zOffset: -0.003, thickness: 0.036, height: 0.260, depth: 0.220, tiltZ: 0, spineIndex: 1, hasRaisedBands: true },
      { kind: 'upright', x: 0.474, zOffset: 0.003, thickness: 0.034, height: 0.242, depth: 0.208, tiltZ: 0, spineIndex: 14 }
    ]
  },

  // Bay 2 (Eye-Level Hero Bay): Rich curated row of 13 upright volumes + right 2-book stack
  {
    bayIndex: 2,
    shelfTopY: 0.842,
    clearHeight: 0.332,
    entries: [
      { kind: 'upright', x: -0.474, zOffset: 0.002, thickness: 0.036, height: 0.254, depth: 0.216, tiltZ: 0, spineIndex: 0, hasRaisedBands: true },
      { kind: 'upright', x: -0.436, zOffset: -0.003, thickness: 0.032, height: 0.238, depth: 0.204, tiltZ: 0, spineIndex: 1 },
      { kind: 'upright', x: -0.400, zOffset: 0.005, thickness: 0.034, height: 0.248, depth: 0.210, tiltZ: 0, spineIndex: 2 },
      { kind: 'upright', x: -0.364, zOffset: 0.000, thickness: 0.030, height: 0.222, depth: 0.196, tiltZ: 0, spineIndex: 3 },
      { kind: 'upright', x: -0.328, zOffset: -0.004, thickness: 0.036, height: 0.258, depth: 0.218, tiltZ: 0, spineIndex: 4, hasRaisedBands: true },
      { kind: 'upright', x: -0.292, zOffset: 0.004, thickness: 0.028, height: 0.214, depth: 0.192, tiltZ: 0, spineIndex: 5 },
      { kind: 'upright', x: -0.258, zOffset: 0.001, thickness: 0.034, height: 0.244, depth: 0.208, tiltZ: 0, spineIndex: 6 },
      { kind: 'upright', x: -0.220, zOffset: -0.003, thickness: 0.036, height: 0.252, depth: 0.214, tiltZ: 0, spineIndex: 7, hasRaisedBands: true },
      { kind: 'upright', x: -0.184, zOffset: 0.005, thickness: 0.030, height: 0.228, depth: 0.198, tiltZ: 0, spineIndex: 8 },
      { kind: 'upright', x: -0.148, zOffset: -0.002, thickness: 0.036, height: 0.246, depth: 0.212, tiltZ: 0, spineIndex: 9, hasRaisedBands: true },
      { kind: 'upright', x: -0.112, zOffset: 0.003, thickness: 0.030, height: 0.220, depth: 0.195, tiltZ: 0, spineIndex: 10 },
      { kind: 'upright', x: -0.078, zOffset: 0.000, thickness: 0.032, height: 0.236, depth: 0.204, tiltZ: 0, spineIndex: 11 },
      { kind: 'upright', x: -0.036, zOffset: 0.004, thickness: 0.028, height: 0.216, depth: 0.192, tiltZ: -0.09, spineIndex: 12 },
      { kind: 'bookend', x: 0.000, z: 0.012, faceDir: -1 },
      {
        kind: 'stack',
        x: 0.305,
        z: 0.012,
        books: [
          { w: 0.230, h: 0.034, d: 0.184, rotY: -0.03, offsetX: 0, offsetZ: 0, spineIndex: 19 },
          { w: 0.206, h: 0.028, d: 0.172, rotY: 0.04, offsetX: -0.004, offsetZ: 0.003, spineIndex: 21, topCoverIndex: 1 }
        ]
      }
    ]
  },

  // Bay 3: Left 3-book stack + middle/right row of 10 CS & design books
  {
    bayIndex: 3,
    shelfTopY: 1.200,
    clearHeight: 0.332,
    entries: [
      {
        kind: 'stack',
        x: -0.340,
        z: 0.012,
        books: [
          { w: 0.228, h: 0.034, d: 0.184, rotY: 0.03, offsetX: 0, offsetZ: 0, spineIndex: 18 },
          { w: 0.210, h: 0.028, d: 0.172, rotY: -0.04, offsetX: 0.004, offsetZ: 0.003, spineIndex: 15 },
          { w: 0.190, h: 0.024, d: 0.158, rotY: 0.05, offsetX: -0.003, offsetZ: -0.002, spineIndex: 23, topCoverIndex: 2 }
        ]
      },
      { kind: 'upright', x: 0.048, zOffset: 0.004, thickness: 0.030, height: 0.222, depth: 0.194, tiltZ: -0.09, spineIndex: 13 },
      { kind: 'upright', x: 0.100, zOffset: -0.002, thickness: 0.036, height: 0.252, depth: 0.214, tiltZ: 0, spineIndex: 14, hasRaisedBands: true },
      { kind: 'upright', x: 0.136, zOffset: 0.004, thickness: 0.028, height: 0.216, depth: 0.192, tiltZ: 0, spineIndex: 15 },
      { kind: 'upright', x: 0.170, zOffset: 0.000, thickness: 0.034, height: 0.244, depth: 0.208, tiltZ: 0, spineIndex: 16, hasRaisedBands: true },
      { kind: 'upright', x: 0.208, zOffset: -0.003, thickness: 0.036, height: 0.256, depth: 0.216, tiltZ: 0, spineIndex: 17 },
      { kind: 'upright', x: 0.244, zOffset: 0.005, thickness: 0.030, height: 0.226, depth: 0.198, tiltZ: 0, spineIndex: 19 },
      { kind: 'upright', x: 0.280, zOffset: -0.002, thickness: 0.036, height: 0.248, depth: 0.212, tiltZ: 0, spineIndex: 20 },
      { kind: 'upright', x: 0.316, zOffset: 0.003, thickness: 0.030, height: 0.220, depth: 0.196, tiltZ: 0, spineIndex: 21 },
      { kind: 'upright', x: 0.354, zOffset: -0.003, thickness: 0.038, height: 0.258, depth: 0.218, tiltZ: 0, spineIndex: 0, hasRaisedBands: true },
      { kind: 'upright', x: 0.394, zOffset: 0.002, thickness: 0.034, height: 0.240, depth: 0.206, tiltZ: 0, spineIndex: 5 },
      { kind: 'upright', x: 0.432, zOffset: -0.004, thickness: 0.036, height: 0.252, depth: 0.214, tiltZ: 0, spineIndex: 7, hasRaisedBands: true },
      { kind: 'upright', x: 0.472, zOffset: 0.003, thickness: 0.036, height: 0.236, depth: 0.204, tiltZ: 0, spineIndex: 11 }
    ]
  },

  // Bay 4 (Top Shelf): Left row of 7 upright art/design books + right 3-book stack + 4 upright volumes
  {
    bayIndex: 4,
    shelfTopY: 1.558,
    clearHeight: 0.362,
    entries: [
      { kind: 'upright', x: -0.474, zOffset: 0.002, thickness: 0.036, height: 0.264, depth: 0.220, tiltZ: 0, spineIndex: 19, hasRaisedBands: true },
      { kind: 'upright', x: -0.436, zOffset: -0.003, thickness: 0.034, height: 0.248, depth: 0.210, tiltZ: 0, spineIndex: 3 },
      { kind: 'upright', x: -0.400, zOffset: 0.004, thickness: 0.030, height: 0.228, depth: 0.198, tiltZ: 0, spineIndex: 14 },
      { kind: 'upright', x: -0.364, zOffset: 0.000, thickness: 0.036, height: 0.268, depth: 0.222, tiltZ: 0, spineIndex: 23, hasRaisedBands: true },
      { kind: 'upright', x: -0.326, zOffset: -0.003, thickness: 0.034, height: 0.244, depth: 0.208, tiltZ: 0, spineIndex: 5 },
      { kind: 'upright', x: -0.290, zOffset: 0.003, thickness: 0.030, height: 0.232, depth: 0.200, tiltZ: 0, spineIndex: 22 },
      { kind: 'upright', x: -0.246, zOffset: 0.001, thickness: 0.028, height: 0.220, depth: 0.194, tiltZ: -0.09, spineIndex: 11 },
      { kind: 'bookend', x: -0.209, z: 0.012, faceDir: -1 },
      {
        kind: 'stack',
        x: 0.075,
        z: 0.012,
        books: [
          { w: 0.224, h: 0.034, d: 0.184, rotY: -0.03, offsetX: 0, offsetZ: 0, spineIndex: 4 },
          { w: 0.206, h: 0.028, d: 0.170, rotY: 0.05, offsetX: 0.003, offsetZ: 0.003, spineIndex: 1 },
          { w: 0.188, h: 0.024, d: 0.158, rotY: -0.04, offsetX: -0.004, offsetZ: -0.002, spineIndex: 2, topCoverIndex: 5 }
        ]
      },
      { kind: 'upright', x: 0.342, zOffset: 0.003, thickness: 0.030, height: 0.230, depth: 0.198, tiltZ: -0.09, spineIndex: 16 },
      { kind: 'upright', x: 0.394, zOffset: -0.002, thickness: 0.036, height: 0.256, depth: 0.216, tiltZ: 0, spineIndex: 9, hasRaisedBands: true },
      { kind: 'upright', x: 0.432, zOffset: 0.004, thickness: 0.034, height: 0.244, depth: 0.208, tiltZ: 0, spineIndex: 6 },
      { kind: 'upright', x: 0.472, zOffset: -0.001, thickness: 0.038, height: 0.266, depth: 0.222, tiltZ: 0, spineIndex: 18, hasRaisedBands: true }
    ]
  }
];
