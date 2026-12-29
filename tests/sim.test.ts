import { describe, expect, it } from 'vitest';
import { DAYS, RECIPES, spot, WEATHER } from '../src/data';
import {
  appetite, buyUpgrade, cookState, customersPerMinute, dayGoal, earned, FESTIVAL_GOAL, finalRating, learnRecipe, mainTrouble, menuFit, missedSales, mulberry32,
  newRun, pickOrder, READY_WINDOW, saleValue, settleDay, STALL_GOAL, toggleMenu, weatherOf,
} from '../src/sim';

const sunny = weatherOf('sunny');
const rain = weatherOf('rain');

describe('runs', () => {
  it('starts with three known dishes on the menu, fair weather on day 1 and a full forecast', () => {
    const run = newRun(7);
    expect(run.menu).toEqual(['taco', 'burger', 'lemonade']);
    expect(run.forecast).toHaveLength(DAYS);
    expect(run.forecast[0]).toBe('sunny');
    expect(newRun(7).forecast).toEqual(run.forecast);
  });

  it('settles a day: profit, goal star, cash and day counter', () => {
    const run = newRun(1);
    const r = settleDay(run, { spot: 'campus', weather: 'sunny', served: 10, walked: 1, burnt: 0, sales: 50, tips: 5, costs: 20 });
    expect(r.profit).toBe(35);
    expect(r.goal).toBe(dayGoal(1));
    expect(r.met).toBe(true);
    expect(run.cash).toBe(85);
    expect(run.stars).toBe(1);
    expect(run.day).toBe(2);
  });

  it('rates the end of a run', () => {
    const run = newRun(1);
    run.cash = 700;
    run.stars = DAYS;
    expect(finalRating(run).title).toBe('Legend of the Streets');
    run.cash = 100;
    run.stars = 2;
    expect(finalRating(run)).toMatchObject({ festival: false, title: 'Still Rolling' });
  });
});

describe('demand', () => {
  it('cold dishes sell on hot days and flop in the rain', () => {
    const lemonade = RECIPES.find((r) => r.id === 'lemonade')!;
    expect(appetite(lemonade, spot('pier'), weatherOf('scorcher'))).toBeGreaterThan(appetite(lemonade, spot('pier'), rain) * 4);
  });

  it('menu fit is 1 for the best menu and lower for a poor one', () => {
    const s = spot('market');
    const best = [...RECIPES].sort((a, b) => appetite(b, s, rain) - appetite(a, s, rain)).slice(0, 3).map((r) => r.id);
    expect(menuFit(best, s, rain)).toBeCloseTo(1);
    expect(menuFit(['lemonade', 'icepop', 'burger'], s, rain)).toBeLessThan(0.5);
  });

  it('rain empties the pier more than the office park', () => {
    const run = newRun(1);
    const dryPier = customersPerMinute(run, spot('pier'), sunny);
    const wetPier = customersPerMinute(run, spot('pier'), rain);
    const dryOffice = customersPerMinute(run, spot('office'), sunny);
    const wetOffice = customersPerMinute(run, spot('office'), rain);
    expect(wetPier / dryPier).toBeLessThan(wetOffice / dryOffice);
  });

  it('orders come only from the menu, weighted by appetite', () => {
    const rng = mulberry32(3);
    const counts: Record<string, number> = {};
    for (let i = 0; i < 4000; i++) {
      const id = pickOrder(rng, ['lemonade', 'burger'], spot('pier'), weatherOf('scorcher'));
      counts[id] = (counts[id] ?? 0) + 1;
    }
    expect(Object.keys(counts).sort()).toEqual(['burger', 'lemonade']);
    expect(counts.lemonade).toBeGreaterThan(counts.burger * 2);
  });

  it('every weather is reachable in forecasts', () => {
    const seen = new Set<string>();
    for (let s = 0; s < 50; s++) for (const w of newRun(s).forecast) seen.add(w);
    expect(seen.size).toBe(WEATHER.length);
  });
});

describe('cooking and money', () => {
  it('food cooks, is ready for a window, then burns', () => {
    expect(cookState(2, 3)).toBe('cooking');
    expect(cookState(3, 3)).toBe('ready');
    expect(cookState(3 + READY_WINDOW - 0.01, 3)).toBe('ready');
    expect(cookState(3 + READY_WINDOW, 3)).toBe('burnt');
  });

  it('pays more at pricier spots and tips quick service', () => {
    const fast = saleValue('burger', spot('market'), 'fair', 0.9);
    const slow = saleValue('burger', spot('market'), 'fair', 0.1);
    expect(fast.price).toBeCloseTo(6 * 1.35);
    expect(fast.tip).toBeGreaterThan(0);
    expect(slow.tip).toBe(0);
    expect(saleValue('burger', spot('campus'), 'premium', 0.5).price).toBeCloseTo(6 * 1.3 * 0.85);
  });

  it('upgrades and recipes cost cash and respect limits', () => {
    const run = newRun(1);
    run.cash = 1000;
    expect(buyUpgrade(run, 'awning')).toBe(true);
    expect(buyUpgrade(run, 'awning')).toBe(false);
    expect(run.cash).toBe(960);
    expect(toggleMenu(run, 'icepop')).toBe(false); // not known yet
    expect(learnRecipe(run, 'icepop')).toBe(true);
    expect(toggleMenu(run, 'icepop')).toBe(false); // fridge holds three
    expect(buyUpgrade(run, 'fridge')).toBe(true);
    expect(toggleMenu(run, 'icepop')).toBe(true);
    expect(run.menu).toEqual(['taco', 'burger', 'lemonade', 'icepop']);
  });

  it('never empties the menu', () => {
    const run = newRun(1);
    toggleMenu(run, 'taco');
    toggleMenu(run, 'burger');
    expect(toggleMenu(run, 'lemonade')).toBe(false);
    expect(run.menu).toEqual(['lemonade']);
  });
});

describe('the festival and the helper', () => {
  const day = { spot: 'campus', weather: 'sunny' as const, served: 20, walked: 0, burnt: 0, sales: 100, tips: 0, costs: 20 };

  it('spending on the truck never lowers the festival total', () => {
    const run = newRun(1);
    settleDay(run, day);
    expect(earned(run)).toBe(130);
    buyUpgrade(run, 'burner');
    expect(run.cash).toBe(70);
    expect(earned(run)).toBe(130);
  });

  it('gives a stall first, then the main stage', () => {
    const run = newRun(1);
    run.cash = STALL_GOAL - 1;
    expect(finalRating(run)).toMatchObject({ stall: false, festival: false });
    run.cash = STALL_GOAL;
    expect(finalRating(run)).toMatchObject({ stall: true, festival: false, title: 'Festival Stall' });
    run.cash = FESTIVAL_GOAL;
    expect(finalRating(run)).toMatchObject({ stall: true, festival: true, title: 'Festival Headliner' });
  });

  it('a run saved under the old rules keeps its old finish line', () => {
    const run = newRun(1);
    run.cash = 350;
    expect(finalRating(run).festival).toBe(false);
    delete run.rules;
    expect(finalRating(run).festival).toBe(true);
  });

  it('food a helper has taken off the heat never burns', () => {
    expect(cookState(60, 3)).toBe('burnt');
    expect(cookState(2, 3, true)).toBe('cooking');
    expect(cookState(60, 3, true)).toBe('ready');
  });

  it('names what held a day back', () => {
    const run = newRun(1);
    expect(mainTrouble([])).toBe(null);
    expect(mainTrouble([settleDay(run, day)])).toBe(null);
    expect(mainTrouble([settleDay(run, { ...day, burnt: 4, walked: 3 })])).toBe('burnt');
    const slow = settleDay(run, { ...day, walked: 10 });
    expect(mainTrouble([slow])).toBe('walked');
    expect(missedSales(slow)).toBe(50);
    expect(mainTrouble([settleDay(run, { ...day, served: 5 })])).toBe('quiet');
  });
});
