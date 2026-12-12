import * as THREE from 'three';
import {
  BOOKSHELF_DIMS,
  COVER_ATLAS_GRID,
  LIBRARY_BOOK_SPINES,
  LIBRARY_SHELF_BAYS,
  SPINE_ATLAS_GRID,
  getAtlasUVRect
} from './libraryBookshelfSpec';
import { LibraryBookshelfTextures } from './textures';

export interface BuildLibraryBookshelfParams {
  lightWoodTextures: {
    map: THREE.Texture;
    normalMap: THREE.Texture;
    roughnessMap: THREE.Texture;
  };
  libraryTextures: LibraryBookshelfTextures;
  bookPagesMap: THREE.Texture;
  paperNormalMap: THREE.Texture;
  bookClothNormalMap: THREE.Texture;
  contactShadowMap: THREE.Texture;
  roseGoldMat: THREE.Material;
  creamNotebookMat: THREE.Material;
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T;
  trackMat: <T extends THREE.Material>(m: T) => T;
  addShadowMesh: (
    parent: THREE.Object3D,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    opts?: { cast?: boolean; receive?: boolean }
  ) => THREE.Mesh;
  addContactShadow: (
    parent: THREE.Object3D,
    x: number,
    y: number,
    z: number,
    w: number,
    d: number,
    opacity?: number
  ) => THREE.Mesh;
}

/**
 * Remaps BoxGeometry UVs so horizontal wood boards have grain running along X/Z
 * and vertical stiles have grain running along Y, scaled naturally in world meters.
 */
function applyBoxWoodUVs(geo: THREE.BoxGeometry, w: number, h: number, d: number, verticalGrain: boolean) {
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  const norm = geo.attributes.normal as THREE.BufferAttribute;
  const pos = geo.attributes.position as THREE.BufferAttribute;
  if (!uv || !norm || !pos) return;

  const grainScale = 0.65;
  for (let i = 0; i < uv.count; i++) {
    const px = pos.getX(i);
    const py = pos.getY(i);
    const pz = pos.getZ(i);
    const nx = Math.abs(norm.getX(i));
    const ny = Math.abs(norm.getY(i));

    let u = 0;
    let v = 0;
    if (ny > 0.5) {
      // Top / Bottom face
      u = (px + w * 0.5) / grainScale;
      v = (pz + d * 0.5) / grainScale;
    } else if (nx > 0.5) {
      // Left / Right side face
      u = verticalGrain ? (pz + d * 0.5) / grainScale : (pz + d * 0.5) / grainScale;
      v = (py + h * 0.5) / grainScale;
    } else {
      // Front / Back face
      if (verticalGrain) {
        u = (px + w * 0.5) / grainScale;
        v = (py + h * 0.5) / grainScale;
      } else {
        u = (px + w * 0.5) / grainScale;
        v = (py + h * 0.5) / grainScale;
      }
    }
    uv.setXY(i, u, v);
  }
  uv.needsUpdate = true;
}

/**
 * Remaps CylinderGeometry curved arc UVs into a specific spine atlas slot.
 */
function applyAtlasSpineUVs(
  geo: THREE.CylinderGeometry,
  spineIndex: number,
  orientation: 'upright' | 'horizontal'
) {
  const { u0, u1, v0, v1 } = getAtlasUVRect(
    spineIndex,
    SPINE_ATLAS_GRID.cols,
    SPINE_ATLAS_GRID.rows,
    0.0025,
    0.004
  );
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  if (!uv) return;

  for (let i = 0; i < uv.count; i++) {
    const uCyl = uv.getX(i);
    const vCyl = uv.getY(i);
    if (orientation === 'upright') {
      const uOut = u0 + (1 - vCyl) * (u1 - u0);
      const vOut = v0 + uCyl * (v1 - v0);
      uv.setXY(i, uOut, vOut);
    } else {
      const uOut = u0 + vCyl * (u1 - u0);
      const vOut = v1 - uCyl * (v1 - v0);
      uv.setXY(i, uOut, vOut);
    }
  }
  uv.needsUpdate = true;
}

/**
 * Remaps top plane UVs into a hardcover atlas slot for top books in horizontal stacks.
 */
function applyAtlasCoverUVs(geo: THREE.PlaneGeometry, coverIndex: number) {
  const { u0, u1, v0, v1 } = getAtlasUVRect(
    coverIndex,
    COVER_ATLAS_GRID.cols,
    COVER_ATLAS_GRID.rows,
    0.003,
    0.004
  );
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  if (!uv) return;

  for (let i = 0; i < uv.count; i++) {
    const u = uv.getX(i);
    const v = uv.getY(i);
    uv.setXY(i, u0 + u * (u1 - u0), v0 + v * (v1 - v0));
  }
  uv.needsUpdate = true;
}

export function buildLibraryBookshelf(params: BuildLibraryBookshelfParams): THREE.Group {
  const {
    lightWoodTextures,
    libraryTextures,
    bookPagesMap,
    paperNormalMap,
    bookClothNormalMap,
    contactShadowMap,
    roseGoldMat,
    creamNotebookMat,
    trackGeo,
    trackMat,
    addShadowMesh,
    addContactShadow
  } = params;

  const {
    worldPos,
    rotY,
    outerWidth,
    outerDepth,
    sidePanelThickness,
    pilasterWidth,
    innerHalfWidth,
    shelfThickness,
    shelfDepth,
    backPanelZ,
    plinthHeight,
    corniceBottomY
  } = BOOKSHELF_DIMS;

  const group = new THREE.Group();
  group.position.set(worldPos.x, worldPos.y, worldPos.z);
  group.rotation.y = rotY;

  // --- Shared PBR Wood & Book Materials ---
  const horizWoodMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#FFFFFF',
      map: lightWoodTextures.map,
      normalMap: lightWoodTextures.normalMap,
      normalScale: new THREE.Vector2(0.62, 0.62),
      roughnessMap: lightWoodTextures.roughnessMap,
      roughness: 0.56,
      metalness: 0.0,
      clearcoat: 0.14,
      clearcoatRoughness: 0.44
    })
  );

  const vertWoodMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#FFFFFF',
      map: libraryTextures.verticalWoodMap,
      normalMap: libraryTextures.verticalWoodNormalMap,
      normalScale: new THREE.Vector2(0.62, 0.62),
      roughnessMap: libraryTextures.verticalWoodRoughnessMap,
      roughness: 0.56,
      metalness: 0.0,
      clearcoat: 0.14,
      clearcoatRoughness: 0.44
    })
  );

  const recessWoodMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#D4B9A3',
      map: lightWoodTextures.map,
      normalMap: lightWoodTextures.normalMap,
      normalScale: new THREE.Vector2(0.35, 0.35),
      roughness: 0.72,
      metalness: 0.0
    })
  );

  const backPanelMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      map: libraryTextures.backPanelMap,
      normalMap: libraryTextures.backPanelNormalMap,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughnessMap: libraryTextures.backPanelRoughnessMap,
      roughness: 0.68,
      metalness: 0.0
    })
  );

  const spineAtlasMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#FFFFFF',
      map: libraryTextures.spineAtlasMap,
      normalMap: bookClothNormalMap,
      normalScale: new THREE.Vector2(0.24, 0.24),
      roughness: 0.80,
      metalness: 0.04,
      sheen: 0.26,
      sheenRoughness: 0.68,
      sheenColor: new THREE.Color('#FFF8F4')
    })
  );

  const coverAtlasMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#FFFFFF',
      map: libraryTextures.coverAtlasMap,
      normalMap: bookClothNormalMap,
      normalScale: new THREE.Vector2(0.24, 0.24),
      roughness: 0.82,
      metalness: 0.03,
      sheen: 0.24,
      sheenRoughness: 0.70,
      sheenColor: new THREE.Color('#FFF8F4')
    })
  );

  const pagesMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#F5ECDF',
      map: bookPagesMap,
      normalMap: paperNormalMap,
      normalScale: new THREE.Vector2(0.22, 0.22),
      roughness: 0.92,
      metalness: 0.0
    })
  );

  const shelfCreaseShadowMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#462C24',
      map: contactShadowMap,
      transparent: true,
      opacity: 0.19,
      depthWrite: false
    })
  );

  // Cache one cloth PBR material per spine color so 65+ books share ~18 materials cleanly
  const clothMatCache = new Map<string, THREE.Material>();
  const getClothMat = (hex: string): THREE.Material => {
    const existing = clothMatCache.get(hex);
    if (existing) return existing;
    const mat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: hex,
        normalMap: bookClothNormalMap,
        normalScale: new THREE.Vector2(0.26, 0.26),
        roughness: 0.84,
        metalness: 0.0,
        sheen: 0.26,
        sheenRoughness: 0.68,
        sheenColor: new THREE.Color('#FFF6F0')
      })
    );
    clothMatCache.set(hex, mat);
    return mat;
  };

  // --- 1. Grounded Floor & Wall Contact Shadows ---
  addContactShadow(group, 0, 0.0014, 0.014, outerWidth + 0.14, outerDepth + 0.16, 0.48);

  // --- 2. Traditional Stepped Plinth / Kickplate Base (y = 0 .. 0.100) ---
  const toeKickH = 0.072;
  const toeKickGeo = trackGeo(new THREE.BoxGeometry(outerWidth - 0.024, toeKickH, outerDepth - 0.034));
  applyBoxWoodUVs(toeKickGeo, outerWidth - 0.024, toeKickH, outerDepth - 0.034, false);
  const toeKick = addShadowMesh(group, toeKickGeo, recessWoodMat);
  toeKick.position.set(0, toeKickH * 0.5, -0.012);

  // Front & side stepped base molding rail
  const baseTrimH = 0.028;
  const baseTrimGeo = trackGeo(new THREE.BoxGeometry(outerWidth + 0.016, baseTrimH, outerDepth + 0.010));
  applyBoxWoodUVs(baseTrimGeo, outerWidth + 0.016, baseTrimH, outerDepth + 0.010, false);
  const baseTrim = addShadowMesh(group, baseTrimGeo, horizWoodMat);
  baseTrim.position.set(0, toeKickH + baseTrimH * 0.5, 0.004);

  // --- 3. Vertical Side Panels & Fluted Front Face-Frame Pilasters ---
  const sideH = corniceBottomY - plinthHeight; // 1.846m
  const sideD = outerDepth - 0.016;
  const sideGeo = trackGeo(new THREE.BoxGeometry(sidePanelThickness, sideH, sideD));
  applyBoxWoodUVs(sideGeo, sidePanelThickness, sideH, sideD, true);

  [-1, 1].forEach((dir) => {
    const sideX = dir * (innerHalfWidth + sidePanelThickness * 0.5);
    const sideMesh = addShadowMesh(group, sideGeo, vertWoodMat);
    sideMesh.position.set(sideX, plinthHeight + sideH * 0.5, -0.004);

    // Traditional proud front pilaster stile with subtle chamfer/flute detail
    const pilasterGeo = trackGeo(new THREE.BoxGeometry(pilasterWidth, sideH, 0.016));
    applyBoxWoodUVs(pilasterGeo, pilasterWidth, sideH, 0.016, true);
    const pilasterX = dir * (outerWidth * 0.5 - pilasterWidth * 0.5 + 0.002);
    const pilaster = addShadowMesh(group, pilasterGeo, vertWoodMat);
    pilaster.position.set(pilasterX, plinthHeight + sideH * 0.5, sideD * 0.5 - 0.002);

    // Subtle vertical flute groove down the center of each front pilaster
    const flute = addShadowMesh(
      group,
      trackGeo(new THREE.BoxGeometry(0.0045, sideH - 0.06, 0.003)),
      recessWoodMat,
      { cast: false, receive: true }
    );
    flute.position.set(pilasterX, plinthHeight + sideH * 0.5, sideD * 0.5 + 0.006);
  });

  // --- 4. Proper Beaded V-Groove Back Panel ---
  const backW = innerHalfWidth * 2 + 0.012;
  const backGeo = trackGeo(new THREE.BoxGeometry(backW, sideH + 0.01, 0.014));
  const backMesh = addShadowMesh(group, backGeo, backPanelMat, { cast: false, receive: true });
  backMesh.position.set(0, plinthHeight + sideH * 0.5, backPanelZ);

  // --- 5. Five Spacious Shelves (Bottom Deck + 4 Interior Shelves) ---
  const shelfW = innerHalfWidth * 2;
  const shelfBoardGeo = trackGeo(new THREE.BoxGeometry(shelfW, shelfThickness, shelfDepth));
  applyBoxWoodUVs(shelfBoardGeo, shelfW, shelfThickness, shelfDepth, false);

  const apronGeo = trackGeo(new THREE.BoxGeometry(shelfW, 0.009, 0.010));
  applyBoxWoodUVs(apronGeo, shelfW, 0.009, 0.010, false);

  LIBRARY_SHELF_BAYS.forEach((bay, idx) => {
    if (idx > 0) {
      const shelfMesh = addShadowMesh(group, shelfBoardGeo, horizWoodMat);
      shelfMesh.position.set(0, bay.shelfTopY - shelfThickness * 0.5, 0.004);

      // Subtle front edge trim molding along shelf lip
      const apron = addShadowMesh(group, apronGeo, horizWoodMat);
      apron.position.set(0, bay.shelfTopY - shelfThickness - 0.003, shelfDepth * 0.5 + 0.003);

      // Soft underside recess shadow right under shelf above previous bay
      const underShadow = new THREE.Mesh(
        trackGeo(new THREE.PlaneGeometry(shelfW - 0.02, shelfDepth - 0.03)),
        shelfCreaseShadowMat
      );
      underShadow.rotation.x = Math.PI / 2;
      underShadow.position.set(0, bay.shelfTopY - shelfThickness - 0.001, 0.002);
      group.add(underShadow);
    } else {
      // Bottom deck top veneer + floor-level shelf surface
      const deckGeo = trackGeo(new THREE.BoxGeometry(shelfW, 0.012, shelfDepth));
      applyBoxWoodUVs(deckGeo, shelfW, 0.012, shelfDepth, false);
      const deck = addShadowMesh(group, deckGeo, horizWoodMat);
      deck.position.set(0, bay.shelfTopY - 0.006, 0.004);
    }

    // Back-corner AO strip along rear of every shelf surface
    const rearAO = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(shelfW - 0.02, 0.11)),
      shelfCreaseShadowMat
    );
    rearAO.rotation.x = -Math.PI / 2;
    rearAO.position.set(0, bay.shelfTopY + 0.0005, backPanelZ + 0.062);
    group.add(rearAO);
  });

  // --- 6. Traditional Stepped Crown Cornice Molding (y = 1.946 .. 2.030) ---
  const topCapH = 0.028;
  const topCapGeo = trackGeo(new THREE.BoxGeometry(outerWidth + 0.010, topCapH, outerDepth + 0.004));
  applyBoxWoodUVs(topCapGeo, outerWidth + 0.010, topCapH, outerDepth + 0.004, false);
  const topCap = addShadowMesh(group, topCapGeo, horizWoodMat);
  topCap.position.set(0, corniceBottomY + topCapH * 0.5, 0.002);

  // Underside shadow inside top bay
  const topBayUnderShadow = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(shelfW - 0.02, shelfDepth - 0.03)),
    shelfCreaseShadowMat
  );
  topBayUnderShadow.rotation.x = Math.PI / 2;
  topBayUnderShadow.position.set(0, corniceBottomY - 0.001, 0.002);
  group.add(topBayUnderShadow);

  const friezeH = 0.030;
  const friezeGeo = trackGeo(new THREE.BoxGeometry(outerWidth + 0.022, friezeH, outerDepth + 0.016));
  applyBoxWoodUVs(friezeGeo, outerWidth + 0.022, friezeH, outerDepth + 0.016, false);
  const frieze = addShadowMesh(group, friezeGeo, horizWoodMat);
  frieze.position.set(0, corniceBottomY + topCapH + friezeH * 0.5, 0.008);

  const crownH = 0.026;
  const crownGeo = trackGeo(new THREE.BoxGeometry(outerWidth + 0.044, crownH, outerDepth + 0.036));
  applyBoxWoodUVs(crownGeo, outerWidth + 0.044, crownH, outerDepth + 0.036, false);
  const crown = addShadowMesh(group, crownGeo, horizWoodMat);
  crown.position.set(0, corniceBottomY + topCapH + friezeH + crownH * 0.5, 0.018);

  // Subtle top dust/crown cap inset
  const topFriezeShadow = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(outerWidth - 0.01, 0.024)),
    shelfCreaseShadowMat
  );
  topFriezeShadow.position.set(0, corniceBottomY + 0.003, outerDepth * 0.5 + 0.005);
  group.add(topFriezeShadow);

  // --- 7. High-Fidelity Multi-Part Books & Subtle Bookends ---
  const boardT = 0.0032;

  const addUprightBook = (
    shelfTopY: number,
    x: number,
    zOffset: number,
    thickness: number,
    height: number,
    depth: number,
    tiltZ: number,
    spineIndex: number,
    hasRaisedBands?: boolean
  ) => {
    const spec = LIBRARY_BOOK_SPINES[spineIndex];
    const coverMat = getClothMat(spec.clothHex);

    const bg = new THREE.Group();
    // Flush rear alignment near back panel with natural fore-edge stagger
    const frontZ = 0.148 + zOffset;
    const tiltLiftY = Math.sin(Math.abs(tiltZ)) * (thickness * 0.5);
    bg.position.set(x, shelfTopY + tiltLiftY, frontZ - depth * 0.5);
    bg.rotation.z = tiltZ;
    group.add(bg);

    // Left & right hardcover boards protruding 3mm past the page block
    const boardGeo = trackGeo(new THREE.BoxGeometry(boardT, height, depth));
    const leftBoard = addShadowMesh(bg, boardGeo, coverMat);
    leftBoard.position.set(-thickness * 0.5 + boardT * 0.5, height * 0.5, 0);

    const rightBoard = addShadowMesh(bg, boardGeo, coverMat);
    rightBoard.position.set(thickness * 0.5 - boardT * 0.5, height * 0.5, 0);

    // Recessed textured paper page block (rotate top/bottom UVs so leaf lines run between covers)
    const pagesGeo = trackGeo(new THREE.BoxGeometry(thickness - boardT * 2, height - 0.007, depth - 0.008));
    const pUv = pagesGeo.attributes.uv as THREE.BufferAttribute;
    const pNorm = pagesGeo.attributes.normal as THREE.BufferAttribute;
    if (pUv && pNorm) {
      for (let i = 0; i < pUv.count; i++) {
        if (Math.abs(pNorm.getY(i)) > 0.5) {
          pUv.setXY(i, pUv.getY(i), pUv.getX(i));
        }
      }
      pUv.needsUpdate = true;
    }
    const pages = addShadowMesh(bg, pagesGeo, pagesMat);
    pages.position.set(0, height * 0.5, -0.002);

    // Curved 3D spine shell mapped directly to high-res spine atlas slot
    const spineGeo = trackGeo(
      new THREE.CylinderGeometry(
        thickness * 0.5,
        thickness * 0.5,
        height,
        10,
        1,
        true,
        -Math.PI * 0.44,
        Math.PI * 0.88
      )
    );
    applyAtlasSpineUVs(spineGeo, spineIndex, 'upright');
    const spineMesh = addShadowMesh(bg, spineGeo, spineAtlasMat);
    spineMesh.scale.set(1, 1, 0.36);
    spineMesh.position.set(0, height * 0.5, depth * 0.5 - 0.0018);

    // Cloth headband & tailband peeking cleanly at top & bottom of spine
    const headbandGeo = trackGeo(new THREE.BoxGeometry(thickness * 0.54, 0.0036, 0.005));
    const headBand = addShadowMesh(bg, headbandGeo, creamNotebookMat, { cast: false, receive: true });
    headBand.position.set(0, height - 0.0045, depth * 0.5 - 0.0035);
    const tailBand = addShadowMesh(bg, headbandGeo, creamNotebookMat, { cast: false, receive: true });
    tailBand.position.set(0, 0.0045, depth * 0.5 - 0.0035);

    // Optional traditional raised spine hubs for heirloom library volumes
    if (hasRaisedBands) {
      const bandGeo = trackGeo(
        new THREE.CylinderGeometry(
          thickness * 0.515,
          thickness * 0.515,
          0.0036,
          10,
          1,
          true,
          -Math.PI * 0.42,
          Math.PI * 0.84
        )
      );
      [0.18, 0.33, 0.71, 0.84].forEach((f) => {
        const band = addShadowMesh(bg, bandGeo, coverMat, { cast: false, receive: true });
        band.scale.set(1, 1, 0.38);
        band.position.set(0, height * f, depth * 0.5 - 0.0014);
      });
    }
  };

  const addFlatStackBook = (
    baseY: number,
    x: number,
    z: number,
    w: number,
    h: number,
    d: number,
    rotY: number,
    spineIndex: number,
    topCoverIndex?: number
  ) => {
    const spec = LIBRARY_BOOK_SPINES[spineIndex];
    const coverMat = getClothMat(spec.clothHex);

    const bg = new THREE.Group();
    bg.position.set(x, baseY + h * 0.5, z);
    bg.rotation.y = rotY;
    group.add(bg);

    // Top & bottom hardcover boards with crisp overhang
    const coverBoardGeo = trackGeo(new THREE.BoxGeometry(w, boardT, d));
    const topBoard = addShadowMesh(bg, coverBoardGeo, coverMat);
    topBoard.position.y = h * 0.5 - boardT * 0.5;
    const botBoard = addShadowMesh(bg, coverBoardGeo, coverMat);
    botBoard.position.y = -h * 0.5 + boardT * 0.5;

    // Optional printed editorial hardcover top face for top book of stack
    if (topCoverIndex !== undefined) {
      const topArtGeo = trackGeo(new THREE.PlaneGeometry(d - 0.004, w - 0.004));
      applyAtlasCoverUVs(topArtGeo, topCoverIndex);
      const topArt = new THREE.Mesh(topArtGeo, coverAtlasMat);
      topArt.rotation.x = -Math.PI / 2;
      topArt.rotation.z = Math.PI / 2;
      topArt.position.y = h * 0.5 + 0.0003;
      bg.add(topArt);
    }

    // Recessed textured paper page block visible along fore-edge & sides
    const pagesGeo = trackGeo(new THREE.BoxGeometry(w - 0.007, h - boardT * 2, d - 0.009));
    const pages = addShadowMesh(bg, pagesGeo, pagesMat);
    pages.position.z = -0.0025;

    // Curved 3D spine facing forward (+Z toward the room) with crisp horizontal spine typography
    const spineGeo = trackGeo(
      new THREE.CylinderGeometry(
        h * 0.5,
        h * 0.5,
        w,
        10,
        1,
        true,
        -Math.PI * 0.44,
        Math.PI * 0.88
      )
    );
    applyAtlasSpineUVs(spineGeo, spineIndex, 'horizontal');
    const spineMesh = addShadowMesh(bg, spineGeo, spineAtlasMat);
    spineMesh.rotation.z = -Math.PI / 2;
    spineMesh.scale.set(1, 1, 0.38);
    spineMesh.position.set(0, 0, d * 0.5 - 0.0018);

    // Left & right cloth headbands visible at spine ends
    const endBandGeo = trackGeo(new THREE.BoxGeometry(0.004, h * 0.56, 0.005));
    [-1, 1].forEach((dir) => {
      const eb = addShadowMesh(bg, endBandGeo, creamNotebookMat, { cast: false, receive: true });
      eb.position.set(dir * (w * 0.5 - 0.0045), 0, d * 0.5 - 0.0035);
    });
  };

  const addArchBookend = (shelfTopY: number, x: number, z: number, faceDir: -1 | 1) => {
    const bg = new THREE.Group();
    bg.position.set(x, shelfTopY, z);
    group.add(bg);

    const foot = addShadowMesh(bg, trackGeo(new THREE.BoxGeometry(0.048, 0.0032, 0.082)), roseGoldMat);
    foot.position.set(faceDir * 0.022, 0.0016, 0);

    const arch = addShadowMesh(
      bg,
      trackGeo(new THREE.TorusGeometry(0.036, 0.0042, 10, 22, Math.PI)),
      roseGoldMat
    );
    arch.rotation.y = Math.PI / 2;
    arch.position.set(0, 0.038, 0);
  };

  // Populate all 5 bays cleanly from curated spec
  LIBRARY_SHELF_BAYS.forEach((bay) => {
    // Soft shelf contact shadow beneath each contiguous upright row
    let rowMinX = Infinity;
    let rowMaxX = -Infinity;
    const flushUprightShadow = () => {
      if (rowMinX < rowMaxX) {
        const cx = (rowMinX + rowMaxX) * 0.5;
        const w = rowMaxX - rowMinX + 0.036;
        addContactShadow(group, cx, bay.shelfTopY + 0.0008, 0.036, w, 0.23, 0.34);
      }
      rowMinX = Infinity;
      rowMaxX = -Infinity;
    };

    bay.entries.forEach((entry) => {
      if (entry.kind === 'upright') {
        rowMinX = Math.min(rowMinX, entry.x - entry.thickness * 0.5);
        rowMaxX = Math.max(rowMaxX, entry.x + entry.thickness * 0.5);
        addUprightBook(
          bay.shelfTopY,
          entry.x,
          entry.zOffset,
          entry.thickness,
          entry.height,
          entry.depth,
          entry.tiltZ,
          entry.spineIndex,
          entry.hasRaisedBands
        );
      } else if (entry.kind === 'stack') {
        flushUprightShadow();
        addContactShadow(group, entry.x, bay.shelfTopY + 0.0008, entry.z, 0.25, 0.20, 0.36);
        let curY = bay.shelfTopY;
        entry.books.forEach((b) => {
          addFlatStackBook(
            curY,
            entry.x + b.offsetX,
            entry.z + b.offsetZ,
            b.w,
            b.h,
            b.d,
            b.rotY,
            b.spineIndex,
            b.topCoverIndex
          );
          curY += b.h;
        });
      } else {
        flushUprightShadow();
        addArchBookend(bay.shelfTopY, entry.x, entry.z, entry.faceDir);
      }
    });
    flushUprightShadow();
  });

  return group;
}
