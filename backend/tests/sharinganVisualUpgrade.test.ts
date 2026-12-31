import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  classifyVisualExplanation,
  strokeToPolylinePoints,
} from '../../services/sharingan/visualTutorEngine';

describe('SHARINGAN AI — FINAL VISUAL UPGRADE ENGINE', () => {
  it('selects optimal visual explanation format across subjects', () => {
    assert.equal(classifyVisualExplanation('Explain projectile gravity').format, 'simulation');
    assert.equal(classifyVisualExplanation('Show DNA base pairing inside a cell').format, 'diagram');
    assert.equal(classifyVisualExplanation('Plot quadratic parabola graph').format, 'graph');
    assert.equal(classifyVisualExplanation('Explain Ohm resistor circuit').format, 'flowchart');
    assert.equal(classifyVisualExplanation('Atomic electron shells and pH').format, 'model_viewer');
    assert.equal(classifyVisualExplanation('1947 independence timeline').format, 'timeline');
  });

  it('serializes whiteboard strokes cleanly for SVG polyline rendering', () => {
    const out = strokeToPolylinePoints({
      id: 's1',
      color: '#FF174F',
      points: [
        { x: 10.24, y: 20.51 },
        { x: 35.8, y: 42.19 },
      ],
    });
    assert.equal(out, '10.2,20.5 35.8,42.2');
  });
});
