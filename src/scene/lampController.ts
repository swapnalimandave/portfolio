export interface LampLightingSample {
  spotIntensity: number;
  fillPointIntensity: number;
  bulbEmissiveIntensity: number;
  reflectorEmissiveIntensity: number;
  indicatorEmissiveIntensity: number;
  switchTiltRad: number;
}

export interface LampTransitionResult {
  mix: number;
  settled: boolean;
}

export const LAMP_COLOR_HEX = '#FFBA6B'; // Warm ~2850K desk illumination
export const LAMP_BULB_EMISSIVE_HEX = '#FFBA68';
export const LAMP_INDICATOR_ON_HEX = '#FFD38E';
export const LAMP_INDICATOR_OFF_HEX = '#7D5F6A';

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));

/**
 * Computes physically balanced lighting intensities, emissive glows, and toggle
 * lever angle from continuous [0..1] lampOnMix and [0..1] sleepMix values.
 */
export function computeLampLighting(lampOnMix: number, sleepMix: number): LampLightingSample {
  const on = clamp01(lampOnMix);
  const sleep = clamp01(sleepMix);

  return {
    spotIntensity: on * lerp(2.75, 5.4, sleep),
    fillPointIntensity: on * lerp(0.42, 0.92, sleep),
    bulbEmissiveIntensity: on * lerp(2.2, 3.5, sleep),
    reflectorEmissiveIntensity: on * lerp(0.28, 0.58, sleep),
    indicatorEmissiveIntensity: lerp(0.02, 1.35, on),
    // Physical toggle rocker tilts forward (+0.30 rad) when ON, back (-0.30 rad) when OFF
    switchTiltRad: lerp(-0.30, 0.30, on)
  };
}

/**
 * Smoothly damps lampOnMix toward targetOn (1 or 0) over frame delta seconds
 * so ON/OFF transitions never snap abruptly.
 */
export function stepLampTransition(
  currentMix: number,
  targetOn: boolean,
  dtSeconds: number
): LampTransitionResult {
  const target = targetOn ? 1 : 0;
  const clampedDt = Math.max(0.001, Math.min(0.08, dtSeconds));
  const alpha = 1 - Math.exp(-8.5 * clampedDt);
  const next = currentMix + (target - currentMix) * alpha;

  if (Math.abs(target - next) < 0.008) {
    return { mix: target, settled: true };
  }
  return { mix: next, settled: false };
}

export function formatLampTooltip(isOn: boolean): string {
  return isOn ? 'Desk Lamp (ON) · Click to turn off' : 'Desk Lamp (OFF) · Click to turn on';
}
