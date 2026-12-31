import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  MASTER_LAB_ASSETS,
  filterMasterAssets,
  getMasterInventoryStats,
} from '../../components/labs/masterAssetInventory';

describe('MASTER SCIENTIFIC LAB ASSET INVENTORY', () => {
  it('covers all 6 subjects with unique asset IDs', () => {
    const stats = getMasterInventoryStats();
    assert.ok(stats.totalAssets >= 20);
    assert.ok(stats.bySubject.physics >= 1);
    assert.ok(stats.bySubject.chemistry >= 1);
    assert.ok(stats.bySubject.biology >= 1);
    assert.ok(stats.bySubject.electronics >= 1);
    assert.ok(stats.bySubject.robotics >= 1);
    assert.ok(stats.bySubject.coding >= 1);

    const ids = MASTER_LAB_ASSETS.map((a) => a.id);
    assert.equal(new Set(ids).size, ids.length, 'Asset IDs must be unique');
  });

  it('filters assets by subject and search query accurately', () => {
    const chem = filterMasterAssets('', 'chemistry');
    assert.ok(chem.length >= 4);
    assert.ok(chem.every((a) => a.subject === 'chemistry'));

    const micro = filterMasterAssets('microscope', 'all');
    assert.equal(micro.length, 1);
    assert.equal(micro[0].id, 'bio-microscope');
  });

  it('honestly tracks 0 bundled GLB files and ready SVG vector assets', () => {
    const stats = getMasterInventoryStats();
    assert.equal(stats.bundledGlbCount, 0);
    assert.equal(stats.readySvgCount, stats.totalAssets);
  });
});
