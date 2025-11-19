
import { TileType } from './types';
import { Direction } from './types';

export const TILE_SIZE = 24; // Base pixel size of a tile
export const GAME_SPEED = 60; // FPS target

// 1: Wall, 0: Empty, 2: Dot, 3: Power, 4: Ghost House
// 19 Columns x 22 Rows
export const INITIAL_MAP: number[][] = [
  [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1],
  [1,2,2,2,2,2,2,2,2,1,2,2,2,2,2,2,2,2,1],
  [1,3,1,1,2,1,1,1,2,1,2,1,1,1,2,1,1,3,1],
  [1,2,1,1,2,1,1,1,2,1,2,1,1,1,2,1,1,2,1],
  [1,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,1],
  [1,2,1,1,2,1,2,1,1,1,1,1,2,1,2,1,1,2,1],
  [1,2,2,2,2,1,2,2,2,1,2,2,2,1,2,2,2,2,1],
  [1,1,1,1,2,1,1,1,0,1,0,1,1,1,2,1,1,1,1],
  [0,0,0,1,2,1,0,0,0,0,0,0,0,1,2,1,0,0,0],
  [1,1,1,1,2,1,0,1,1,4,1,1,0,1,2,1,1,1,1],
  [0,2,2,2,2,0,0,1,4,4,4,1,0,0,2,2,2,2,0], // Tunnel row (Index 10)
  [1,1,1,1,2,1,0,1,1,1,1,1,0,1,2,1,1,1,1],
  [0,0,0,1,2,1,0,0,0,0,0,0,0,1,2,1,0,0,0],
  [1,1,1,1,2,1,2,1,1,1,1,1,2,1,2,1,1,1,1],
  [1,2,2,2,2,2,2,2,2,1,2,2,2,2,2,2,2,2,1],
  [1,2,1,1,2,1,1,1,2,1,2,1,1,1,2,1,1,2,1],
  [1,3,2,1,2,2,2,2,2,0,2,2,2,2,2,1,2,3,1],
  [1,1,2,1,2,1,2,1,1,1,1,1,2,1,2,1,2,1,1],
  [1,2,2,2,2,1,2,2,2,1,2,2,2,1,2,2,2,2,1],
  [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1],
];

export const PACMAN_START = { x: 9, y: 16 };

// Center of the map is roughly (9, 10)
// House is (8,10), (9,10), (10,10)
// Gate is (9,9)
// Outside gate is (9,8)

export const COLORS = {
  WALL: '#1e3a8a', // Blue-900
  WALL_INNER: '#3b82f6', // Blue-500
  DOT: '#fbbf24', // Amber-400
  POWER_DOT: '#f87171', // Red-400
  PACMAN: '#fbbf24', // Yellow-400
  BG: '#000000',
};

export const GHOST_CONFIGS = [
  { id: 0, color: '#ef4444', scaredColor: '#3b82f6', startOffset: { x: 0, y: -2 }, initDir: Direction.LEFT }, // Blinky - Starts Outside (9, 8)
  { id: 1, color: '#f472b6', scaredColor: '#3b82f6', startOffset: { x: -1, y: 0 }, initDir: Direction.UP },   // Pinky - Inside Left
  { id: 2, color: '#06b6d4', scaredColor: '#3b82f6', startOffset: { x: 1, y: 0 }, initDir: Direction.UP },    // Inky - Inside Right
  { id: 3, color: '#f97316', scaredColor: '#3b82f6', startOffset: { x: 0, y: 0 }, initDir: Direction.UP },    // Clyde - Inside Center
];
