
import React, { useEffect, useRef, useState, useCallback } from 'react';
import { INITIAL_MAP, TILE_SIZE, COLORS, PACMAN_START, GHOST_CONFIGS } from '../constants';
import { Direction, TileType, Ghost, GhostState, GameState } from '../types';
import Dpad from './Dpad';
import { Play, RotateCcw, Trophy, Skull, Zap } from 'lucide-react';

// --- Constants & Helpers ---

const PACMAN_BASE_SPEED = 4; 
const GHOST_BASE_SPEED = 3.8; // Slightly slower than Pacman (Level 1 standard)
const FPS = 60;

// Deep copy map helper
const cloneMap = (map: number[][]) => map.map(row => [...row]);

const getOppositeDir = (dir: Direction) => {
  switch (dir) {
    case Direction.UP: return Direction.DOWN;
    case Direction.DOWN: return Direction.UP;
    case Direction.LEFT: return Direction.RIGHT;
    case Direction.RIGHT: return Direction.LEFT;
    default: return Direction.NONE;
  }
};

const PacManGame: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const requestRef = useRef<number>();
  
  // --- Game Configuration ---

  // Mode Timer Configuration (Frames at 60fps)
  // Level 1 Pattern: Scatter 7s, Chase 20s, Scatter 7s, Chase 20s...
  const WAVES = [
    { mode: GhostState.SCATTER, duration: 7 * FPS },
    { mode: GhostState.CHASE, duration: 20 * FPS },
    { mode: GhostState.SCATTER, duration: 7 * FPS },
    { mode: GhostState.CHASE, duration: 20 * FPS },
    { mode: GhostState.SCATTER, duration: 5 * FPS },
    { mode: GhostState.CHASE, duration: 20 * FPS },
    { mode: GhostState.SCATTER, duration: 5 * FPS },
    { mode: GhostState.CHASE, duration: -1 } // Indefinite
  ];

  // --- State & Refs ---

  const [gameState, setGameState] = useState<GameState>({
    score: 0,
    lives: 3,
    level: 1,
    status: 'IDLE'
  });

  const stateRef = useRef(gameState); // Ref to access state inside loop without deps
  useEffect(() => { stateRef.current = gameState; }, [gameState]);

  // Logic Refs
  const frameCountRef = useRef(0);
  const scoreRef = useRef(0);
  const dotsRemainingRef = useRef(0);
  const ghostComboMultiplierRef = useRef(1); // 1 -> 2 -> 4 -> 8 (200 * x)

  // Wave Management
  const waveTimerRef = useRef(0);
  const waveIndexRef = useRef(0);
  const globalModeRef = useRef<GhostState>(GhostState.SCATTER);

  // Entities
  const pacmanRef = useRef({
    x: PACMAN_START.x * TILE_SIZE + TILE_SIZE / 2, 
    y: PACMAN_START.y * TILE_SIZE + TILE_SIZE / 2,
    dir: Direction.NONE,
    nextDir: Direction.NONE,
    speed: PACMAN_BASE_SPEED,
    poweredUpTime: 0,
  });

  const ghostsRef = useRef<Ghost[]>([]);
  const mapRef = useRef<number[][]>(cloneMap(INITIAL_MAP));

  // --- Initialization ---

  const countDots = (currentMap: number[][]) => {
    let count = 0;
    currentMap.forEach(row => row.forEach(t => {
      if (t === TileType.DOT || t === TileType.POWER_PELLET) count++;
    }));
    return count;
  };

  const initGhosts = (mode: GhostState) => {
    return GHOST_CONFIGS.map(g => ({
      ...g,
      pos: { 
        x: (9 + g.startOffset.x) * TILE_SIZE + TILE_SIZE/2, 
        y: (10 + g.startOffset.y) * TILE_SIZE + TILE_SIZE/2 
      },
      dir: g.initDir, 
      nextDir: Direction.NONE,
      speed: GHOST_BASE_SPEED,
      // Blinky (0) starts outside, others inside
      state: g.id === 0 ? mode : GhostState.EATEN, 
      inHouse: g.id !== 0 
    }));
  };

  const resetLevel = (fullReset: boolean) => {
    pacmanRef.current = {
      x: PACMAN_START.x * TILE_SIZE + TILE_SIZE / 2, 
      y: PACMAN_START.y * TILE_SIZE + TILE_SIZE / 2,
      dir: Direction.NONE,
      nextDir: Direction.NONE,
      speed: PACMAN_BASE_SPEED,
      poweredUpTime: 0,
    };

    waveTimerRef.current = 0;
    waveIndexRef.current = 0;
    globalModeRef.current = GhostState.SCATTER;
    frameCountRef.current = 0;
    ghostComboMultiplierRef.current = 1;

    ghostsRef.current = initGhosts(GhostState.SCATTER);

    if (fullReset) {
      mapRef.current = cloneMap(INITIAL_MAP);
      scoreRef.current = 0;
      dotsRemainingRef.current = countDots(mapRef.current);
      setGameState({ score: 0, lives: 3, level: 1, status: 'PLAYING' });
    } else {
      setGameState(prev => ({ ...prev, status: 'PLAYING' }));
    }
  };

  // --- Physics Engine ---

  const getGridPos = (x: number, y: number) => {
    return {
      c: Math.floor(x / TILE_SIZE),
      r: Math.floor(y / TILE_SIZE)
    };
  };

  const isWall = (c: number, r: number) => {
    const rows = mapRef.current.length;
    const cols = mapRef.current[0].length;
    // Tunnel Handling
    if (c < 0 || c >= cols) return false; 
    if (r < 0 || r >= rows) return true;
    return mapRef.current[r][c] === TileType.WALL;
  };

  const isHouse = (c: number, r: number) => {
    if (r < 0 || r >= mapRef.current.length) return false;
    if (c < 0 || c >= mapRef.current[0].length) return false;
    return mapRef.current[r][c] === TileType.GHOST_HOUSE;
  };

  const getTileCenter = (c: number, r: number) => ({
    x: c * TILE_SIZE + TILE_SIZE / 2,
    y: r * TILE_SIZE + TILE_SIZE / 2
  });

  // --- Pacman Update ---

  const updatePacman = () => {
    const p = pacmanRef.current;
    const { c, r } = getGridPos(p.x, p.y);
    const center = getTileCenter(c, r);
    const dist = Math.sqrt((p.x - center.x)**2 + (p.y - center.y)**2);
    const atCenter = dist <= p.speed;

    // 1. Handle Turns
    if (p.nextDir !== Direction.NONE) {
      // 1a. Reverse
      if (p.nextDir === getOppositeDir(p.dir)) {
        p.dir = p.nextDir;
        p.nextDir = Direction.NONE;
      }
      // 1b. Corner Turn (only at center)
      else if (atCenter) {
        let checkC = c; let checkR = r;
        if (p.nextDir === Direction.UP) checkR--;
        if (p.nextDir === Direction.DOWN) checkR++;
        if (p.nextDir === Direction.LEFT) checkC--;
        if (p.nextDir === Direction.RIGHT) checkC++;

        if (!isWall(checkC, checkR) && !isHouse(checkC, checkR)) {
          p.x = center.x; // Snap
          p.y = center.y;
          p.dir = p.nextDir;
          p.nextDir = Direction.NONE;
        }
      }
    }

    // 2. Calculate Movement
    let dx = 0; let dy = 0;
    if (p.dir === Direction.UP) dy = -p.speed;
    if (p.dir === Direction.DOWN) dy = p.speed;
    if (p.dir === Direction.LEFT) dx = -p.speed;
    if (p.dir === Direction.RIGHT) dx = p.speed;

    // 3. Wall Collision (Stop if hitting wall)
    if (atCenter) {
      let nextC = c; let nextR = r;
      if (p.dir === Direction.UP) nextR--;
      if (p.dir === Direction.DOWN) nextR++;
      if (p.dir === Direction.LEFT) nextC--;
      if (p.dir === Direction.RIGHT) nextC++;
      
      // Tunnel Check: if out of bounds, allow movement
      const isTunnel = nextC < 0 || nextC >= mapRef.current[0].length;

      if (!isTunnel && (isWall(nextC, nextR) || isHouse(nextC, nextR))) {
        p.x = center.x;
        p.y = center.y;
        return; // Stop
      }
    }

    // 4. Apply
    p.x += dx;
    p.y += dy;

    // 5. Warp Tunnel
    const mapWidth = mapRef.current[0].length * TILE_SIZE;
    if (p.x < -TILE_SIZE/2) p.x = mapWidth + TILE_SIZE/2;
    if (p.x > mapWidth + TILE_SIZE/2) p.x = -TILE_SIZE/2;
  };

  // --- Ghost AI ---

  const getGhostTarget = (g: Ghost) => {
    const p = pacmanRef.current;
    const blinky = ghostsRef.current[0];

    // 1. Dead -> House
    if (g.state === GhostState.EATEN) {
      return { x: 9 * TILE_SIZE + TILE_SIZE/2, y: 10 * TILE_SIZE + TILE_SIZE/2 };
    }

    // 2. Scatter -> Corner
    if (g.state === GhostState.SCATTER) {
      const w = mapRef.current[0].length * TILE_SIZE;
      const h = mapRef.current.length * TILE_SIZE;
      if (g.id === 0) return { x: w - TILE_SIZE*2, y: -TILE_SIZE*2 }; // Top Right (Blinky)
      if (g.id === 1) return { x: TILE_SIZE*2, y: -TILE_SIZE*2 }; // Top Left (Pinky)
      if (g.id === 2) return { x: w - TILE_SIZE*2, y: h + TILE_SIZE*2 }; // Bottom Right (Inky)
      if (g.id === 3) return { x: TILE_SIZE*2, y: h + TILE_SIZE*2 }; // Bottom Left (Clyde)
    }

    // 3. Chase -> Personality
    // Blinky: Direct
    if (g.id === 0) return { x: p.x, y: p.y };

    // Pinky: 4 Ahead
    if (g.id === 1) {
      let tx = p.x; let ty = p.y;
      if (p.dir === Direction.UP) ty -= 4 * TILE_SIZE;
      if (p.dir === Direction.DOWN) ty += 4 * TILE_SIZE;
      if (p.dir === Direction.LEFT) tx -= 4 * TILE_SIZE;
      if (p.dir === Direction.RIGHT) tx += 4 * TILE_SIZE;
      return { x: tx, y: ty };
    }

    // Inky: Vector
    if (g.id === 2) {
      let tx = p.x; let ty = p.y;
      if (p.dir === Direction.UP) ty -= 2 * TILE_SIZE;
      if (p.dir === Direction.DOWN) ty += 2 * TILE_SIZE;
      if (p.dir === Direction.LEFT) tx -= 2 * TILE_SIZE;
      if (p.dir === Direction.RIGHT) tx += 2 * TILE_SIZE;
      
      const vx = (tx - blinky.pos.x) * 2;
      const vy = (ty - blinky.pos.y) * 2;
      return { x: blinky.pos.x + vx, y: blinky.pos.y + vy };
    }

    // Clyde: Shy
    if (g.id === 3) {
      const dist = Math.sqrt((g.pos.x - p.x)**2 + (g.pos.y - p.y)**2);
      if (dist > 8 * TILE_SIZE) return { x: p.x, y: p.y };
      return { x: 0, y: mapRef.current.length * TILE_SIZE }; // Scatter target
    }

    return { x: p.x, y: p.y };
  };

  const updateGhost = (g: any) => {
    // --- House Exit Logic ---
    if (g.inHouse) {
      // Simple stagger: Blinky (0), Pinky (0), Inky (200), Clyde (400) frames
      const releaseTime = g.id * 200; 
      if (frameCountRef.current > releaseTime) {
        const targetX = 9 * TILE_SIZE + TILE_SIZE/2;
        const targetY = 8 * TILE_SIZE + TILE_SIZE/2; // Outside gate
        
        // Move towards center X
        if (Math.abs(g.pos.x - targetX) > 2) {
          g.pos.x += g.pos.x < targetX ? 1 : -1;
        } else {
          g.pos.x = targetX;
          // Move up out of house
          if (g.pos.y > targetY) {
            g.pos.y -= 1;
          } else {
            g.inHouse = false; // Released!
            g.dir = Direction.LEFT; // Always turn left out of house
            g.state = globalModeRef.current; // Sync state
          }
        }
      }
      return;
    }

    // --- Calculate Current Speed ---
    let currentSpeed = g.speed;
    
    // 1. Tunnel Slowdown (Row 10)
    const { c, r } = getGridPos(g.pos.x, g.pos.y);
    if (r === 10 && (c <= 2 || c >= 16)) {
      currentSpeed *= 0.5; 
    }
    // 2. Frightened Slowdown
    else if (g.state === GhostState.FRIGHTENED) {
      currentSpeed *= 0.6;
    }
    // 3. Elroy (Blinky only)
    else if (g.id === 0 && g.state === GhostState.CHASE && dotsRemainingRef.current < 20) {
      currentSpeed *= 1.05; 
    }
    
    if (g.state === GhostState.EATEN) currentSpeed = 6; // Fast return

    // --- Movement Logic ---

    const center = getTileCenter(c, r);
    const distSq = (g.pos.x - center.x)**2 + (g.pos.y - center.y)**2;
    const atCenter = distSq <= (currentSpeed * currentSpeed);

    if (atCenter) {
      // Snap to center to ensure clean turns
      g.pos.x = center.x;
      g.pos.y = center.y;

      // Identify possible directions
      const opts = [Direction.UP, Direction.DOWN, Direction.LEFT, Direction.RIGHT];
      const validDirs = opts.filter(d => {
        // 1. Cannot reverse (unless Eaten or Frightened logic allows, usually standard movement forbids it)
        if (d === getOppositeDir(g.dir)) return false;

        // 2. Wall check
        let nc = c; let nr = r;
        if (d === Direction.UP) nr--;
        if (d === Direction.DOWN) nr++;
        if (d === Direction.LEFT) nc--;
        if (d === Direction.RIGHT) nc++;
        
        // Allow movement in tunnel (out of bounds is valid for move, handled by wrap)
        const isTunnel = nc < 0 || nc >= mapRef.current[0].length;
        if (isTunnel) return true;

        if (isWall(nc, nr)) return false;
        
        // Cannot enter house unless Eaten
        if (isHouse(nc, nr) && g.state !== GhostState.EATEN) return false;

        return true;
      });

      // If stuck (dead end), reverse is allowed
      if (validDirs.length === 0) {
         g.dir = getOppositeDir(g.dir);
      } else {
         // Choose best direction
         if (g.state === GhostState.FRIGHTENED) {
           // Random choice
           g.dir = validDirs[Math.floor(Math.random() * validDirs.length)];
         } else {
           // Target choice
           const target = getGhostTarget(g);
           let bestDir = validDirs[0];
           let minDist = Infinity;

           validDirs.forEach(d => {
             let nc = c; let nr = r;
             if (d === Direction.UP) nr--;
             if (d === Direction.DOWN) nr++;
             if (d === Direction.LEFT) nc--;
             if (d === Direction.RIGHT) nc++;
             
             const tx = nc * TILE_SIZE + TILE_SIZE/2;
             const ty = nr * TILE_SIZE + TILE_SIZE/2;
             const dist = (tx - target.x)**2 + (ty - target.y)**2;
             
             if (dist < minDist) {
               minDist = dist;
               bestDir = d;
             }
           });
           g.dir = bestDir;
         }
      }
    }

    // Apply Velocity
    if (g.dir === Direction.UP) g.pos.y -= currentSpeed;
    if (g.dir === Direction.DOWN) g.pos.y += currentSpeed;
    if (g.dir === Direction.LEFT) g.pos.x -= currentSpeed;
    if (g.dir === Direction.RIGHT) g.pos.x += currentSpeed;

    // Warp
    const w = mapRef.current[0].length * TILE_SIZE;
    if (g.pos.x < -TILE_SIZE/2) g.pos.x = w + TILE_SIZE/2;
    if (g.pos.x > w + TILE_SIZE/2) g.pos.x = -TILE_SIZE/2;

    // Eaten Revival
    if (g.state === GhostState.EATEN) {
      const hx = 9 * TILE_SIZE + TILE_SIZE/2;
      const hy = 10 * TILE_SIZE + TILE_SIZE/2;
      if (Math.abs(g.pos.x - hx) < 5 && Math.abs(g.pos.y - hy) < 5) {
        g.state = globalModeRef.current; // Revive
        g.dir = Direction.UP; // Exit logic will takeover or just start moving up
        g.inHouse = true; // Let house logic re-release them (optional, simpler to just push them out)
        // For instant re-join:
        g.inHouse = false;
        g.dir = Direction.LEFT;
      }
    }
  };

  // --- Game Loop ---

  const handleCollisions = () => {
    const p = pacmanRef.current;
    const { c, r } = getGridPos(p.x, p.y);
    
    // Dot Eating
    const tile = mapRef.current[r][c];
    if (tile === TileType.DOT) {
      mapRef.current[r][c] = TileType.EMPTY;
      scoreRef.current += 10;
      dotsRemainingRef.current--;
    } else if (tile === TileType.POWER_PELLET) {
      mapRef.current[r][c] = TileType.EMPTY;
      scoreRef.current += 50;
      dotsRemainingRef.current--;
      p.poweredUpTime = 600; // 10 seconds
      ghostComboMultiplierRef.current = 1; // Reset combo

      // Frighten Ghosts
      ghostsRef.current.forEach(g => {
        if (g.state !== GhostState.EATEN && !g.inHouse) {
          g.state = GhostState.FRIGHTENED;
          g.dir = getOppositeDir(g.dir); // Forced Reversal on mode change
        }
      });
    }

    // Win Condition
    if (dotsRemainingRef.current === 0) {
      setGameState(prev => ({ ...prev, status: 'WON' }));
    }

    // Ghost Collision
    // Use simple radius check
    ghostsRef.current.forEach(g => {
      const dx = p.x - g.pos.x;
      const dy = p.y - g.pos.y;
      const dist = Math.sqrt(dx*dx + dy*dy);
      
      if (dist < TILE_SIZE * 0.6) { // Hitbox
        if (g.state === GhostState.FRIGHTENED) {
          // Eat Ghost
          g.state = GhostState.EATEN;
          scoreRef.current += 200 * ghostComboMultiplierRef.current;
          ghostComboMultiplierRef.current *= 2; // Increase combo
        } else if (g.state === GhostState.CHASE || g.state === GhostState.SCATTER) {
          // Die
          handleDeath();
        }
      }
    });
  };

  const handleDeath = () => {
    setGameState(prev => ({ ...prev, status: 'DYING' }));
    
    // Pause briefly then reset positions
    setTimeout(() => {
      if (stateRef.current.lives > 1) {
        setGameState(prev => ({ ...prev, lives: prev.lives - 1, status: 'PLAYING' }));
        
        // Reset Positions
        pacmanRef.current.x = PACMAN_START.x * TILE_SIZE + TILE_SIZE/2;
        pacmanRef.current.y = PACMAN_START.y * TILE_SIZE + TILE_SIZE/2;
        pacmanRef.current.dir = Direction.NONE;
        pacmanRef.current.nextDir = Direction.NONE;
        pacmanRef.current.poweredUpTime = 0;

        // Reset Ghosts (keep map)
        ghostsRef.current = initGhosts(globalModeRef.current);
        // Wait a beat before moving?
        // Handled by 'status: PLAYING' which immediately runs loop, but Dpad inputs need user action
        
      } else {
        setGameState(prev => ({ ...prev, lives: 0, status: 'GAME_OVER' }));
      }
    }, 1500);
  };

  const gameLoop = useCallback(() => {
    if (stateRef.current.status === 'PLAYING') {
      frameCountRef.current++;

      // Mode Switching (Wave Logic)
      if (pacmanRef.current.poweredUpTime > 0) {
        pacmanRef.current.poweredUpTime--;
        if (pacmanRef.current.poweredUpTime === 0) {
          // Powerup ended, revert ghosts
          ghostsRef.current.forEach(g => {
            if (g.state === GhostState.FRIGHTENED) {
              g.state = globalModeRef.current;
              // Strictly, they don't reverse here in arcade, but often cloned that way
            }
          });
          ghostComboMultiplierRef.current = 1;
        }
      } else {
        // Normal Wave Timer
        const currentWave = WAVES[waveIndexRef.current];
        if (currentWave && currentWave.duration !== -1) {
          waveTimerRef.current++;
          if (waveTimerRef.current >= currentWave.duration) {
            // Next Wave
            waveTimerRef.current = 0;
            waveIndexRef.current = Math.min(waveIndexRef.current + 1, WAVES.length - 1);
            const nextWave = WAVES[waveIndexRef.current];
            
            globalModeRef.current = nextWave.mode;
            
            // Reverse Ghosts on Mode Switch (Arcade Rule)
            ghostsRef.current.forEach(g => {
              if (g.state !== GhostState.EATEN && !g.inHouse && g.state !== GhostState.FRIGHTENED) {
                g.state = nextWave.mode;
                g.dir = getOppositeDir(g.dir);
              }
            });
          }
        }
      }

      // Updates
      updatePacman();
      ghostsRef.current.forEach(g => updateGhost(g));
      handleCollisions();

      // Sync Score UI
      if (scoreRef.current !== stateRef.current.score) {
         setGameState(prev => ({ ...prev, score: scoreRef.current }));
      }
    }

    // Render
    const ctx = canvasRef.current?.getContext('2d');
    if (ctx) render(ctx);

    requestRef.current = requestAnimationFrame(gameLoop);
  }, []);

  useEffect(() => {
    requestRef.current = requestAnimationFrame(gameLoop);
    return () => cancelAnimationFrame(requestRef.current!);
  }, [gameLoop]);

  // --- Rendering ---

  const render = (ctx: CanvasRenderingContext2D) => {
    // Clear
    ctx.fillStyle = COLORS.BG;
    ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);

    // Map
    mapRef.current.forEach((row, r) => {
      row.forEach((tile, c) => {
        const x = c * TILE_SIZE;
        const y = r * TILE_SIZE;
        
        if (tile === TileType.WALL) {
          ctx.fillStyle = COLORS.WALL;
          ctx.shadowBlur = 10;
          ctx.shadowColor = COLORS.WALL;
          ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
          ctx.shadowBlur = 0;
          ctx.fillStyle = '#000'; // Hollow effect
          ctx.fillRect(x + 4, y + 4, TILE_SIZE - 8, TILE_SIZE - 8);
        } else if (tile === TileType.DOT) {
          ctx.fillStyle = COLORS.DOT;
          ctx.beginPath();
          ctx.arc(x + TILE_SIZE/2, y + TILE_SIZE/2, 3, 0, Math.PI*2);
          ctx.fill();
        } else if (tile === TileType.POWER_PELLET) {
          if (Math.floor(Date.now() / 150) % 2 === 0) {
            ctx.fillStyle = COLORS.POWER_DOT;
            ctx.shadowBlur = 5;
            ctx.shadowColor = COLORS.POWER_DOT;
            ctx.beginPath();
            ctx.arc(x + TILE_SIZE/2, y + TILE_SIZE/2, 7, 0, Math.PI*2);
            ctx.fill();
            ctx.shadowBlur = 0;
          }
        } else if (tile === TileType.GHOST_HOUSE && r === 9 && c === 9) {
            // Gate
            ctx.fillStyle = '#ffb6c1';
            ctx.fillRect(x, y + TILE_SIZE - 2, TILE_SIZE, 2);
        }
      });
    });

    // Ghosts
    if (stateRef.current.status !== 'DYING') {
      ghostsRef.current.forEach(g => {
        const x = g.pos.x;
        const y = g.pos.y;
        
        let color = g.color;
        if (g.state === GhostState.FRIGHTENED) color = g.scaredColor;
        if (g.state === GhostState.EATEN) color = 'transparent'; // Eyes only

        ctx.fillStyle = color;
        
        // Ghost Body
        if (g.state !== GhostState.EATEN) {
            ctx.beginPath();
            ctx.arc(x, y - 2, 10, Math.PI, 0);
            ctx.lineTo(x + 10, y + 10);
            const wiggle = Math.sin(Date.now() / 80) * 2;
            ctx.lineTo(x + 5, y + 5 + wiggle);
            ctx.lineTo(x, y + 10);
            ctx.lineTo(x - 5, y + 5 - wiggle);
            ctx.lineTo(x - 10, y + 10);
            ctx.lineTo(x - 10, y - 2);
            ctx.fill();
        }

        // Eyes
        const lookX = g.dir === Direction.LEFT ? -2 : g.dir === Direction.RIGHT ? 2 : 0;
        const lookY = g.dir === Direction.UP ? -2 : g.dir === Direction.DOWN ? 2 : 0;
        
        ctx.fillStyle = 'white';
        ctx.beginPath();
        ctx.arc(x - 4 + lookX, y - 4 + lookY, 4, 0, Math.PI*2);
        ctx.arc(x + 4 + lookX, y - 4 + lookY, 4, 0, Math.PI*2);
        ctx.fill();
        ctx.fillStyle = '#0000AA';
        ctx.beginPath();
        ctx.arc(x - 4 + lookX*1.5, y - 4 + lookY*1.5, 2, 0, Math.PI*2);
        ctx.arc(x + 4 + lookX*1.5, y - 4 + lookY*1.5, 2, 0, Math.PI*2);
        ctx.fill();
      });
    }

    // Pacman
    const p = pacmanRef.current;
    if (stateRef.current.status === 'DYING') {
       // Death Animation
       ctx.fillStyle = COLORS.PACMAN;
       const phase = (Date.now() % 1000) / 1000; // Simple scaling for now
       ctx.beginPath();
       ctx.arc(p.x, p.y, Math.max(0, 10 - (frameCountRef.current % 60)/2), 0, Math.PI*2);
       ctx.fill();
    } else {
       ctx.save();
       ctx.translate(p.x, p.y);
       let angle = 0;
       if (p.dir === Direction.UP) angle = -Math.PI/2;
       if (p.dir === Direction.DOWN) angle = Math.PI/2;
       if (p.dir === Direction.LEFT) angle = Math.PI;
       ctx.rotate(angle);
       const mouth = Math.abs(Math.sin(Date.now() / 100)) * 0.25 * Math.PI;
       ctx.fillStyle = COLORS.PACMAN;
       ctx.shadowBlur = 10;
       ctx.shadowColor = COLORS.PACMAN;
       ctx.beginPath();
       ctx.arc(0, 0, 11, mouth, Math.PI * 2 - mouth);
       ctx.lineTo(0, 0);
       ctx.fill();
       ctx.restore();
    }
  };

  // --- Input ---
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (stateRef.current.status !== 'PLAYING') return;
      const keyMap: {[key: string]: Direction} = {
        'ArrowUp': Direction.UP,
        'ArrowDown': Direction.DOWN,
        'ArrowLeft': Direction.LEFT,
        'ArrowRight': Direction.RIGHT,
        'w': Direction.UP,
        's': Direction.DOWN,
        'a': Direction.LEFT,
        'd': Direction.RIGHT,
      };
      if (keyMap[e.key]) {
        e.preventDefault();
        pacmanRef.current.nextDir = keyMap[e.key];
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, []);

  // --- UI ---
  return (
    <div className="flex flex-col items-center justify-center w-full max-w-3xl mx-auto p-4">
      
      {/* HUD */}
      <div className="flex justify-between items-center w-full mb-4 px-6 py-4 bg-gray-900/80 rounded-2xl border border-blue-800/50 backdrop-blur-md shadow-xl">
         <div className="flex flex-col">
             <span className="text-[10px] text-blue-400 uppercase tracking-widest font-bold mb-1">Score</span>
             <span className="text-3xl font-black text-white tabular-nums drop-shadow-[0_0_10px_rgba(255,255,255,0.5)]">
               {gameState.score}
             </span>
         </div>

         {/* Mode Indicator (Debug/Visual) */}
         <div className="hidden md:flex flex-col items-center">
             <span className="text-[10px] text-gray-500 uppercase tracking-widest">Status</span>
             <span className={`text-sm font-bold ${pacmanRef.current.poweredUpTime > 0 ? 'text-blue-400 animate-pulse' : globalModeRef.current === GhostState.CHASE ? 'text-red-500' : 'text-green-500'}`}>
                {pacmanRef.current.poweredUpTime > 0 ? 'POWER!' : globalModeRef.current}
             </span>
         </div>

         <div className="flex flex-col items-end">
             <span className="text-[10px] text-blue-400 uppercase tracking-widest font-bold mb-1">Lives</span>
             <div className="flex gap-2">
                 {Array.from({length: Math.max(0, gameState.lives)}).map((_, i) => (
                     <div key={i} className="w-6 h-6 rounded-full bg-yellow-400 shadow-[0_0_10px_rgba(250,204,21,0.6)] border-2 border-black" 
                          style={{ clipPath: 'polygon(100% 0%, 100% 100%, 50% 50%, 0% 100%, 0% 0%)' }}/>
                 ))}
             </div>
         </div>
      </div>

      {/* Game Container */}
      <div className="relative p-1 bg-gradient-to-b from-blue-900 to-gray-900 rounded-lg shadow-2xl border-4 border-blue-950">
        <canvas
          ref={canvasRef}
          width={INITIAL_MAP[0].length * TILE_SIZE}
          height={INITIAL_MAP.length * TILE_SIZE}
          className="block bg-black rounded shadow-inner"
        />
        
        {/* Overlays */}
        {gameState.status === 'IDLE' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/80 backdrop-blur-sm z-20">
                <h1 className="text-5xl md:text-6xl font-black text-transparent bg-clip-text bg-gradient-to-b from-yellow-300 to-yellow-600 mb-4 drop-shadow-sm tracking-tighter text-center italic">
                  NEON<br/>CHASE
                </h1>
                <div className="flex gap-2 mb-8">
                  <div className="w-3 h-3 rounded-full bg-red-500 animate-bounce" style={{animationDelay: '0ms'}}/>
                  <div className="w-3 h-3 rounded-full bg-pink-500 animate-bounce" style={{animationDelay: '100ms'}}/>
                  <div className="w-3 h-3 rounded-full bg-cyan-500 animate-bounce" style={{animationDelay: '200ms'}}/>
                  <div className="w-3 h-3 rounded-full bg-orange-500 animate-bounce" style={{animationDelay: '300ms'}}/>
                </div>
                <button onClick={() => resetLevel(true)} className="group relative px-8 py-4 bg-blue-600 hover:bg-blue-500 text-white font-black rounded-full transition-all transform hover:scale-105 hover:shadow-[0_0_30px_rgba(37,99,235,0.6)] overflow-hidden">
                    <span className="relative z-10 flex items-center gap-3"><Play fill="currentColor" /> INSERT COIN</span>
                </button>
            </div>
        )}

        {gameState.status === 'GAME_OVER' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/90 backdrop-blur-md z-20 animation-fade-in">
                <Skull size={64} className="text-red-600 mb-4 animate-pulse" />
                <h2 className="text-5xl font-black text-red-600 mb-2 tracking-tighter">GAME OVER</h2>
                <p className="text-gray-400 mb-8">FINAL SCORE: <span className="text-white font-bold">{gameState.score}</span></p>
                <button onClick={() => resetLevel(true)} className="flex items-center gap-2 px-8 py-3 bg-white text-black font-bold rounded-full hover:bg-gray-200 transition-transform hover:scale-105">
                    <RotateCcw size={20} /> TRY AGAIN
                </button>
            </div>
        )}

        {gameState.status === 'WON' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/90 backdrop-blur-md z-20">
                <Trophy size={80} className="text-yellow-400 mb-6 animate-bounce" />
                <h2 className="text-5xl font-black text-yellow-400 mb-2">YOU WIN!</h2>
                <p className="text-blue-300 mb-8 text-lg">All dots collected!</p>
                <button onClick={() => resetLevel(true)} className="flex items-center gap-2 px-8 py-3 bg-green-600 text-white font-bold rounded-full hover:bg-green-500 shadow-lg hover:shadow-green-500/50 transition-all">
                    <Play size={20} fill="currentColor" /> NEXT LEVEL
                </button>
            </div>
        )}
      </div>

      {/* Mobile Controls */}
      <div className="lg:hidden mt-6">
          <Dpad onDirectionChange={(d) => {
              if (gameState.status === 'PLAYING') pacmanRef.current.nextDir = d;
          }} />
      </div>
      
      <div className="hidden lg:block mt-4 text-gray-500 text-xs font-mono">
        ARROWS / WASD to Move • P to Pause
      </div>

    </div>
  );
};

export default PacManGame;
