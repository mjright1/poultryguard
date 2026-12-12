import type { FarmState, Flock, HousingRecord, RegisteredFarm } from '../api/types';

export interface ActiveFarmContext {
  activeFarm?: RegisteredFarm;
  activeFarmId: string;
  activeFarmName: string;
  activeFarmLocation: string;
  activeFarmType: string;
  farmHouses: HousingRecord[];
  farmFlocks: Flock[];
  liveBirds: number;
  contextSummary: string;
}

/**
 * Resolves the currently active farm, its scoped poultry houses, and flocks
 * so ecosystem modules (Vision, LocalVoice, Herbal Network, Connect) stay synced
 * with the Farm Management workspace.
 */
export function resolveActiveFarmContext(state: FarmState): ActiveFarmContext {
  const registeredFarms = state.extension.registeredFarms ?? [];
  const activeFarm =
    registeredFarms.find((farm) => farm.id === state.extension.activeFarmId) ??
    registeredFarms[0];

  const activeFarmId = activeFarm?.id ?? 'farm-kawempe-1';
  const activeFarmName = activeFarm?.name ?? state.settings.farmName;
  const activeFarmLocation = activeFarm?.location ?? 'Kampala, Uganda';
  const activeFarmType = activeFarm?.farmType ?? 'Layers & Mixed';

  const matchingHouses = state.extension.houses.filter(
    (house) => (house.farmId ?? 'farm-kawempe-1') === activeFarmId,
  );
  const farmHouses = matchingHouses.length > 0 ? matchingHouses : state.extension.houses;

  const matchingFlocks = state.flocks.filter(
    (flock) => (flock.farmId ?? 'farm-kawempe-1') === activeFarmId,
  );
  const farmFlocks =
    matchingFlocks.length > 0 || registeredFarms.some((farm) => farm.id === activeFarmId && farm.id !== 'farm-kawempe-1')
      ? matchingFlocks
      : state.flocks;

  const liveBirds = farmFlocks.reduce((sum, flock) => sum + flock.birds, 0);
  const contextSummary = `Farm: ${activeFarmName} (${activeFarmLocation}) · ${farmHouses.length} houses · ${liveBirds.toLocaleString()} birds`;

  return {
    activeFarm,
    activeFarmId,
    activeFarmName,
    activeFarmLocation,
    activeFarmType,
    farmHouses,
    farmFlocks,
    liveBirds,
    contextSummary,
  };
}
