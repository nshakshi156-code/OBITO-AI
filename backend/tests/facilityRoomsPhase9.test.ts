import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { FACILITY_ROOM_LIST, FACILITY_ROOMS } from '../../components/labs/facilityRooms';
import { CENTRAL_ASSET_REGISTRY } from '../../components/labs/masterAssetRegistry';

describe('PHASE 9: Kamui Virtual Science Facility Blueprints', () => {
  it('defines all 6 distinct lab interior environments', () => {
    assert.equal(FACILITY_ROOM_LIST.length, 6);
    assert.ok(FACILITY_ROOMS.physics);
    assert.ok(FACILITY_ROOMS.chemistry);
    assert.ok(FACILITY_ROOMS.biology);
    assert.ok(FACILITY_ROOMS.electronics);
    assert.ok(FACILITY_ROOMS.robotics);
    assert.ok(FACILITY_ROOMS.coding);
  });

  it('links every hotspot to a real asset ID in CENTRAL_ASSET_REGISTRY', () => {
    const validIds = new Set(CENTRAL_ASSET_REGISTRY.map((a) => a.id));
    for (const room of FACILITY_ROOM_LIST) {
      assert.ok(room.hotspots.length >= 3, `${room.id} must have >= 3 hotspots`);
      for (const hs of room.hotspots) {
        assert.ok(validIds.has(hs.assetId), `Missing assetId ${hs.assetId} in ${room.id}`);
      }
    }
  });
});
