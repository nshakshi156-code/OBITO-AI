import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  CENTRAL_ASSET_REGISTRY,
  filterRegistry,
  getRegistryStats,
} from '../../components/labs/masterAssetRegistry';

describe('MASTER INVENTORY EXPANSION PART 2', () => {
  it('registers 32 unique assets across all 6 subjects', () => {
    const stats = getRegistryStats();
    assert.equal(stats.totalAssets, 32);
    assert.equal(stats.expansionCount, 12);
    assert.equal(stats.bundledGlbCount, 0);

    const ids = CENTRAL_ASSET_REGISTRY.map((a) => a.id);
    assert.equal(new Set(ids).size, ids.length);
  });

  it('filters accurately by subject, category, and experiment query', () => {
    const elecInstr = filterRegistry('', 'electronics', 'instrument');
    assert.equal(elecInstr.length, 2);
    assert.ok(elecInstr.some((a) => a.id === 'elec-oscilloscope'));

    const wave = filterRegistry('v = fλ', 'physics', 'all');
    assert.equal(wave.length, 1);
    assert.equal(wave[0].id, 'phy-wave-generator');
  });

  it('tracks simulation implementation status honestly', () => {
    const stats = getRegistryStats();
    assert.equal(stats.simReadyCount, stats.totalAssets);
  });
});
