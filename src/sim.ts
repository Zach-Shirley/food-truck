/** Pure rules: demand, cooking, money and goals. No DOM here, so it can be unit tested. */
import { DAYS, PRICING, RECIPES, recipe, SPOTS, UPGRADES, WEATHER, type Pricing, type Recipe, type Spot, type Upgrade, type Weather } from './data';

export type Rng = () => number;

export function mulberry32(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type Levels = Record<Upgrade['id'], number>;

export interface Run {
  seed: number;
  day: number;
  cash: number;
  known: string[];
  menu: string[];
  levels: Levels;
  pricing: Pricing;
  /** Weather for each day, decided at the start so the forecast is honest. */
  forecast: Weather['id'][];
  /** Days whose goal was met. */
  stars: number;
  history: DayReport[];
  /** 2 = the festival counts everything earned. Runs saved before that keep their old finish line too. */
  rules?: number;
}

export interface DayReport {
  day: number;
  spot: string;
  weather: Weather['id'];
  served: number;
  walked: number;
  burnt: number;
  sales: number;
  tips: number;
  costs: number;
  profit: number;
  goal: number;
  met: boolean;
}

export const START_CASH = 50;

export function newRun(seed: number): Run {
  const rng = mulberry32(seed);
  // Day 1 is always fair weather so the first shift teaches the basics.
  const forecast: Weather['id'][] = ['sunny'];
  for (let d = 1; d < DAYS; d++) forecast.push(WEATHER[Math.floor(rng() * WEATHER.length)].id);
  return {
    seed,
    day: 1,
    cash: START_CASH,
    known: RECIPES.filter((r) => r.learn === 0).map((r) => r.id),
    menu: ['taco', 'burger', 'lemonade'],
    levels: { burner: 0, turbo: 0, awning: 0, sign: 0, fridge: 0, helper: 0 },
    pricing: 'fair',
    forecast,
    stars: 0,
    history: [],
    rules: 2,
  };
}

export const weatherOf = (id: Weather['id']): Weather => WEATHER.find((w) => w.id === id) ?? WEATHER[0];

/** Profit needed to earn the day's star. */
export function dayGoal(day: number): number {
  return 20 + 15 * (day - 1);
}

/** What the week has to earn to headline the festival, and to get a smaller stall there. */
export const FESTIVAL_GOAL = 600;
export const STALL_GOAL = 250;
/** Runs started before the festival counted earnings needed this much cash in the tin. */
const OLD_CASH_GOAL = 350;

/**
 * Money made so far: the starting float plus every day's profit. Buying things for the truck
 * doesn't lower it, so investing never costs you the festival.
 */
export function earned(run: Run): number {
  return Math.max(run.cash, round2(START_CASH + run.history.reduce((sum, h) => sum + h.profit, 0)));
}

export const burners = (l: Levels) => 2 + l.burner;
export const menuSlots = (l: Levels) => 3 + l.fridge;
export const cookFactor = (l: Levels) => 1 - 0.2 * l.turbo;
export const patienceFactor = (l: Levels) => 1 + 0.3 * l.awning;
export const crowdFactor = (l: Levels) => 1 + 0.25 * l.sign;

/** How much a crowd at this spot, in this weather, wants a dish (about 0.4 to 3). */
export function appetite(r: Recipe, s: Spot, w: Weather): number {
  let v = 1;
  for (const t of r.tags) {
    if (s.likes.includes(t)) v *= 1.45;
    if (w.craves.includes(t)) v *= 1.8;
    if (w.avoids.includes(t)) v *= 0.4;
  }
  return v;
}

/**
 * How well a menu suits today's crowd, 0..1: its appetite against the best menu of the
 * same size you could build from every dish in the game.
 */
export function menuFit(menu: string[], s: Spot, w: Weather): number {
  if (!menu.length) return 0;
  const all = RECIPES.map((r) => appetite(r, s, w)).sort((a, b) => b - a);
  const best = all.slice(0, menu.length).reduce((a, b) => a + b, 0);
  const mine = menu.reduce((sum, id) => sum + appetite(recipe(id), s, w), 0);
  return Math.min(1, mine / best);
}

/** Expected customers per minute for a plan. */
export function customersPerMinute(run: Run, s: Spot, w: Weather): number {
  const fit = menuFit(run.menu, s, w);
  const rain = 1 - w.wet * s.rainHurts;
  const variety = 0.75 + 0.08 * run.menu.length;
  return s.crowd * rain * (0.35 + 0.65 * fit) * variety * PRICING[run.pricing].crowd * crowdFactor(run.levels);
}

/** Pick what the next customer orders, weighted by appetite, from what's on the menu. */
export function pickOrder(rng: Rng, menu: string[], s: Spot, w: Weather): string {
  const weights = menu.map((id) => appetite(recipe(id), s, w));
  let roll = rng() * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < menu.length; i++) {
    roll -= weights[i];
    if (roll <= 0) return menu[i];
  }
  return menu[menu.length - 1];
}

/** Seconds a customer waits in line before walking off. */
export function patienceSeconds(s: Spot, l: Levels): number {
  return 26 * s.patience * patienceFactor(l);
}

export function cookSeconds(id: string, l: Levels): number {
  return recipe(id).cook * cookFactor(l);
}

/** After the food is ready there is a window to plate it before it burns. */
export const READY_WINDOW = 3.2;

/** A second-level helper hands food over this many seconds after it is done. */
export const HELPER_SERVES_AFTER = 1.2;

export type CookState = 'cooking' | 'ready' | 'burnt';
/** With a helper (`kept`), finished food is taken off the heat and stays good. */
export function cookState(elapsed: number, cook: number, kept = false): CookState {
  if (elapsed < cook) return 'cooking';
  if (kept || elapsed < cook + READY_WINDOW) return 'ready';
  return 'burnt';
}

/** What a served dish earns: the price (spot and pricing applied) plus a tip for a short wait. */
export function saleValue(id: string, s: Spot, pricing: Pricing, patienceLeft: number): { price: number; tip: number } {
  const price = round2(recipe(id).price * PRICING[pricing].price * s.pay);
  const tip = patienceLeft > 0.6 ? round2(price * 0.25) : patienceLeft > 0.3 ? round2(price * 0.1) : 0;
  return { price, tip };
}

export const round2 = (n: number) => Math.round(n * 100) / 100;

export function upgradeCost(run: Run, id: Upgrade['id']): number | null {
  const u = UPGRADES.find((x) => x.id === id)!;
  const level = run.levels[id];
  return level < u.costs.length ? u.costs[level] : null;
}

export function buyUpgrade(run: Run, id: Upgrade['id']): boolean {
  const cost = upgradeCost(run, id);
  if (cost === null || run.cash < cost) return false;
  run.cash = round2(run.cash - cost);
  run.levels[id] += 1;
  return true;
}

export function learnRecipe(run: Run, id: string): boolean {
  const r = recipe(id);
  if (run.known.includes(id) || run.cash < r.learn) return false;
  run.cash = round2(run.cash - r.learn);
  run.known.push(id);
  return true;
}

/** Toggle a dish on the menu, keeping catalogue order and the fridge limit. */
export function toggleMenu(run: Run, id: string): boolean {
  if (run.menu.includes(id)) {
    if (run.menu.length <= 1) return false;
    run.menu = run.menu.filter((x) => x !== id);
    return true;
  }
  if (!run.known.includes(id) || run.menu.length >= menuSlots(run.levels)) return false;
  const order = RECIPES.map((r) => r.id);
  run.menu = [...run.menu, id].sort((a, b) => order.indexOf(a) - order.indexOf(b));
  return true;
}

export function spotsOpen(day: number): Spot[] {
  return SPOTS.filter((s) => s.opens <= day);
}

/** Close the books on a day and move the run on. */
export function settleDay(run: Run, r: Omit<DayReport, 'profit' | 'goal' | 'met' | 'day'>): DayReport {
  const profit = round2(r.sales + r.tips - r.costs);
  const goal = dayGoal(run.day);
  const report: DayReport = { ...r, day: run.day, profit, goal, met: profit >= goal };
  run.cash = round2(run.cash + profit);
  if (report.met) run.stars += 1;
  run.history.push(report);
  run.day += 1;
  return report;
}

export const runOver = (run: Run) => run.day > DAYS;

/** Final rating: stars for daily goals plus the festival invite. */
export function finalRating(run: Run): { festival: boolean; stall: boolean; stars: number; title: string } {
  const total = earned(run);
  const festival = total >= FESTIVAL_GOAL || (!run.rules && run.cash >= OLD_CASH_GOAL);
  const stall = festival || total >= STALL_GOAL;
  const stars = run.stars;
  const title = festival && stars === DAYS ? 'Legend of the Streets' : festival ? 'Festival Headliner' : stall ? 'Festival Stall' : stars >= 4 ? 'Local Favourite' : 'Still Rolling';
  return { festival, stall, stars, title };
}

/** Roughly what the people who gave up would have spent, going by what the others paid that day. */
export function missedSales(r: DayReport): number {
  if (!r.walked) return 0;
  const each = r.served ? r.sales / r.served : 4;
  return Math.round(r.walked * each);
}

export type Trouble = 'walked' | 'burnt' | 'quiet';
/** What held a day (or a whole week, added up) back the most, or null if nothing stands out. */
export function mainTrouble(days: DayReport[]): Trouble | null {
  if (!days.length) return null;
  const sum = (k: 'served' | 'walked' | 'burnt') => days.reduce((n, d) => n + d[k], 0);
  const served = sum('served');
  const walked = sum('walked');
  const burnt = sum('burnt');
  // A burnt dish blocks a burner twice over, so it counts for more than one lost customer.
  if (burnt >= 2 * days.length && burnt * 2 >= walked) return 'burnt';
  if (walked >= Math.max(3 * days.length, served * 0.25)) return 'walked';
  if (served < 14 * days.length) return 'quiet';
  return null;
}
