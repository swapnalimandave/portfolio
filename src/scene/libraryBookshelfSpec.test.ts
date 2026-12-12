import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BOOKSHELF_DIMS,
  COVER_ATLAS_GRID,
  LIBRARY_BOOK_SPINES,
  LIBRARY_COVER_SPECS,
  LIBRARY_SHELF_BAYS,
  SPINE_ATLAS_GRID,
  getAtlasUVRect
} from './libraryBookshelfSpec';

test('bookshelf sits against right-side wall in rightmost corner without colliding with existing objects', () => {
  const { worldPos, outerWidth, outerDepth, outerHeight } = BOOKSHELF_DIMS;
  const minX = worldPos.x - outerDepth - 0.025; // includes crown cornice overhang
  const maxX = worldPos.x;
  const minZ = worldPos.z - outerWidth * 0.5 - 0.022;
  const maxZ = worldPos.z + outerWidth * 0.5 + 0.022;

  assert.equal(worldPos.y, 0, 'Bookshelf rests flush on room floor');
  assert.ok(maxX <= 2.45 && maxX >= 2.44, 'Bookshelf back sits flush against right wall (x=2.45)');
  assert.ok(minX > 1.48, 'Bookshelf clears rug (maxX=1.48) and pegboard (maxX=1.47)');
  assert.ok(minX > 0.98, 'Bookshelf clears desk (maxX=0.98)');
  assert.ok(minZ > -0.875, 'Bookshelf clears back wall trim');
  assert.ok(maxZ < 0.60, 'Bookshelf stays naturally tucked in the rightmost corner');
  assert.ok(outerHeight >= 1.9 && outerHeight <= 2.2, 'Bookshelf has tall library proportions');
});

test('all 5 shelf bays fit upright books and horizontal stacks cleanly without overlaps or clipping', () => {
  assert.equal(LIBRARY_SHELF_BAYS.length, 5);

  for (const bay of LIBRARY_SHELF_BAYS) {
    const intervals: { minX: number; maxX: number; label: string }[] = [];

    for (const entry of bay.entries) {
      if (entry.kind === 'upright') {
        assert.ok(
          entry.height < bay.clearHeight - 0.015,
          `Bay ${bay.bayIndex} upright book height (${entry.height}) exceeds clear height (${bay.clearHeight})`
        );
        assert.ok(
          entry.depth <= BOOKSHELF_DIMS.shelfDepth - 0.03,
          `Bay ${bay.bayIndex} upright book depth exceeds shelf`
        );
        assert.ok(
          entry.spineIndex >= 0 && entry.spineIndex < LIBRARY_BOOK_SPINES.length,
          'Valid spine index'
        );
        const tiltExtra = Math.abs(Math.sin(entry.tiltZ)) * entry.height * 0.52;
        const halfSpan = entry.thickness * 0.5 + tiltExtra;
        const minX = entry.x - halfSpan;
        const maxX = entry.x + halfSpan;
        assert.ok(
          minX >= -BOOKSHELF_DIMS.innerHalfWidth + 0.008 && maxX <= BOOKSHELF_DIMS.innerHalfWidth - 0.008,
          `Bay ${bay.bayIndex} book at x=${entry.x} exceeds inner side panel bounds`
        );
        intervals.push({ minX, maxX, label: `upright@${entry.x}` });
      } else if (entry.kind === 'stack') {
        const totalStackH = entry.books.reduce((acc, b) => acc + b.h, 0);
        assert.ok(
          totalStackH < bay.clearHeight - 0.04,
          `Bay ${bay.bayIndex} stack height (${totalStackH}) exceeds clear height (${bay.clearHeight})`
        );
        let minSX = Infinity;
        let maxSX = -Infinity;
        for (const b of entry.books) {
          assert.ok(b.spineIndex >= 0 && b.spineIndex < LIBRARY_BOOK_SPINES.length);
          if (b.topCoverIndex !== undefined) {
            assert.ok(b.topCoverIndex >= 0 && b.topCoverIndex < LIBRARY_COVER_SPECS.length);
          }
          const halfW = (b.w * Math.cos(b.rotY) + b.d * Math.abs(Math.sin(b.rotY))) * 0.5;
          minSX = Math.min(minSX, entry.x + b.offsetX - halfW);
          maxSX = Math.max(maxSX, entry.x + b.offsetX + halfW);
        }
        assert.ok(
          minSX >= -BOOKSHELF_DIMS.innerHalfWidth + 0.01 && maxSX <= BOOKSHELF_DIMS.innerHalfWidth - 0.01,
          `Bay ${bay.bayIndex} stack exceeds inner side panels`
        );
        intervals.push({ minX: minSX, maxX: maxSX, label: `stack@${entry.x}` });
      } else {
        const minX = entry.x - 0.006;
        const maxX = entry.x + 0.006;
        intervals.push({ minX, maxX, label: `bookend@${entry.x}` });
      }
    }

    intervals.sort((a, b) => a.minX - b.minX);
    for (let i = 1; i < intervals.length; i++) {
      assert.ok(
        intervals[i].minX >= intervals[i - 1].maxX - 0.004,
        `Bay ${bay.bayIndex} overlap between ${intervals[i - 1].label} (${intervals[i - 1].maxX.toFixed(3)}) and ${intervals[i].label} (${intervals[i].minX.toFixed(3)})`
      );
    }
  }
});

test('spine and cover atlas UV rectangles map cleanly inside [0, 1]', () => {
  for (let i = 0; i < LIBRARY_BOOK_SPINES.length; i++) {
    const r = getAtlasUVRect(i, SPINE_ATLAS_GRID.cols, SPINE_ATLAS_GRID.rows);
    assert.ok(r.u0 >= 0 && r.u0 < r.u1 && r.u1 <= 1);
    assert.ok(r.v0 >= 0 && r.v0 < r.v1 && r.v1 <= 1);
  }
  for (let i = 0; i < LIBRARY_COVER_SPECS.length; i++) {
    const r = getAtlasUVRect(i, COVER_ATLAS_GRID.cols, COVER_ATLAS_GRID.rows);
    assert.ok(r.u0 >= 0 && r.u0 < r.u1 && r.u1 <= 1);
    assert.ok(r.v0 >= 0 && r.v0 < r.v1 && r.v1 <= 1);
  }
});
