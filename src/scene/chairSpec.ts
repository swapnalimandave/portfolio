export const CHAIR_SPEC = {
  /** World placement in front of the desk, naturally angled toward the keyboard & monitor */
  positionX: 0.48,
  /** Exact top surface height of the woven area rug (0.014m) so casters never clip */
  positionY: 0.014,
  positionZ: 0.45,
  /** Positive Y rotation turns local -Z (chair front) toward the desk center (-X, -Z) */
  rotationY: 0.46,

  /** Compact 5-star swivel base & twin-wheel hooded casters grounded cleanly on rug */
  baseRadius: 0.256,
  hubTopY: 0.128,
  hubBottomY: 0.072,
  wheelRadius: 0.025,
  wheelWidth: 0.0115,
  wheelPairOffset: 0.0125,

  /** White central height-adjustment pneumatic gas lift */
  gasLiftOuterRadius: 0.028,
  gasLiftInnerRadius: 0.019,
  underSeatMechY: 0.402,

  /** Thick, plush, circular cushioned blush-pink seat & contoured white under-seat shell */
  seatRadius: 0.228,
  seatThickness: 0.088,
  seatCenterY: 0.458,

  /** Medium-height rounded blush-pink upholstered backrest + sculpted white rear cover */
  backrestWidth: 0.418,
  backrestHeight: 0.348,
  backrestThickness: 0.072,
  backrestBottomY: 0.534,
  backrestCenterZ: 0.194,
  backrestTiltRad: -0.09,

  /** Symmetrical white armrests with circular pivot joints & plush pink padded tops */
  armSideX: 0.246,
  armJointY: 0.448,
  armJointZ: 0.036,
  armTopY: 0.626,
  armPadLength: 0.212,
  armPadWidth: 0.068,
  armPadThickness: 0.028
} as const;

export function getChairTotalHeight(): number {
  return CHAIR_SPEC.backrestBottomY + CHAIR_SPEC.backrestHeight;
}

export function getCasterGroundClearance(): number {
  return CHAIR_SPEC.wheelRadius - CHAIR_SPEC.wheelRadius;
}

export function getSeatTopY(): number {
  return CHAIR_SPEC.seatCenterY + CHAIR_SPEC.seatThickness * 0.5;
}

export function getChairFacingVector(): { x: number; z: number } {
  // Local front is -Z; rotating by rotationY around +Y gives (-sin(ry), -cos(ry))
  return {
    x: -Math.sin(CHAIR_SPEC.rotationY),
    z: -Math.cos(CHAIR_SPEC.rotationY)
  };
}
