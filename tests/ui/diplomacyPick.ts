// Shared helpers for the Diplomacy screen (FR-1760 to FR-1767): its tabs, the list of countries, a country's page and its
// actions, and the Grants screen's "pick a grant, then click countries on the map" (FR-1764).
import { fireEvent, screen, within } from '@testing-library/react';
import { text } from './domText';

export const dialog = () => screen.getByRole('dialog', { name: 'Diplomacy — Testland' });
const screens = () => within(dialog()).getByRole('tablist', { name: 'Diplomacy screens' });
/** Shows a screen ("Information", "Treaties", "Grants", "Trade", "Military"), unless it is shown. */
export const showScreen = (name: string) => {
  const t = within(screens()).getByRole('tab', { name });
  if (t.getAttribute('aria-selected') !== 'true') fireEvent.click(t);
};
const shownScreen = () => text(within(screens()).getByRole('tab', { selected: true }));
/** The list of countries, opened from the page's head (FR-1761). */
export const countryList = () => {
  const button = within(dialog()).getByTestId('country-list-button');
  if (button.getAttribute('aria-expanded') !== 'true') fireEvent.click(button);
  return within(dialog()).getByRole('tablist', { name: 'Countries' });
};
export const countryTab = (name: string) => within(countryList()).getByRole('tab', { name });
export const worldMap = () => within(dialog()).getByRole('group', { name: /map$/ });
export const mapCountry = (name: string) => within(worldMap()).getByRole('button', { name: new RegExp(`^${name},`) });
/** The page beside the map. */
export const page = () => within(dialog()).getByTestId(/^page-/);
/** Our own country's page. */
export const ours = () => showCountry('Testland');
/** Shows a country's page (a picked grant is put down first). */
export const showCountry = (name: string) => {
  const title = text(within(page()).getByTestId('band-title'));
  if (title !== name) fireEvent.click(countryTab(name));
  return page();
};
/** The screen that holds the action `label`. */
const screenOf = (label: string) => (/^(Give|Stop grant)/.test(label) ? 'Grants' : /subsidy|boycott/i.test(label) ? 'Trade' : 'Treaties');
/** The action's button on the page shown: `Consulate`, `Declare war`, `Subsidy 25%`, `Boycott`, `Give $1,000 once`. */
export const tile = (label: string) => within(page()).getByTestId(`action-${label}`);
export const queryTile = (label: string) => within(page()).queryByTestId(`action-${label}`);
const isGrant = (label: string) => /^(Give|Stop grant)/.test(label);
/** Picks the grant (its picture pressed), unless it is picked already. */
export const pick = (label: string) => {
  const t = tile(label);
  if (t.getAttribute('aria-pressed') !== 'true') fireEvent.click(t);
  return t;
};
/** The Grants page's status line. */
export const hint = () => text(within(dialog()).getByTestId('armed-hint'));
/** Orders `label` for `name`: a grant is picked and the country clicked on the map; anything else is a button of its page. */
export const apply = (label: string, name: string): string => {
  showScreen(screenOf(label));
  if (isGrant(label)) {
    pick(label);
    fireEvent.click(mapCountry(name));
    return hint();
  }
  showCountry(name);
  fireEvent.click(tile(label));
  return '';
};
const step = (label: string) => within(page()).queryByTestId(`step-${label}`);
/** Why `label` cannot be ordered for `name`: "" when it can, "signed" or "ordered" when it stands, "not offered" when its page has none. A picked grant stays picked. */
export const refusal = (label: string, name: string): string => {
  showScreen(screenOf(label));
  if (isGrant(label)) {
    const t = tile(label);
    // FR-1683: a grant no country can take cannot be picked; its picture says why
    if (t.getAttribute('aria-disabled') === 'true') return (t.getAttribute('title') ?? '').replace(`${label}: `, '');
    pick(label);
    const land = mapCountry(name);
    return land.getAttribute('data-armed') === 'ok' ? '' : (land.getAttribute('aria-description') ?? '').replace(`${label}: `, '');
  }
  showCountry(name);
  const card = step(label);
  if (card) {
    const state = card.getAttribute('data-state')!;
    if (state !== 'later') return state === 'open' ? '' : state;
    const needs = within(card).queryByTestId('step-needs');
    return needs ? text(needs) : text(card.querySelectorAll('p')[1]);
  }
  const t = queryTile(label);
  if (!t) return 'not offered';
  return t.getAttribute('aria-disabled') === 'true' ? (t.getAttribute('title') ?? '').replace(`${label}: `, '') : '';
};
/** What `label` says it does for `name` (FR-416), its tooltip; or why it is refused. */
export const says = (label: string, name: string): string => {
  const refused = refusal(label, name);
  if (refused) return refused;
  if (isGrant(label)) return (mapCountry(name).getAttribute('aria-description') ?? '').replace(`${label}: `, '');
  return (step(label) ?? tile(label)).getAttribute('title') ?? '';
};
/** Puts the picked grant down (Escape). */
export const putDown = () => fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' });
/** This turn's orders as the Information map shows them, from our own view; the screen shown before is shown again after. */
const onInformation = <T,>(read: () => T): T => {
  const before = shownScreen();
  showScreen('Information');
  const out = read();
  showScreen(before);
  return out;
};
const orderBadges = () => within(worldMap()).queryAllByTestId('ordered');
/** FR-1685: each order "<Country>: <order> <cost>", with " Withdraw" where a click takes it back. */
export const orderedLines = () =>
  onInformation(() => orderBadges().map((b) => (b.querySelector('title')!.textContent ?? '').replace(' · Click to take it back', ' Withdraw').replaceAll(' · ', ' ')));
/** This turn's orders toward `name` (the name left off). */
export const ordered = (name: string) => orderedLines().filter((l) => l.startsWith(`${name}: `)).map((l) => l.slice(name.length + 2));
export const canWithdraw = (label: string, name: string) => onInformation(() => within(worldMap()).queryByRole('button', { name: `${label} (${name})` }) !== null);
/** Takes an order back by a click on its badge on the Information map. */
export const withdraw = (label: string, name: string) => onInformation(() => fireEvent.click(within(worldMap()).getByRole('button', { name: `${label} (${name})` })));
