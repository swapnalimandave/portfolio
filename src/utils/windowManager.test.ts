import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DesktopBounds,
  closeWindow,
  focusWindow,
  getTopVisibleWindowId,
  minimizeWindow,
  moveWindow,
  openWindow,
  reconcileWindowsToBounds,
  resizeWindow,
  toggleDockApp,
  toggleMaximizeWindow
} from './windowManager';

const BOUNDS: DesktopBounds = {
  width: 1040,
  height: 640,
  topBarHeight: 30,
  dockReservedHeight: 74
};

test('window manager opens multiple windows and manages z-index focus', () => {
  let windows = openWindow([], 'about', BOUNDS);
  windows = openWindow(windows, 'projects', BOUNDS);
  assert.equal(windows.length, 2);
  assert.equal(getTopVisibleWindowId(windows), 'projects');

  windows = focusWindow(windows, 'about');
  assert.equal(getTopVisibleWindowId(windows), 'about');
});

test('window manager supports minimize, dock restore, maximize, drag, resize, and close', () => {
  let windows = openWindow([], 'calculator', BOUNDS);
  windows = minimizeWindow(windows, 'calculator');
  assert.equal(windows[0].isMinimized, true);
  assert.equal(getTopVisibleWindowId(windows), null);

  windows = toggleDockApp(windows, 'calculator', BOUNDS);
  assert.equal(windows[0].isMinimized, false);
  assert.equal(getTopVisibleWindowId(windows), 'calculator');

  windows = moveWindow(windows, 'calculator', 300, 10, BOUNDS);
  assert.equal(windows[0].x, 300);
  assert.ok(windows[0].y >= BOUNDS.topBarHeight + 4);

  windows = resizeWindow(windows, 'calculator', 50, 50, BOUNDS);
  assert.equal(windows[0].width, windows[0].minWidth);
  assert.equal(windows[0].height, windows[0].minHeight);

  windows = toggleMaximizeWindow(windows, 'calculator');
  assert.equal(windows[0].isMaximized, true);

  windows = closeWindow(windows, 'calculator');
  assert.equal(windows.length, 0);
});

test('reconcileWindowsToBounds keeps wide desktop windows inside mobile screen', () => {
  const desktopWins = openWindow([], 'projects', BOUNDS);
  const mobileBounds: DesktopBounds = {
    width: 390,
    height: 780,
    topBarHeight: 32,
    dockReservedHeight: 68
  };
  const reconciled = reconcileWindowsToBounds(desktopWins, mobileBounds);
  assert.ok(reconciled[0].width <= mobileBounds.width - 16);
  assert.ok(reconciled[0].x >= 8);
  assert.ok(reconciled[0].x + reconciled[0].width <= mobileBounds.width);
});
