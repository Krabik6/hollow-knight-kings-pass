import type Phaser from 'phaser';

/** Full run reset: geo, shade, charm, walls, collapse, caches — a fresh level. */
export function resetRun(registry: Phaser.Data.DataManager) {
  registry.set('geoState', undefined);
  registry.set('shadePos', null);
  registry.set('hasFury', false);
  registry.set('charmTaken', false);
  registry.set('brokenWalls', []);
  registry.set('floorCollapsed', false);
  registry.set('beamFloorBroken', false);
  registry.set('takenCaches', []);
  registry.set('cocoonsBroken', []);
}
