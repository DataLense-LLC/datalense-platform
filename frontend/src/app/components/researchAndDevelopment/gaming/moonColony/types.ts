export type StageId = 1 | 2 | 3;

export type ResourceKey = 'ore' | 'alloy' | 'fuel' | 'circuits' | 'energy';

export type ResourceMap = Record<ResourceKey, number>;

export type RocketModuleId = 'hull' | 'engines' | 'fuelTank' | 'avionics' | 'capsule';

export type FacilityId = 'drill' | 'smelter' | 'refinery' | 'fab' | 'solar';

export interface RocketModuleDef {
  id: RocketModuleId;
  name: string;
  description: string;
  order: number;
  cost: Partial<ResourceMap>;
}

export interface FacilityDef {
  id: FacilityId;
  name: string;
  description: string;
  baseCost: Partial<ResourceMap>;
  costScale: number;
  /** Units produced per second per facility owned */
  output: Partial<ResourceMap>;
  /** Energy drawn per second per facility owned */
  energyDraw?: number;
}

export interface ShipBuildState {
  modulesBuilt: Record<RocketModuleId, boolean>;
  launchReady: boolean;
}
