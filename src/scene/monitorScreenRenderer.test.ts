import test from 'node:test';
import assert from 'node:assert/strict';
import { openWindow } from '../utils/windowManager';
import {
  MONITOR_TEX_HEIGHT,
  MONITOR_TEX_WIDTH,
  renderBlushScreenToCanvas
} from './monitorScreenRenderer';

function createMockCanvas() {
  const calls: string[] = [];
  const ctx = {
    save() {},
    restore() {},
    scale() {},
    translate() {},
    rotate() {},
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    lineCap: 'round',
    lineJoin: 'round',
    font: '',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    shadowColor: '',
    shadowBlur: 0,
    shadowOffsetY: 0,
    createLinearGradient() {
      return { addColorStop() {} };
    },
    fillRect() {},
    beginPath() {},
    closePath() {},
    roundRect() {},
    fill() {},
    stroke() {},
    clip() {},
    moveTo() {},
    lineTo() {},
    quadraticCurveTo() {},
    bezierCurveTo() {},
    arc() {},
    drawImage() {},
    measureText(text: string) {
      return { width: text.length * 7 };
    },
    fillText(text: string) {
      calls.push(text);
    }
  };
  return {
    canvas: {
      width: MONITOR_TEX_WIDTH,
      height: MONITOR_TEX_HEIGHT,
      getContext: () => ctx
    } as unknown as HTMLCanvasElement,
    calls
  };
}

test('renderBlushScreenToCanvas renders BlushOS chrome, desktop icons, and active window state consistently', () => {
  const bounds = { width: 1040, height: 625, topBarHeight: 30, dockReservedHeight: 68 };
  const windows = openWindow(openWindow([], 'about', bounds), 'projects', bounds);
  const { canvas, calls } = createMockCanvas();

  renderBlushScreenToCanvas(canvas, {
    windows,
    bounds,
    cameraMode: 'orbit',
    now: new Date('2026-12-11T12:30:00')
  });

  assert.ok(calls.includes('BlushOS'));
  assert.ok(calls.includes('About'));
  assert.ok(calls.includes('Projects'));
  assert.ok(calls.includes('Skills'));
  assert.ok(calls.includes('Calculator'));
  assert.ok(calls.includes('Resume'));
  assert.ok(calls.includes('Contact'));
  assert.ok(calls.includes('LinkedIn'));
  assert.ok(calls.includes('GitHub'));
  assert.ok(calls.includes('Zoom Screen'));
});
