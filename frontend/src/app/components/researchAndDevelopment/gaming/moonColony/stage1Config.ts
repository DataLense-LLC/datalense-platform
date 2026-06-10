import { FacilityDef, ResourceKey, ResourceMap, RocketModuleDef, RocketModuleId } from './types';

export const RESOURCE_META: Record<
  ResourceKey,
  { label: string; color: string; short: string }
> = {
  ore: { label: 'Titanium Ore', color: '#94a3b8', short: 'ORE' },
  alloy: { label: 'Hull Alloy', color: '#e2e8f0', short: 'ALY' },
  fuel: { label: 'LOX / Fuel', color: '#38bdf8', short: 'FUEL' },
  circuits: { label: 'Avionics Chips', color: '#f59e0b', short: 'CHIP' },
  energy: { label: 'Solar Power', color: '#facc15', short: 'PWR' },
};

export const INITIAL_RESOURCES: ResourceMap = {
  ore: 25,
  alloy: 10,
  fuel: 0,
  circuits: 0,
  energy: 20,
};

export const INITIAL_MODULES: Record<RocketModuleId, boolean> = {
  hull: false,
  engines: false,
  fuelTank: false,
  avionics: false,
  capsule: false,
};

export const INITIAL_FACILITIES: Record<FacilityDef['id'], number> = {
  drill: 0,
  smelter: 0,
  refinery: 0,
  fab: 0,
  solar: 1,
};

export const FACILITIES: FacilityDef[] = [
  {
    id: 'solar',
    name: 'Solar Array',
    description: 'Powers drills, refineries, and fabs.',
    baseCost: { ore: 15, alloy: 5 },
    costScale: 1.4,
    output: { energy: 4 },
  },
  {
    id: 'drill',
    name: 'Mining Drill',
    description: 'Automatically extracts raw titanium ore.',
    baseCost: { ore: 12, alloy: 6 },
    costScale: 1.42,
    output: { ore: 3.5 },
    energyDraw: 1,
  },
  {
    id: 'smelter',
    name: 'Arc Smelter',
    description: 'Refines raw ore into spacecraft alloy.',
    baseCost: { ore: 20, alloy: 8 },
    costScale: 1.45,
    output: { alloy: 2.2 },
    energyDraw: 1.5,
  },
  {
    id: 'refinery',
    name: 'Cryo Refinery',
    description: 'Condenses water/air into rocket propellant.',
    baseCost: { ore: 25, alloy: 12 },
    costScale: 1.48,
    output: { fuel: 2.6 },
    energyDraw: 2,
  },
  {
    id: 'fab',
    name: 'Chip Foundry',
    description: 'Fabricates flight computers & avionics chips.',
    baseCost: { ore: 28, alloy: 16 },
    costScale: 1.5,
    output: { circuits: 1.4 },
    energyDraw: 2,
  },
];

export const ROCKET_MODULES: RocketModuleDef[] = [
  {
    id: 'engines',
    name: 'Engine Cluster',
    description: '3× high-thrust liquid-fuel rocket engines.',
    order: 1,
    cost: { alloy: 30, ore: 20 },
  },
  {
    id: 'hull',
    name: 'Booster & Landing Legs',
    description: 'Reinforced first-stage fuselage and 4 legs.',
    order: 2,
    cost: { alloy: 50, ore: 25 },
  },
  {
    id: 'fuelTank',
    name: 'Cryo Fuel Stage',
    description: 'Insulated main tank filled with LOX/RP-1.',
    order: 3,
    cost: { alloy: 45, fuel: 55 },
  },
  {
    id: 'avionics',
    name: 'Avionics & Guidance Ring',
    description: 'Flight computers, radar altimeter, telemetry.',
    order: 4,
    cost: { alloy: 25, circuits: 28 },
  },
  {
    id: 'capsule',
    name: 'Crew Capsule & Life Support',
    description: 'Pressurized lunar lander with O₂ tanks.',
    order: 5,
    cost: { alloy: 60, circuits: 32, fuel: 40 },
  },
];

export function getFacilityCost(def: FacilityDef, owned: number): Partial<ResourceMap> {
  const factor = Math.pow(def.costScale, owned);
  const out: Partial<ResourceMap> = {};
  (Object.keys(def.baseCost) as ResourceKey[]).forEach((k) => {
    const val = def.baseCost[k];
    if (val !== undefined) out[k] = Math.round(val * factor);
  });
  return out;
}

export function canAfford(resources: ResourceMap, cost: Partial<ResourceMap>): boolean {
  return (Object.keys(cost) as ResourceKey[]).every(
    (k) => resources[k] >= (cost[k] ?? 0)
  );
}

export function deductCost(
  resources: ResourceMap,
  cost: Partial<ResourceMap>
): ResourceMap {
  const next = { ...resources };
  (Object.keys(cost) as ResourceKey[]).forEach((k) => {
    next[k] = Math.max(0, next[k] - (cost[k] ?? 0));
  });
  return next;
}
