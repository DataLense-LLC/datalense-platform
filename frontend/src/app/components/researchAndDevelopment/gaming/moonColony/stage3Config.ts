export type ColonyModuleId = 'solarFarm' | 'iceDrill' | 'oxygenGen' | 'habDome' | 'greenhouse';

export interface ColonyModuleDef {
  id: ColonyModuleId;
  name: string;
  description: string;
  regolithCost: number;
  iceCost: number;
  /** Oxygen delta per second contributed once built */
  o2Rate: number;
  /** Power delta contributed once built */
  powerDelta: number;
  /** Passive ice/s or regolith/s generated once built */
  iceGen?: number;
  regolithGen?: number;
  /** World coordinates around landed spacecraft */
  pos: [number, number];
}

export const COLONY_MODULES: ColonyModuleDef[] = [
  {
    id: 'solarFarm',
    name: 'Solar Array Farm',
    description: 'Generates clean lunar power (+40 PWR).',
    regolithCost: 15,
    iceCost: 5,
    o2Rate: 0,
    powerDelta: 40,
    pos: [-13, -7],
  },
  {
    id: 'iceDrill',
    name: 'Crater Ice Drill',
    description: 'Extracts subsurface water ice (+2.5 ICE/s).',
    regolithCost: 22,
    iceCost: 8,
    o2Rate: 0,
    powerDelta: -10,
    iceGen: 2.5,
    regolithGen: 1.5,
    pos: [13, -8],
  },
  {
    id: 'oxygenGen',
    name: 'O₂ Electrolyzer',
    description: 'Turns water ice into breathable O₂ (+1.35%/s).',
    regolithCost: 25,
    iceCost: 18,
    o2Rate: 1.35,
    powerDelta: -12,
    pos: [11, 7],
  },
  {
    id: 'habDome',
    name: 'Habitat Dome',
    description: 'Pressurized living quarters for the crew.',
    regolithCost: 42,
    iceCost: 15,
    o2Rate: 0.3,
    powerDelta: -10,
    pos: [-11, 7.5],
  },
  {
    id: 'greenhouse',
    name: 'Bio Greenhouse',
    description: 'Self-sustaining crops & oxygen (+0.85%/s).',
    regolithCost: 35,
    iceCost: 28,
    o2Rate: 0.85,
    powerDelta: -8,
    pos: [0, -14.5],
  },
];

export const INITIAL_COLONY_BUILT: Record<ColonyModuleId, boolean> = {
  solarFarm: false,
  iceDrill: false,
  oxygenGen: false,
  habDome: false,
  greenhouse: false,
};

export const INITIAL_COLONY_RESOURCES = {
  regolith: 30,
  ice: 18,
};

export const BASE_O2_DRAIN_PER_SEC = 1.1; // ~91s starting oxygen reserve
