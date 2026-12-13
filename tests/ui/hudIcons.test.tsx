// @vitest-environment jsdom
import React from 'react';
import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { HudIcon, hudIconFromPack, type HudIconName } from '@/components/HUD/orders/HudIcons';

// FR-1312 (owner 2026-12-12: "the icons not matching the theme"): the HUD's unit buttons wear the pack's painted pictures
describe('FR-1312 the HUD unit buttons wear the art pack', () => {
  const PACK: Record<string, string> = {
    map: 'ui/center.png',
    details: 'ui/deal-book.png',
    skip: 'map-ui/job-develop.png',
    wake: 'status/warning.png',
    disband: 'status/error.png',
  };
  it('FR-1312 five buttons show the pack\'s own picture at 36 px', () => {
    for (const [name, file] of Object.entries(PACK)) {
      const { container, unmount } = render(<HudIcon name={name as HudIconName} />);
      const img = container.querySelector('img');
      expect(img?.getAttribute('data-art')).toBe(file);
      expect(img?.getAttribute('width')).toBe('36');
      expect(hudIconFromPack(name as HudIconName)).toBe(true);
      unmount();
    }
  });
  it('FR-1312 the other six are painted stand-ins: filled shapes in the pack\'s palette tokens, not bare line drawings', () => {
    for (const name of ['next', 'sleep', 'defend', 'cancel', 'home', 'anchor'] as const) {
      const { container, unmount } = render(<HudIcon name={name} />);
      const svg = container.querySelector('svg');
      expect(svg?.getAttribute('data-art')).toBe(`hud-${name}-standin`);
      const filled = [...container.querySelectorAll('path, rect, circle')].filter((el) => {
        const fill = (el as SVGElement).style.fill;
        return fill.startsWith('var(--color-art-');
      });
      expect(filled.length).toBeGreaterThan(0);
      expect(hudIconFromPack(name)).toBe(false);
      unmount();
    }
  });
});
