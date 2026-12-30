// FR-1107 to FR-1109 (owner's answer C to card Q-24, 2026-12-11): shared helpers for the Diplomacy screen's
// "pick an action on our side, then click a country on the map" flow.
import { fireEvent, screen, within } from '@testing-library/react';
import { text } from './domText';

export const dialog = () => screen.getByRole('dialog', { name: 'Diplomacy — Testland' });
const screens = () => within(dialog()).getByRole('tablist', { name: 'Diplomacy screens' });
/** Shows a screen ("Diplomatic", "Relationships", "Trade", "Information", "Military"), unless it is shown. */
export const showScreen = (name: string) => {
  const t = within(screens()).getByRole('tab', { name });
  if (t.getAttribute('aria-selected') !== 'true') fireEvent.click(t);
};
export const countryTab = (name: string) => within(within(dialog()).getByRole('tablist', { name: 'Countries' })).getByRole('tab', { name });
/** Our own side (our tab selected): its band, where every order starts. */
export const ours = () => {
  const us = countryTab('Testland');
  if (us.getAttribute('aria-selected') !== 'true') fireEvent.click(us);
  return within(dialog()).getByTestId('our-orders-band');
};
/** The action tile `label` on our side, on the screen shown. */
export const tile = (label: string) => within(ours()).getByTestId(`action-${label}`);
export const queryTile = (label: string) => within(ours()).queryByTestId(`action-${label}`);
/** Picks the action (its tile pressed), unless it is picked already. */
export const pick = (label: string) => {
  const t = tile(label);
  if (t.getAttribute('aria-pressed') !== 'true') fireEvent.click(t);
  return t;
};
export const worldMap = () => within(dialog()).getByRole('group', { name: /map$/ });
export const mapCountry = (name: string) => within(worldMap()).getByRole('button', { name: new RegExp(`^${name},`) });
/** The band's status line. */
export const hint = () => text(within(dialog()).getByTestId('armed-hint'));
/** Picks `label`, then clicks `name` on the map; returns the status line. */
export const apply = (label: string, name: string) => {
  pick(label);
  fireEvent.click(mapCountry(name));
  return hint();
};
/** With `label` picked, why the map refuses it on `name` ("" when a click there applies it). Leaves it picked. */
export const refusal = (label: string, name: string) => {
  const t = tile(label);
  // FR-1683: an action no country can take cannot be picked; its tile says why
  if (t.getAttribute('aria-disabled') === 'true') return (t.getAttribute('title') ?? '').replace(`${label}: `, '');
  pick(label);
  const land = mapCountry(name);
  const said = (land.getAttribute('aria-description') ?? '').replace(`${label}: `, '');
  return land.getAttribute('data-armed') === 'ok' ? '' : said;
};
/** With `label` picked, what the map says it does on `name` (FR-416): the help, or the refusal. */
export const says = (label: string, name: string) => {
  const t = tile(label);
  // FR-1683: an action no country can take cannot be picked; its tile says why
  if (t.getAttribute('aria-disabled') === 'true') return (t.getAttribute('title') ?? '').replace(`${label}: `, '');
  pick(label);
  return (mapCountry(name).getAttribute('aria-description') ?? '').replace(`${label}: `, '');
};
/** Puts the picked action down (Escape). */
export const putDown = () => fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' });
/** This turn's orders on our side, each "<Country>: <order>". */
export const orderedLines = () => within(ours()).queryAllByTestId('ordered').map(text);
/** This turn's orders toward `name` (the name left off). */
export const ordered = (name: string) => orderedLines().filter((l) => l.startsWith(`${name}: `)).map((l) => l.slice(name.length + 2));
export const withdraw = (label: string, name: string) => fireEvent.click(within(ours()).getByRole('button', { name: `${label} (${name})` }));
