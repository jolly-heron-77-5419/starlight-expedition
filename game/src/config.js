// Starlight Expedition — every tuning number, colour and world definition in one place.
// The world is a fixed 4200x3000 star map; the renderer shows a 1280x720 window on it and
// scales that window to the browser, so no rule below depends on the screen size.

export const VIEW = { width: 1280, height: 720 };
export const WORLD = { width: 4200, height: 3000 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const SHIP = {
  accel: 320,
  maxSpeed: 470,
  drag: 0.22,
  radius: 14,
  dockSpeed: 170,
};

export const FUEL = {
  max: 100,
  burnPerSecond: 5,
  dockCost: 0,
  cacheRefill: 45,
};

export const MISSION = {
  /** Mission clock, in seconds of real play. Docking and scanning eat mission time. */
  timeMax: 300,
  scanCost: 4,
  dockCost: 12,
  stationDockCost: 8,
  cacheDockCost: 6,
  scanRange: 320,
  dockRange: 64,
};

export const SCORE = {
  discovery: 100,
  specialDiscovery: 250,
  relicDiscovery: 300,
  harvestPerUnit: 1,
  timeBonusPerSecond: 2,
};

/** Cargo values, credits per unit, by resource. */
export const RESOURCE_VALUE = {
  'Water Ice': 3,
  Titanium: 5,
  Xenocrystals: 8,
  'Helium-3': 6,
  'Ferric Sands': 4,
  'Plasma Condensate': 9,
  'Relic Vault': 12,
  'Star Sapphires': 7,
  'Ancient Signal': 0,
};

/**
 * Every place worth reaching. `kind` is station (refuel), cache (one refill),
 * or planet (a discovery: scan it, then dock to harvest its cargo).
 * x/y are world coordinates; r is the drawn radius in pixels.
 */
export const PLACES = [
  { id: 'meridian', name: 'Meridian Station', kind: 'station', x: 640, y: 1500, r: 46,
    colours: ['#c8d4e0', '#5f7488', '#e8f0f6'], resource: null, units: 0,
    blurb: 'Home port. Dock here to refuel the tanks.' },
  { id: 'vireo', name: 'Vireo', kind: 'planet', x: 1500, y: 800, r: 58,
    colours: ['#3f9e6b', '#1d5c3f', '#8fd6a8'], resource: 'Water Ice', units: 40,
    blurb: 'A blue-green terran world. Glaciers of clean water ice ring its poles.' },
  { id: 'ember', name: 'Ember Hollow', kind: 'planet', x: 2400, y: 620, r: 52,
    colours: ['#d05a2a', '#7a2410', '#f2a35e'], resource: 'Titanium', units: 35,
    blurb: 'A volcanic world. Titanium-rich lava flows cool into harvestable veins.' },
  { id: 'tideglass', name: 'Tideglass', kind: 'planet', x: 3300, y: 1100, r: 62,
    colours: ['#2a9db5', '#0f4d63', '#7fe0d4'], resource: 'Xenocrystals', units: 30,
    blurb: 'An endless shallow ocean. Xenocrystals grow like coral on its reefs.' },
  { id: 'nadir', name: 'Nadir Deep', kind: 'planet', x: 3600, y: 2100, r: 88,
    colours: ['#c98a4b', '#8a5a28', '#e8c48a'], resource: 'Helium-3', units: 45, ringed: true,
    blurb: 'A banded gas giant. Skim Helium-3 from its upper clouds.' },
  { id: 'choir', name: 'Pale Choir', kind: 'planet', x: 2900, y: 2600, r: 50,
    colours: ['#dfe8f2', '#8fa8c4', '#ffffff'], resource: 'Ancient Signal', units: 0, special: true,
    blurb: 'An ice world humming a signal older than any chart. Nobody knows who sang it.' },
  { id: 'rustvale', name: 'Rustvale', kind: 'planet', x: 1800, y: 2400, r: 56,
    colours: ['#b25a33', '#6e3016', '#e08a5a'], resource: 'Ferric Sands', units: 35,
    blurb: 'A rust-red desert. Ferric sands drift in dunes a kilometre deep.' },
  { id: 'aurora', name: 'Aurora Shelf', kind: 'planet', x: 900, y: 2600, r: 54,
    colours: ['#7a5fd0', '#3d2a7a', '#a8e6a1'], resource: 'Plasma Condensate', units: 30,
    blurb: 'A cold world wrapped in auroras. Plasma condenses on its night side.' },
  { id: 'cinderfall', name: 'Cinderfall', kind: 'planet', x: 3900, y: 1500, r: 48,
    colours: ['#8a8a8a', '#4a4a4a', '#c4c4c4'], resource: 'Relic Vault', units: 20, special: true,
    blurb: 'A dead world. A sealed vault waits in its largest crater — untouched.' },
  { id: 'halcyon', name: 'Halcyon Drift', kind: 'planet', x: 650, y: 650, r: 46,
    colours: ['#5a7fd0', '#2a3a6a', '#9fc0f0'], resource: 'Star Sapphires', units: 25,
    blurb: 'A rogue world adrift between the stars. Star sapphires glint in its frozen seas.' },
  { id: 'cache-a', name: 'Fuel Cache Alpha', kind: 'cache', x: 2100, y: 1500, r: 26,
    colours: ['#e0b13c', '#8a6a10', '#f5d76e'], resource: null, units: 0,
    blurb: 'A drifting depot. One dock refills 45 fuel.' },
  { id: 'cache-b', name: 'Fuel Cache Beta', kind: 'cache', x: 3100, y: 1900, r: 26,
    colours: ['#e0b13c', '#8a6a10', '#f5d76e'], resource: null, units: 0,
    blurb: 'A drifting depot. One dock refills 45 fuel.' },
];

/** The nine discoveries that complete the expedition. */
export const DISCOVERY_COUNT = PLACES.filter((p) => p.kind === 'planet').length;

export const PALETTE = {
  space: '#05070f',
  nebulaA: 'rgba(64, 48, 128, 0.26)',
  nebulaB: 'rgba(16, 90, 110, 0.22)',
  nebulaC: 'rgba(128, 48, 64, 0.16)',
  panel: 'rgba(10, 16, 28, 0.82)',
  panelEdge: '#2a3a52',
  text: '#eef3f8',
  muted: '#93a3b5',
  bright: '#ffd76e',
  fuel: '#5fd68a',
  fuelLow: '#e5534b',
  fuelMid: '#f2c94c',
  time: '#7fd0e8',
  ship: '#dfe8f2',
  shipAccent: '#ff9d5c',
  flame: '#ffb347',
  waypoint: '#ffd76e',
  scanRing: '#7fe0d4',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'starlight-expedition.best';
