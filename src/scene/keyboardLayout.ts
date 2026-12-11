export type KeyboardZone = 'main' | 'nav' | 'numpad';

export interface MagicKeyDef {
  id: string;
  label: string;
  secondaryLabel?: string;
  zone: KeyboardZone;
  row: number;
  x: number;
  z: number;
  width: number;
  depth: number;
  accent: boolean;
  align?: 'center' | 'left' | 'right';
}

export const MAGIC_KB_SPEC = {
  bodyWidth: 0.448,
  bodyDepth: 0.130,
  backHeight: 0.0138,
  frontHeight: 0.0048,
  unitPitch: 0.0188,
  rowPitch: 0.0188,
  keyGap: 0.0024,
  totalUnitsX: 22.5,
  totalRows: 6
} as const;

export const MAGIC_KB_SLOPE_RAD = Math.atan2(
  MAGIC_KB_SPEC.backHeight - MAGIC_KB_SPEC.frontHeight,
  MAGIC_KB_SPEC.bodyDepth
);

interface RawKey {
  id: string;
  label: string;
  secondaryLabel?: string;
  u: number;
  hUnits?: number;
  accent?: boolean;
  align?: 'center' | 'left' | 'right';
  colOffsetU?: number;
  rowSpanCenter?: number;
}

const MAIN_ROWS: { row: number; keys: RawKey[] }[] = [
  {
    row: 0,
    keys: [
      { id: 'esc', label: 'esc', u: 1.5, hUnits: 0.64, accent: true, align: 'left' },
      { id: 'f1', label: 'F1', u: 1, hUnits: 0.64 },
      { id: 'f2', label: 'F2', u: 1, hUnits: 0.64 },
      { id: 'f3', label: 'F3', u: 1, hUnits: 0.64 },
      { id: 'f4', label: 'F4', u: 1, hUnits: 0.64 },
      { id: 'f5', label: 'F5', u: 1, hUnits: 0.64 },
      { id: 'f6', label: 'F6', u: 1, hUnits: 0.64 },
      { id: 'f7', label: 'F7', u: 1, hUnits: 0.64 },
      { id: 'f8', label: 'F8', u: 1, hUnits: 0.64 },
      { id: 'f9', label: 'F9', u: 1, hUnits: 0.64 },
      { id: 'f10', label: 'F10', u: 1, hUnits: 0.64 },
      { id: 'f11', label: 'F11', u: 1, hUnits: 0.64 },
      { id: 'f12', label: 'F12', u: 1, hUnits: 0.64 },
      { id: 'eject', label: '⏏', u: 1, hUnits: 0.64, accent: true }
    ]
  },
  {
    row: 1,
    keys: [
      { id: 'grave', label: '`', secondaryLabel: '~', u: 1 },
      { id: '1', label: '1', secondaryLabel: '!', u: 1 },
      { id: '2', label: '2', secondaryLabel: '@', u: 1 },
      { id: '3', label: '3', secondaryLabel: '#', u: 1 },
      { id: '4', label: '4', secondaryLabel: '$', u: 1 },
      { id: '5', label: '5', secondaryLabel: '%', u: 1 },
      { id: '6', label: '6', secondaryLabel: '^', u: 1 },
      { id: '7', label: '7', secondaryLabel: '&', u: 1 },
      { id: '8', label: '8', secondaryLabel: '*', u: 1 },
      { id: '9', label: '9', secondaryLabel: '(', u: 1 },
      { id: '0', label: '0', secondaryLabel: ')', u: 1 },
      { id: 'minus', label: '-', secondaryLabel: '_', u: 1 },
      { id: 'equal', label: '=', secondaryLabel: '+', u: 1 },
      { id: 'delete', label: 'delete', u: 1.5, accent: true, align: 'right' }
    ]
  },
  {
    row: 2,
    keys: [
      { id: 'tab', label: 'tab', u: 1.5, accent: true, align: 'left' },
      { id: 'Q', label: 'Q', u: 1 },
      { id: 'W', label: 'W', u: 1 },
      { id: 'E', label: 'E', u: 1 },
      { id: 'R', label: 'R', u: 1 },
      { id: 'T', label: 'T', u: 1 },
      { id: 'Y', label: 'Y', u: 1 },
      { id: 'U', label: 'U', u: 1 },
      { id: 'I', label: 'I', u: 1 },
      { id: 'O', label: 'O', u: 1 },
      { id: 'P', label: 'P', u: 1 },
      { id: 'lbracket', label: '[', secondaryLabel: '{', u: 1 },
      { id: 'rbracket', label: ']', secondaryLabel: '}', u: 1 },
      { id: 'backslash', label: '\\', secondaryLabel: '|', u: 1 }
    ]
  },
  {
    row: 3,
    keys: [
      { id: 'caps', label: 'caps lock', u: 1.75, accent: true, align: 'left' },
      { id: 'A', label: 'A', u: 1 },
      { id: 'S', label: 'S', u: 1 },
      { id: 'D', label: 'D', u: 1 },
      { id: 'F', label: 'F', u: 1 },
      { id: 'G', label: 'G', u: 1 },
      { id: 'H', label: 'H', u: 1 },
      { id: 'J', label: 'J', u: 1 },
      { id: 'K', label: 'K', u: 1 },
      { id: 'L', label: 'L', u: 1 },
      { id: 'semi', label: ';', secondaryLabel: ':', u: 1 },
      { id: 'quote', label: "'", secondaryLabel: '"', u: 1 },
      { id: 'return', label: 'return', u: 1.75, accent: true, align: 'right' }
    ]
  },
  {
    row: 4,
    keys: [
      { id: 'lshift', label: 'shift', u: 2.25, accent: true, align: 'left' },
      { id: 'Z', label: 'Z', u: 1 },
      { id: 'X', label: 'X', u: 1 },
      { id: 'C', label: 'C', u: 1 },
      { id: 'V', label: 'V', u: 1 },
      { id: 'B', label: 'B', u: 1 },
      { id: 'N', label: 'N', u: 1 },
      { id: 'M', label: 'M', u: 1 },
      { id: 'comma', label: ',', secondaryLabel: '<', u: 1 },
      { id: 'dot', label: '.', secondaryLabel: '>', u: 1 },
      { id: 'slash', label: '/', secondaryLabel: '?', u: 1 },
      { id: 'rshift', label: 'shift', u: 2.25, accent: true, align: 'right' }
    ]
  },
  {
    row: 5,
    keys: [
      { id: 'lctrl', label: 'control', u: 1.25, accent: true },
      { id: 'lopt', label: 'option', u: 1.25, accent: true },
      { id: 'lcmd', label: '⌘', u: 1.5, accent: true },
      { id: 'space', label: '', u: 6.5 },
      { id: 'rcmd', label: '⌘', u: 1.5, accent: true },
      { id: 'ropt', label: 'option', u: 1.25, accent: true },
      { id: 'rctrl', label: 'control', u: 1.25, accent: true }
    ]
  }
];

const NAV_ROWS: { row: number; keys: RawKey[] }[] = [
  {
    row: 0,
    keys: [
      { id: 'f13', label: 'F13', u: 1, hUnits: 0.64 },
      { id: 'f14', label: 'F14', u: 1, hUnits: 0.64 },
      { id: 'f15', label: 'F15', u: 1, hUnits: 0.64 }
    ]
  },
  {
    row: 1,
    keys: [
      { id: 'fn', label: 'fn', u: 1, accent: true },
      { id: 'home', label: '↖', u: 1, accent: true },
      { id: 'pgup', label: '⇞', u: 1, accent: true }
    ]
  },
  {
    row: 2,
    keys: [
      { id: 'fwd-del', label: '⌦', u: 1, accent: true },
      { id: 'end', label: '↘', u: 1, accent: true },
      { id: 'pgdn', label: '⇟', u: 1, accent: true }
    ]
  },
  {
    row: 4,
    keys: [{ id: 'arrow-up', label: '▲', u: 1, accent: true, colOffsetU: 1 }]
  },
  {
    row: 5,
    keys: [
      { id: 'arrow-left', label: '◀', u: 1, accent: true },
      { id: 'arrow-down', label: '▼', u: 1, accent: true },
      { id: 'arrow-right', label: '▶', u: 1, accent: true }
    ]
  }
];

const NUMPAD_ROWS: { row: number; keys: RawKey[] }[] = [
  {
    row: 0,
    keys: [
      { id: 'f16', label: 'F16', u: 1, hUnits: 0.64 },
      { id: 'f17', label: 'F17', u: 1, hUnits: 0.64 },
      { id: 'f18', label: 'F18', u: 1, hUnits: 0.64 },
      { id: 'f19', label: 'F19', u: 1, hUnits: 0.64 }
    ]
  },
  {
    row: 1,
    keys: [
      { id: 'num-clear', label: 'clear', u: 1, accent: true },
      { id: 'num-eq', label: '=', u: 1, accent: true },
      { id: 'num-div', label: '/', u: 1, accent: true },
      { id: 'num-mul', label: '*', u: 1, accent: true }
    ]
  },
  {
    row: 2,
    keys: [
      { id: 'num-7', label: '7', u: 1 },
      { id: 'num-8', label: '8', u: 1 },
      { id: 'num-9', label: '9', u: 1 },
      { id: 'num-sub', label: '-', u: 1, accent: true }
    ]
  },
  {
    row: 3,
    keys: [
      { id: 'num-4', label: '4', u: 1 },
      { id: 'num-5', label: '5', u: 1 },
      { id: 'num-6', label: '6', u: 1 },
      { id: 'num-add', label: '+', u: 1, accent: true }
    ]
  },
  {
    row: 4,
    keys: [
      { id: 'num-1', label: '1', u: 1 },
      { id: 'num-2', label: '2', u: 1 },
      { id: 'num-3', label: '3', u: 1 },
      { id: 'num-enter', label: 'enter', u: 1, hUnits: 2.0, accent: true, rowSpanCenter: 4.5 }
    ]
  },
  {
    row: 5,
    keys: [
      { id: 'num-0', label: '0', u: 2 },
      { id: 'num-dot', label: '.', u: 1 }
    ]
  }
];

function rowZ(rowIdx: number): number {
  const { rowPitch } = MAGIC_KB_SPEC;
  // Compact top Function row (row 0) sits closer to row 1 while keeping clean gap
  const rowOffsets = [-2.35, -1.48, -0.50, 0.48, 1.46, 2.44];
  return rowOffsets[rowIdx] * rowPitch;
}

export function buildMagicKeyboardLayout(): MagicKeyDef[] {
  const { unitPitch, rowPitch, keyGap, totalUnitsX } = MAGIC_KB_SPEC;
  const startX = -(totalUnitsX * unitPitch) / 2;

  const emitZone = (
    zone: KeyboardZone,
    zoneStartU: number,
    rows: { row: number; keys: RawKey[] }[]
  ): MagicKeyDef[] => {
    const out: MagicKeyDef[] = [];
    for (const r of rows) {
      let cursorU = zoneStartU;
      for (const k of r.keys) {
        if (k.colOffsetU) {
          cursorU += k.colOffsetU;
        }
        const width = k.u * unitPitch - keyGap;
        const hUnits = k.hUnits ?? 1.0;
        const depth =
          hUnits > 1.5
            ? rowZ(5) - rowZ(4) + rowPitch - keyGap
            : hUnits * rowPitch - keyGap;

        const x = startX + (cursorU + k.u * 0.5) * unitPitch;
        const z =
          k.rowSpanCenter !== undefined
            ? (rowZ(4) + rowZ(5)) * 0.5
            : rowZ(r.row);

        out.push({
          id: k.id,
          label: k.label,
          secondaryLabel: k.secondaryLabel,
          zone,
          row: r.row,
          x,
          z,
          width,
          depth,
          accent: Boolean(k.accent),
          align: k.align ?? 'center'
        });

        cursorU += k.u;
      }
    }
    return out;
  };

  return [
    ...emitZone('main', 0, MAIN_ROWS),
    ...emitZone('nav', 15.0, NAV_ROWS),
    ...emitZone('numpad', 18.5, NUMPAD_ROWS)
  ];
}

export const MAGIC_KEYBOARD_KEYS: MagicKeyDef[] = buildMagicKeyboardLayout();
