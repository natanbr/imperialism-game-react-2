import { foodWarningText, upkeepWarningText } from '@/components/gameText';
import { foodForecast, upkeepForecast } from '@/engine';
import type { NationId } from '@/types/Common';
import type { GameState } from '@/types/GameState';

/**
 * FR-738: what the player is warned of as a turn starts: the meal at this turn's end leaves workers sick or starving
 * (FR-049) and the army upkeep at End Turn falls short (FR-261), in the HUD's own words, the meal first. Nothing when
 * neither is short. The engine's forecasts, not the store's selectors: the selectors' imports reach back to the store.
 */
export function turnStartWarnings(game: GameState, nationId: NationId): string[] {
  return [foodWarningText(foodForecast(game, nationId)), upkeepWarningText(upkeepForecast(game, nationId))].filter(
    (text): text is string => text !== null
  );
}
