export const CONFIG = {
  // Canvas / scaling
  LOGICAL_WIDTH: 1280,
  LOGICAL_HEIGHT: 720,
  TARGET_FPS: 60,

  // Fixed timestep: 120 Hz deterministic simulation
  SIM_HZ: 120,
  DT: 1 / 120,
  MAX_ACCUMULATOR_STEPS: 5, // spiral-of-death guard

  // Colors (neon vector / synthwave on dark)
  COLOR: {
    bg: '#0a0a12',
    panel: '#141422',
    neonPink: '#ff00ff',
    neonCyan: '#00ffff',
    neonGreen: '#00ff9d',
    neonYellow: '#ffe600',
    neonOrange: '#ff9900',
    neonRed: '#ff3333',
    white: '#ffffff',
    gray: '#8888aa',
  },

  // Arena
  ARENA: {
    left: 60,
    right: 1220,
    top: 80,
    bottom: 640,
    wallThickness: 4,
    goalYPad: 60, // goals are inset from top/bottom so ball can't score through side of goal
  },

  // Paddle
  PADDLE: {
    width: 16,
    height: 120,
    maxSpeed: 900,
    accel: 2600,
    friction: 14,
    english: 0.5, // how much paddle velocity adds to ball
    hitAngleMax: 60, // degrees
  },

  // Ball
  BALL: {
    radius: 10,
    baseSpeed: 520,
    speedRamp: 1.04, // 4% per paddle hit
    speedCap: 1400,
    minHorizontal: 120, // never allow perfectly vertical travel
    servesPerRally: 1,
  },

  // Match rules
  MATCH: {
    targetScore: 5,
    eliteTargetScore: 7,
    serveCountdownSec: 1.0,
    stalemateSec: 25, // nudge speed if no hit this long
    suddenDeathTie: 9,
    hpStart: 5,
  },

  // Ability
  ABILITY: {
    defaultCooldownSec: 6.0,
  },

  // Run structure
  RUN: {
    nodesPerAct: 4,
    acts: 3,
    bossNodeIndex: 3, // 0-based within act
    hpStart: 5,
  },

  // Rarity weights for reward offers
  RARITY: {
    common: 0.60,
    uncommon: 0.28,
    rare: 0.10,
    legendary: 0.02,
  },

  // Ascension (meta difficulty)
  ASCENSION: {
    maxLevel: 5,
  },

  // Rendering
  RENDER: {
    particleCap: 400,
    shakeMaxPx: 12,
    glowEnabled: true,
  },
};

export const INPUT = {
  UP: 'up',
  DOWN: 'down',
  ABILITY: 'ability',
  PAUSE: 'pause',
  CONFIRM: 'confirm',
  BACK: 'back',
  LEFT: 'left',
  RIGHT: 'right',
};

export const SCENE = {
  BOOT: 'boot',
  TITLE: 'title',
  NEW_RUN: 'newrun',
  TUTORIAL: 'tutorial',
  MAP: 'map',
  MATCH: 'match',
  REWARD: 'reward',
  SHOP: 'shop',
  EVENT: 'event',
  REST: 'rest',
  GAMEOVER: 'gameover',
  VICTORY: 'victory',
  SETTINGS: 'settings',
  CODEX: 'codex',
  VAULT: 'vault',
  SUMMARY: 'summary',
  PAUSE: 'pause',
};
