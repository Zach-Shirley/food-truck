/** Everything the truck can cook, every place it can park, every kind of weather. */

export type Tag = 'quick' | 'hearty' | 'spicy' | 'cold' | 'hot' | 'sweet';

export interface Recipe {
  id: string;
  name: string;
  /** Ingredient cost per serving. */
  cost: number;
  /** Menu price per serving at "Fair" pricing. */
  price: number;
  /** Seconds on the burner at the start of a run. */
  cook: number;
  tags: Tag[];
  /** Price to learn it in the garage; 0 = known from day 1. */
  learn: number;
}

export const RECIPES: Recipe[] = [
  { id: 'taco', name: 'Street Taco', cost: 1, price: 4, cook: 3, tags: ['quick', 'spicy'], learn: 0 },
  { id: 'burger', name: 'Smash Burger', cost: 1.5, price: 6, cook: 5, tags: ['hearty'], learn: 0 },
  { id: 'lemonade', name: 'Fizzy Lemonade', cost: 0.5, price: 3, cook: 1.5, tags: ['cold', 'quick'], learn: 0 },
  { id: 'icepop', name: 'Berry Ice Pop', cost: 0.6, price: 3.5, cook: 1.5, tags: ['cold', 'sweet'], learn: 25 },
  { id: 'cocoa', name: 'Hot Cocoa', cost: 0.5, price: 3.5, cook: 2, tags: ['hot', 'sweet'], learn: 25 },
  { id: 'fries', name: 'Chili Fries', cost: 1, price: 5, cook: 4, tags: ['spicy', 'hearty'], learn: 45 },
  { id: 'dumplings', name: 'Pan Dumplings', cost: 1.2, price: 6, cook: 4, tags: ['hot', 'quick'], learn: 50 },
  { id: 'noodles', name: 'Fire Noodles', cost: 1.5, price: 7.5, cook: 6, tags: ['hot', 'spicy', 'hearty'], learn: 70 },
];

export const recipe = (id: string): Recipe => {
  const r = RECIPES.find((x) => x.id === id);
  if (!r) throw new Error(`unknown recipe ${id}`);
  return r;
};

export interface Spot {
  id: string;
  name: string;
  blurb: string;
  /** Fuel and parking for the day. */
  fee: number;
  /** Customers per minute before menu fit and weather. */
  crowd: number;
  /** How much the crowd here pays on top of menu price. */
  pay: number;
  /** Patience multiplier: office workers on a lunch break wait less. */
  patience: number;
  likes: Tag[];
  /** How hard rain hits this spot's crowd (0 = covered, 1 = empties out). */
  rainHurts: number;
  /** First day the spot can be picked. */
  opens: number;
}

export const SPOTS: Spot[] = [
  { id: 'campus', name: 'Campus Quad', blurb: 'Big, hungry, broke. Loves spicy and cheap.', fee: 4, crowd: 24, pay: 0.85, patience: 1.1, likes: ['spicy', 'quick'], rainHurts: 0.5, opens: 1 },
  { id: 'office', name: 'Office Park', blurb: 'Lunch rush. Short breaks, decent wallets.', fee: 7, crowd: 21, pay: 1.05, patience: 0.8, likes: ['quick', 'hearty'], rainHurts: 0.2, opens: 1 },
  { id: 'pier', name: 'Boardwalk Pier', blurb: 'Packed on hot days, dead in the rain.', fee: 9, crowd: 22, pay: 1.1, patience: 1.2, likes: ['cold', 'sweet'], rainHurts: 0.85, opens: 2 },
  { id: 'market', name: 'Night Market', blurb: 'Foodies who pay well for heat.', fee: 14, crowd: 19, pay: 1.35, patience: 1, likes: ['spicy', 'hot'], rainHurts: 0.4, opens: 3 },
];

export const spot = (id: string): Spot => SPOTS.find((s) => s.id === id) ?? SPOTS[0];

export interface Weather {
  id: 'sunny' | 'scorcher' | 'rain' | 'chilly';
  name: string;
  icon: string;
  /** Tags people crave more (×1.8) or less (×0.4) today. */
  craves: Tag[];
  avoids: Tag[];
  /** 1 = dry; rain thins the crowd by each spot's rainHurts. */
  wet: number;
}

export const WEATHER: Weather[] = [
  { id: 'sunny', name: 'Sunny', icon: '☀️', craves: ['cold'], avoids: [], wet: 0 },
  { id: 'scorcher', name: 'Scorcher', icon: '🥵', craves: ['cold', 'sweet'], avoids: ['hot'], wet: 0 },
  { id: 'rain', name: 'Rain', icon: '🌧️', craves: ['hot', 'hearty'], avoids: ['cold'], wet: 1 },
  { id: 'chilly', name: 'Chilly', icon: '🧣', craves: ['hot'], avoids: ['cold'], wet: 0 },
];

export interface Upgrade {
  id: 'burner' | 'turbo' | 'awning' | 'sign' | 'fridge' | 'helper';
  name: string;
  desc: string[];
  costs: number[];
}

export const UPGRADES: Upgrade[] = [
  { id: 'burner', name: 'Extra burner', desc: ['A third burner.', 'A fourth burner.'], costs: [60, 130] },
  { id: 'turbo', name: 'Turbo gas', desc: ['Everything cooks 20% faster.', 'Everything cooks 40% faster.'], costs: [50, 110] },
  { id: 'awning', name: 'Striped awning', desc: ['Customers wait 30% longer.'], costs: [40] },
  { id: 'sign', name: 'Neon sign', desc: ['25% more customers.', '50% more customers.'], costs: [60, 130] },
  { id: 'fridge', name: 'Bigger fridge', desc: ['A fourth dish on the menu.', 'A fifth dish on the menu.'], costs: [60, 120] },
  { id: 'helper', name: 'Kitchen helper', desc: ['Takes food off the heat in time, so nothing burns.', 'Hands finished food over for you, too.'], costs: [35, 110] },
];

export type Pricing = 'cheap' | 'fair' | 'premium';
export const PRICING: Record<Pricing, { label: string; price: number; crowd: number }> = {
  cheap: { label: 'Cheap', price: 0.8, crowd: 1.25 },
  fair: { label: 'Fair', price: 1, crowd: 1 },
  premium: { label: 'Premium', price: 1.3, crowd: 0.72 },
};

export const DAYS = 7;
/** Seconds the window is open each day. */
export const SHIFT_SECONDS = 75;
