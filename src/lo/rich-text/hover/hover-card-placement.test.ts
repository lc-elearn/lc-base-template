/** hover-card-placement.test.ts — where a hover card goes so that nothing cuts it off (E69). */
import { describe, expect, test } from 'vitest';
import { placeCard, type Box } from './hover-card-placement';

const room: Box = { left: 0, top: 0, right: 400, bottom: 300 };
const term: Box = { left: 40, top: 100, right: 90, bottom: 120 };
const card = (left: number, top: number, width = 200, height = 60): Box => ({
  left,
  top,
  right: left + width,
  bottom: top + height,
});

describe('placeCard', () => {
  test('leaves a card that fits where it is', () => {
    expect(placeCard(card(40, 132), term, room)).toEqual({ shift: 0, isAbove: false });
  });

  test('moves a card left by what would overflow, keeping the 16px gap', () => {
    expect(placeCard(card(250, 132), term, room).shift).toBe(66);
  });

  test('never moves it past the start edge', () => {
    expect(placeCard(card(40, 132, 500), term, room).shift).toBe(24);
  });

  test('opens above when there is no room below', () => {
    const low: Box = { left: 40, top: 250, right: 90, bottom: 270 };
    expect(placeCard(card(40, 282), low, room).isAbove).toBe(true);
  });

  test('stays below when there is no room above either', () => {
    const tight: Box = { ...room, bottom: 160 };
    expect(placeCard(card(40, 132, 200, 100), term, tight).isAbove).toBe(false);
  });
});
