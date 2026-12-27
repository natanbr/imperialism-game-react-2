// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import React from 'react';
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ScreenSwitch } from '@/components/card/ScreenSwitch';
import { HudAction } from '@/components/HUD/orders/HudAction';
import { HudIcon, type HudIconName } from '@/components/HUD/orders/HudIcons';
import { UI_THEMES } from '@/styles/uiTheme';

const NAMES: HudIconName[] = [
  'lens', 'gear', 'globe', 'help', 'train', 'factory', 'scales', 'treaty', 'next', 'sleep', 'wake', 'skip', 'disband', 'details', 'map',
  'defend', 'cancel', 'home', 'anchor', 'turn',
];

// FR-1640 (owner 2026-12-27: "I don't like the menu artwork, I don't think it's matching the theme"; replaces FR-1312)
describe('FR-1640 the menu wears one set of brass emblems', () => {
  it('FR-1640 every emblem is a drawing in the brass tokens alone, so none stands out by its colour or its sharpness', () => {
    for (const name of NAMES) {
      const { container, unmount } = render(<HudIcon name={name} />);
      const svg = container.querySelector('svg')!;
      expect(svg.getAttribute('data-art')).toBe(`hud-${name}`);
      expect(svg.getAttribute('aria-hidden')).toBe('true');
      expect(container.querySelector('img')).toBeNull();
      const colours = new Set(svg.outerHTML.match(/var\(--[\w-]+\)/g));
      expect([...colours].filter((c) => !/^var\(--color-art-(ink|brass|brass-light|brass-shade)\)$/.test(c)), name).toEqual([]);
      expect(colours.size, name).toBeGreaterThanOrEqual(4);
      unmount();
    }
  });

  it('FR-1640 two emblems on one page each have their own metal: no id is used twice', () => {
    const { container } = render(<>{NAMES.map((name) => <HudIcon key={name} name={name} />)}</>);
    const ids = [...container.querySelectorAll('linearGradient')].map((g) => g.id);
    expect(new Set(ids).size).toBe(NAMES.length);
    for (const svg of container.querySelectorAll('svg')) expect(svg.innerHTML).toContain(`url(#${svg.querySelector('linearGradient')!.id})`);
  });
});

describe('FR-1641 the menu\'s buttons are plates of the frame', () => {
  it('FR-1641 order buttons and the screens\' title bar buttons are the same plates as the pane\'s', () => {
    render(<><HudAction name="Sleep" icon="sleep" onClick={() => undefined} /><ScreenSwitch current="trade" /></>);
    const buttons = screen.getAllByRole('button');
    expect(buttons).toHaveLength(5);
    for (const button of buttons) {
      expect(button.classList.contains('pane-plate')).toBe(true);
      expect(button.querySelector('svg.hud-icon')).not.toBeNull();
    }
  });

  it('FR-1641 the brass stands 3:1 or more off its plate on every theme (WCAG 1.4.11)', () => {
    const css = readFileSync('src/app/styles/tokens.css', 'utf8');
    const block = (id: string) => css.slice(css.indexOf(`[data-theme="${id}"] {`)).split('}')[0];
    const value = (text: string, name: string) => new RegExp(`${name}: (#[0-9a-f]{6})`).exec(text)![1];
    const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    const mix = (a: number[], b: number[], share: number) => a.map((v, i) => v * share + b[i] * (1 - share));
    const light = (c: number[]) => {
      const [r, g, b] = c.map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const brass = light(rgb(value(css, '--color-art-brass')));
    for (const { id } of UI_THEMES) {
      const of = (name: string) => rgb(value(block(id), name));
      // globals.css .pane-plate: the board, darker and less shiny on limestone; its lit corner is the lightest
      const base = id === 'limestone' ? mix(of('--chrome-ribbon'), of('--color-ink'), 0.6) : of('--chrome-ribbon');
      const corner = mix(base, of(id === 'limestone' ? '--chrome-frame-edge' : '--chrome-frame-highlight'), 0.76);
      expect((brass + 0.05) / (light(corner) + 0.05), id).toBeGreaterThanOrEqual(3);
    }
  });
});
