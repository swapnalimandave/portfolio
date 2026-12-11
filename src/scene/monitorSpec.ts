export const MONITOR_SPEC = {
  /** World anchor on desk surface */
  deskX: 0,
  deskY: 0.76,
  deskZ: -0.58,

  /** Monitor head center offset above desk surface & ergonomic tilt */
  headOffsetY: 0.375,
  headTiltX: -0.045,

  /** Refined 24-inch iMac-inspired overall display housing dimensions (smaller & slimmer) */
  bodyWidth: 0.859,
  bodyHeight: 0.5705,
  cornerRadius: 0.0155,
  edgeDepth: 0.0115,
  rearCrownDepth: 0.0065,

  /** Slim upper glass bezels & pastel aluminum lower chin */
  sideBezel: 0.0135,
  topBezel: 0.0145,
  chinHeight: 0.056,

  /** Exact 1040:625 active screen plane & matching CSS3D scale */
  screenWidth: 0.832,
  screenHeight: 0.500,
  screenCenterY: 0.02075,
  screenZ: 0.0048,
  glassZ: 0.00555,
  css3dScale: 0.0008,

  /** Sleek metallic L-stand geometry */
  standFootWidth: 0.215,
  standFootDepth: 0.152,
  standFootThickness: 0.0042,
  standNeckWidthBase: 0.094,
  standNeckWidthTop: 0.074,
  standNeckThickness: 0.0072,
  hingeLocalY: -0.062
} as const;

/**
 * Evaluates the smooth curved rear housing Z-coordinate inside monitorHead local space
 * for a given (x, y) point on the back of the display.
 * Front edge lip sits at +0.0058; slim side rail ends at -edgeDepth; center crowns smoothly
 * out to -(edgeDepth + rearCrownDepth).
 */
export function evalMonitorRearZ(x: number, y: number): number {
  const hw = MONITOR_SPEC.bodyWidth * 0.5;
  const hh = MONITOR_SPEC.bodyHeight * 0.5;
  const nx = Math.min(1, Math.abs(x) / hw);
  const ny = Math.min(1, Math.abs(y) / hh);
  const radial = Math.min(1, Math.pow(Math.pow(nx, 2.4) + Math.pow(ny, 2.4), 1 / 2.4));
  const dome = Math.pow(Math.max(0, 1 - Math.pow(radial, 2.15)), 0.72);
  return -MONITOR_SPEC.edgeDepth - MONITOR_SPEC.rearCrownDepth * dome;
}

export function getMonitorClearanceAboveDesk(): number {
  return MONITOR_SPEC.headOffsetY - MONITOR_SPEC.bodyHeight * 0.5;
}
