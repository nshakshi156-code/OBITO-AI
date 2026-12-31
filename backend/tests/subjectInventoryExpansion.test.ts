import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  SUBJECT_INVENTORY_CATALOG,
  filterSubjectInventory,
  getSubjectInventoryStats,
} from '../../components/labs/subjectInventoryCatalog';

describe('OBITO AI — SUBJECT-WISE VIRTUAL LAB INVENTORY EXPANSION (276 ITEMS)', () => {
  it('contains exact subject item counts totaling 276 unique items with zero duplicates', () => {
    const stats = getSubjectInventoryStats();
    assert.equal(stats.bySubject.physics, 58);
    assert.equal(stats.bySubject.chemistry, 48);
    assert.equal(stats.bySubject.biology, 50);
    assert.equal(stats.bySubject.electronics, 50);
    assert.equal(stats.bySubject.robotics, 40);
    assert.equal(stats.bySubject.coding, 30);
    assert.equal(stats.total, 276);
    assert.equal(stats.with3dAssets, 0); // Honest: no bundled GLB/GLTF claims

    const ids = new Set<string>();
    const subjectNames = new Set<string>();
    for (const item of SUBJECT_INVENTORY_CATALOG) {
      assert.equal(ids.has(item.id), false, `Duplicate ID: ${item.id}`);
      ids.add(item.id);

      const key = `${item.subject}::${item.name.toLowerCase()}`;
      assert.equal(subjectNames.has(key), false, `Duplicate item in subject: ${key}`);
      subjectNames.add(key);

      assert.ok(item.availableQty >= 0 && item.availableQty <= item.totalQty);
      assert.ok(item.compatibleExperiments.length >= 1);
    }
  });

  it('filters by subject, category, search term, and sorts cleanly', () => {
    const optics = filterSubjectInventory({ subject: 'physics', category: 'Optics' });
    assert.equal(optics.length, 16);

    const pend = filterSubjectInventory({ search: 'pendulum' });
    assert.ok(pend.some((i) => i.name === 'Simple pendulum'));

    const sorted = filterSubjectInventory({ subject: 'coding', sortBy: 'availability' });
    assert.ok(sorted[0].availableQty >= sorted[sorted.length - 1].availableQty);
  });

  it('excludes hazardous/explosive chemicals from Chemistry inventory', () => {
    const chem = filterSubjectInventory({ subject: 'chemistry' });
    const forbidden = /(sulfuric acid|hydrochloric acid|nitric acid|cyanide|mercury|explosive|peroxide)/i;
    for (const item of chem) {
      assert.equal(forbidden.test(item.name), false, `Unsafe chemistry item found: ${item.name}`);
    }
  });
});
