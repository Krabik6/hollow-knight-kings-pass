import Phaser from 'phaser';

export interface LevelData {
  map: Phaser.Tilemaps.Tilemap;
  terrain: Phaser.Tilemaps.TilemapLayer;
  spikes: Phaser.Tilemaps.TilemapLayer;
  objects: Phaser.Types.Tilemaps.TiledObject[];
  widthPx: number;
  heightPx: number;
}

export function buildLevel(scene: Phaser.Scene): LevelData {
  const map = scene.make.tilemap({ key: 'kings-pass' });
  const tiles = map.addTilesetImage('cave', 'cave-tiles')!;
  const terrain = map.createLayer('terrain', tiles)!;
  const spikes = map.createLayer('spikes', tiles)!;
  // terrain gids: mask 1-16 in each of the 3 variant rows (offset 20 apart)
  terrain.setCollisionBetween(1, 16);
  terrain.setCollisionBetween(21, 36);
  terrain.setCollisionBetween(41, 56);
  spikes.setCollisionBetween(17, 17); // for overlap detection only
  const objects = map.getObjectLayer('objects')!.objects;
  return { map, terrain, spikes, objects,
    widthPx: map.widthInPixels, heightPx: map.heightInPixels };
}
