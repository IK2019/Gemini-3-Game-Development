
export enum Direction {
  UP = 'UP',
  DOWN = 'DOWN',
  LEFT = 'LEFT',
  RIGHT = 'RIGHT',
  NONE = 'NONE'
}

export enum TileType {
  EMPTY = 0,
  WALL = 1,
  DOT = 2,
  POWER_PELLET = 3,
  GHOST_HOUSE = 4,
}

export interface Position {
  x: number;
  y: number;
}

export interface Entity {
  pos: Position;
  dir: Direction;
  nextDir: Direction;
  speed: number;
}

export enum GhostState {
  SCATTER = 'SCATTER',
  CHASE = 'CHASE',
  FRIGHTENED = 'FRIGHTENED',
  EATEN = 'EATEN' // Returning to house
}

export interface Ghost extends Entity {
  id: number;
  color: string;
  state: GhostState;
  scaredColor: string;
}

export interface GameState {
  score: number;
  lives: number;
  level: number;
  status: 'IDLE' | 'PLAYING' | 'PAUSED' | 'GAME_OVER' | 'WON' | 'DYING';
}
