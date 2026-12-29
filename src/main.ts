import './style.css';
import { dishSvg, personSvg, randomFace, truckSvg, type Face } from './art';
import { Sound } from './audio';
import { pauseOnBlur } from './refocus';
import { DAYS, PRICING, RECIPES, recipe, SHIFT_SECONDS, spot, SPOTS, UPGRADES, type Pricing, type Spot, type Upgrade, type Weather } from './data';
import {
  appetite, burners, buyUpgrade, cookSeconds, cookState, customersPerMinute, dayGoal, earned, FESTIVAL_GOAL, finalRating, HELPER_SERVES_AFTER, learnRecipe, mainTrouble, missedSales,
  menuFit, menuSlots, mulberry32, newRun, patienceSeconds, pickOrder, round2, runOver, saleValue, settleDay, STALL_GOAL, toggleMenu, upgradeCost,
  weatherOf, type DayReport, type Rng, type Run,
} from './sim';

// ---------- Storage (every key starts with the game id) ----------
const KEY = { run: 'food-truck:run', best: 'food-truck:best', muted: 'food-truck:muted', tutorial: 'food-truck:tutorial' };
const read = <T,>(k: string, fallback: T): T => {
  try {
    const v = localStorage.getItem(k);
    return v === null ? fallback : (JSON.parse(v) as T);
  } catch {
    return fallback;
  }
};
const write = (k: string, v: unknown) => {
  try {
    localStorage.setItem(k, JSON.stringify(v));
  } catch {
    /* private mode: play on without saving */
  }
};

function loadRun(): Run | null {
  const r = read<Run | null>(KEY.run, null);
  if (!r || typeof r !== 'object' || typeof r.day !== 'number' || !Array.isArray(r.menu) || !Array.isArray(r.forecast) || r.day > DAYS + 1) return null;
  // Fill anything an older or damaged save is missing.
  const fresh = newRun(r.seed ?? 1);
  const run = { ...fresh, ...r, levels: { ...fresh.levels, ...(r.levels ?? {}) } };
  run.menu = run.menu.filter((id) => RECIPES.some((x) => x.id === id) && run.known.includes(id));
  if (!run.menu.length) run.menu = ['taco'];
  if (!(run.pricing in PRICING)) run.pricing = 'fair';
  return run;
}

const sound = new Sound(read(KEY.muted, false));
const $ = <T extends HTMLElement = HTMLElement>(sel: string) => document.querySelector(sel) as T;
const app = $('#app');
const money = (n: number) => `${n < 0 ? '−' : ''}$${Math.abs(n).toFixed(n % 1 ? 2 : 0)}`;
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

let run: Run | null = loadRun();
let plan = { spot: 'campus' };

// ---------- Shared chrome ----------
function muteIcon(): string {
  return sound.muted
    ? '<svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16 9l5 6M21 9l-5 6" fill="none" stroke-width="2.4" stroke-linecap="round"/></svg>'
    : '<svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke-width="2.2" stroke-linecap="round"/></svg>';
}
function toggleMute(): void {
  sound.setMuted(!sound.muted);
  write(KEY.muted, sound.muted);
  document.querySelectorAll('.mute').forEach((b) => {
    b.innerHTML = muteIcon();
    b.setAttribute('aria-pressed', String(sound.muted));
    b.setAttribute('aria-label', sound.muted ? 'Unmute' : 'Mute');
  });
}
const muteButton = () => `<button class="icon-btn mute" type="button" aria-label="${sound.muted ? 'Unmute' : 'Mute'}" aria-pressed="${sound.muted}">${muteIcon()}</button>`;

document.addEventListener('click', (e) => {
  const t = e.target as HTMLElement;
  sound.unlock();
  if (t.closest('.mute')) toggleMute();
});

/** `earned` is missing from bests set before the festival counted earnings. */
interface Best {
  cash: number;
  stars: number;
  title: string;
  earned?: number;
}

/** Progress to the festival: a stall first, then the main stage. */
function festivalBar(total: number): string {
  const pct = (n: number) => Math.max(0, Math.min(100, (n / FESTIVAL_GOAL) * 100));
  return `<div class="fest" role="img" aria-label="Earned ${money(total)}. A stall at the festival takes ${money(STALL_GOAL)}, the main stage ${money(FESTIVAL_GOAL)}.">
    <div class="fest-track"><i style="width:${pct(total)}%"></i></div>
    <span class="fest-mark ${total >= STALL_GOAL ? 'got' : ''}" style="left:${pct(STALL_GOAL)}%"><b>🎪</b><small>Stall ${money(STALL_GOAL)}</small></span>
    <span class="fest-mark end ${total >= FESTIVAL_GOAL ? 'got' : ''}"><b>🌟</b><small>Main stage ${money(FESTIVAL_GOAL)}</small></span>
  </div>`;
}

// ---------- Title ----------
function title(): void {
  stopShift();
  const best = read<Best | null>(KEY.best, null);
  window.scrollTo(0, 0);
  app.innerHTML = `
    <section class="screen title-screen">
      <div class="top-right">${muteButton()}</div>
      <h1 class="logo">Food <span>Truck</span></h1>
      <p class="tag">Seven days. One truck. Feed the city and earn a spot at the Street Food Festival.</p>
      <div class="hero">${truckSvg({ awning: 1, sign: 1, burner: 1 })}</div>
      <div class="col">
        ${run ? `<button class="btn primary big" data-go="continue" type="button">Continue · Day ${run.day}</button>` : ''}
        <button class="btn ${run ? 'ghost' : 'primary big'}" data-go="new" type="button">${run ? 'New run' : 'Start a run'}</button>
        <button class="btn ghost" data-go="how" type="button">How to play</button>
      </div>
      ${best ? `<p class="best">Best run: <b>${money(best.earned ?? best.cash)}</b> · ${'★'.repeat(best.stars)}${'☆'.repeat(DAYS - best.stars)} · ${esc(best.title)}</p>` : ''}
    </section>`;
  app.querySelector('[data-go="continue"]')?.addEventListener('click', () => garage());
  app.querySelector('[data-go="new"]')!.addEventListener('click', () => {
    if (run && !confirm('Start over? Your current run will be lost.')) return;
    run = newRun((Date.now() ^ (Math.random() * 1e9)) >>> 0);
    write(KEY.run, run);
    plan.spot = 'campus';
    garage();
  });
  app.querySelector('[data-go="how"]')!.addEventListener('click', () => howTo(title));
}

function howTo(back: () => void): void {
  window.scrollTo(0, 0);
  app.innerHTML = `
    <section class="screen card-screen">
      <div class="card">
        <h2>How to play</h2>
        <ol class="steps">
          <li><b>Plan the day.</b> Check the forecast, pick a spot and choose what goes on the menu. Each crowd craves different food, and so does the weather.</li>
          <li><b>Cook fast.</b> Tap a customer to put their order on a free burner. When the dish glows, tap the burner to hand it over before it burns.</li>
          <li><b>Don't keep them waiting.</b> Quick service earns tips. Wait too long and they walk off.</li>
          <li><b>Grow the truck.</b> Spend profit on burners, faster gas, an awning, a neon sign, a bigger fridge and new recipes.</li>
          <li><b>Hit the goals.</b> Each day's profit goal earns a star. Earn ${money(STALL_GOAL)} in the week for a stall at the festival, or ${money(FESTIVAL_GOAL)} for the main stage. Money you spend on the truck still counts.</li>
        </ol>
        <p class="keys">Keys: <kbd>1</kbd>–<kbd>6</kbd> customers · <kbd>Q</kbd><kbd>W</kbd><kbd>E</kbd><kbd>R</kbd> burners · <kbd>P</kbd>/<kbd>Esc</kbd> pause · <kbd>M</kbd> mute</p>
        <button class="btn primary" data-go="back" type="button">Got it</button>
      </div>
    </section>`;
  app.querySelector('[data-go="back"]')!.addEventListener('click', back);
}

// ---------- Garage: plan the day ----------
function arrows(v: number): string {
  return v >= 2.2 ? '<i class="fit hi">▲▲</i>' : v >= 1.3 ? '<i class="fit hi">▲</i>' : v <= 0.55 ? '<i class="fit lo">▼</i>' : '';
}

const UP_PIC: Record<Upgrade['id'], string> = { burner: '🍳', turbo: '🔥', awning: '⛱️', sign: '💡', fridge: '🧊', helper: '🧑‍🍳' };

/** A short note on the upgrades that answer yesterday's trouble. Several fit each one, so it stays a choice. */
function needed(r: Run, id: Upgrade['id']): string {
  const y = r.history[r.history.length - 1];
  if (!y) return '';
  const trouble = mainTrouble([y]);
  if (trouble === 'burnt' && id === 'helper') return `${y.burnt} burnt yesterday`;
  if (trouble === 'walked' && (id === 'burner' || id === 'turbo' || id === 'awning' || (id === 'helper' && r.levels.helper === 1))) return `${y.walked} walked off yesterday`;
  if (trouble === 'quiet' && (id === 'sign' || id === 'fridge')) return `Only ${y.served} served yesterday`;
  return '';
}

function garage(): void {
  if (!run) return title();
  const r = run;
  const weather = weatherOf(r.forecast[r.day - 1]);
  if (spot(plan.spot).opens > r.day) plan.spot = 'campus';
  const s = spot(plan.spot);
  const cpm = customersPerMinute(r, s, weather);
  const fit = menuFit(r.menu, s, weather);
  window.scrollTo(0, 0);
  app.innerHTML = `
    <section class="screen garage">
      <header class="bar">
        <div class="day-pill">Day <b>${r.day}</b>/${DAYS}</div>
        <div class="cash">${money(r.cash)}</div>
        <div class="stars" title="Daily goals met">${'★'.repeat(r.stars)}${'☆'.repeat(Math.max(0, r.day - 1 - r.stars))}</div>
        <button class="icon-btn" data-go="title" type="button" aria-label="Back to title"><svg viewBox="0 0 24 24"><path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/></svg></button>
        ${muteButton()}
      </header>

      <div class="panel goal-panel">
        <div><small>Today's goal</small><b>${money(dayGoal(r.day))} profit</b></div>
        <div class="fest-box"><small>Festival · earned so far <em>${money(earned(r))}</em></small>${festivalBar(earned(r))}</div>
      </div>

      <div class="panel">
        <h3>Forecast</h3>
        <div class="forecast">${r.forecast
          .map((w, i) => `<div class="fday ${i + 1 === r.day ? 'today' : i + 1 < r.day ? 'past' : ''}"><small>${i + 1 === r.day ? 'Today' : `Day ${i + 1}`}</small><span>${weatherOf(w).icon}</span><small>${weatherOf(w).name}</small></div>`)
          .join('')}</div>
      </div>

      <div class="panel">
        <h3>Where to park</h3>
        <div class="spots">${SPOTS.map((x) => {
          const locked = x.opens > r.day;
          const est = customersPerMinute(r, x, weather);
          return `<button class="spot ${x.id === plan.spot ? 'on' : ''}" data-spot="${x.id}" type="button" ${locked ? 'disabled' : ''}>
            <b>${esc(x.name)}</b><span>${locked ? `Opens day ${x.opens}` : esc(x.blurb)}</span>
            ${locked ? '' : `<em>~${Math.round(est)}/min · fee ${money(x.fee)}${x.pay !== 1 ? ` · pays ×${x.pay}` : ''}</em>`}
          </button>`;
        }).join('')}</div>
      </div>

      <div class="panel">
        <h3>Menu <small>${r.menu.length}/${menuSlots(r.levels)} dishes · crowd fit ${Math.round(fit * 100)}%</small></h3>
        <div class="dishes">${RECIPES.filter((d) => r.known.includes(d.id))
          .map((d) => {
            const on = r.menu.includes(d.id);
            return `<button class="dish ${on ? 'on' : ''}" data-dish="${d.id}" type="button" aria-pressed="${on}">${dishSvg(d.id)}<span>${esc(d.name)}</span><small>${money(d.price)} · ${d.cook}s ${arrows(appetite(d, s, weather))}</small></button>`;
          })
          .join('')}</div>
        <div class="pricing" role="group" aria-label="Pricing">${(Object.keys(PRICING) as Pricing[])
          .map((p) => `<button class="seg ${r.pricing === p ? 'on' : ''}" data-price="${p}" type="button">${PRICING[p].label}</button>`)
          .join('')}</div>
      </div>

      <div class="panel shop-panel">
        <h3>Garage <small>spending here never lowers your festival total</small></h3>
        <div class="shop">
          ${UPGRADES.map((u) => {
            const cost = upgradeCost(r, u.id);
            const lv = r.levels[u.id];
            return `<div class="item ${needed(r, u.id) ? 'needed' : ''}"><span class="up-pic">${UP_PIC[u.id]}</span><div><b>${esc(u.name)}</b>${u.costs.length > 1 ? ` <small>${lv}/${u.costs.length}</small>` : ''}<span>${cost === null ? 'Maxed out.' : esc(u.desc[lv])}</span>${cost !== null && needed(r, u.id) ? `<em class="why">${needed(r, u.id)}</em>` : ''}</div>
              <button class="btn small" data-up="${u.id}" type="button" ${cost === null || r.cash < cost ? 'disabled' : ''}>${cost === null ? '✓' : money(cost)}</button></div>`;
          }).join('')}
          ${RECIPES.filter((d) => !r.known.includes(d.id))
            .map((d) => `<div class="item recipe">${dishSvg(d.id)}<div><b>Learn ${esc(d.name)}</b><span>${d.tags.join(', ')} · sells for ${money(d.price)}</span></div>
              <button class="btn small" data-learn="${d.id}" type="button" ${r.cash < d.learn ? 'disabled' : ''}>${money(d.learn)}</button></div>`)
            .join('')}
        </div>
      </div>

      <div class="go-bar">
        <div><small>${esc(s.name)} · ${weather.icon} ${weather.name}</small><b>~${Math.round(cpm * (SHIFT_SECONDS / 60))} customers</b></div>
        <button class="btn primary big" data-go="open" type="button">Drive &amp; open</button>
      </div>
    </section>`;

  const redraw = () => {
    write(KEY.run, r);
    const y = window.scrollY;
    garage();
    window.scrollTo(0, y);
  };
  app.querySelectorAll<HTMLButtonElement>('[data-spot]').forEach((b) => b.addEventListener('click', () => { plan.spot = b.dataset.spot!; sound.tap(); redraw(); }));
  app.querySelectorAll<HTMLButtonElement>('[data-dish]').forEach((b) =>
    b.addEventListener('click', () => {
      if (toggleMenu(r, b.dataset.dish!)) sound.tap();
      else {
        sound.nope();
        flash(r.menu.length <= 1 ? 'Keep at least one dish on the menu.' : `The fridge holds ${menuSlots(r.levels)} dishes. Take one off first.`);
        return;
      }
      redraw();
    }),
  );
  app.querySelectorAll<HTMLButtonElement>('[data-price]').forEach((b) => b.addEventListener('click', () => { r.pricing = b.dataset.price as Pricing; sound.tap(); redraw(); }));
  app.querySelectorAll<HTMLButtonElement>('[data-up]').forEach((b) => b.addEventListener('click', () => { if (buyUpgrade(r, b.dataset.up as never)) sound.cash(); redraw(); }));
  app.querySelectorAll<HTMLButtonElement>('[data-learn]').forEach((b) => b.addEventListener('click', () => { if (learnRecipe(r, b.dataset.learn!)) sound.cash(); redraw(); }));
  app.querySelector('[data-go="title"]')!.addEventListener('click', title);
  app.querySelector('[data-go="open"]')!.addEventListener('click', () => startShift(r, s, weather));
}

function flash(text: string): void {
  const t = document.createElement('div');
  t.className = 'toast';
  t.textContent = text;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 2200);
}

// ---------- The shift ----------
interface Customer {
  id: number;
  dish: string;
  face: Face;
  patience: number;
  waited: number;
  cooking: boolean;
}
interface Burner {
  dish: string | null;
  for: number | null;
  elapsed: number;
  cook: number;
  announced: boolean;
}
interface Shift {
  run: Run;
  spot: Spot;
  weather: Weather;
  rng: Rng;
  t: number;
  closing: number;
  queue: Customer[];
  burners: Burner[];
  nextId: number;
  served: number;
  walked: number;
  burnt: number;
  sales: number;
  tips: number;
  costs: number;
  paused: boolean;
  tutorial: number;
}

const MAX_QUEUE = 6;
const BURNER_KEYS = ['q', 'w', 'e', 'r'];
let shift: Shift | null = null;
/** Dev builds only: ?speed=4 runs the clock faster for automated play-tests. */
const SPEED = import.meta.env.DEV ? Number(new URLSearchParams(location.search).get('speed')) || 1 : 1;
let raf = 0;
let last = 0;

function stopShift(): void {
  cancelAnimationFrame(raf);
  shift = null;
}

function startShift(r: Run, s: Spot, w: Weather): void {
  stopShift();
  shift = {
    run: r, spot: s, weather: w, rng: mulberry32(r.seed + r.day * 7919), t: 0, closing: 0, queue: [], nextId: 1,
    burners: Array.from({ length: burners(r.levels) }, () => ({ dish: null, for: null, elapsed: 0, cook: 0, announced: false })),
    served: 0, walked: 0, burnt: 0, sales: 0, tips: 0, costs: s.fee, paused: false,
    tutorial: read(KEY.tutorial, false) ? 3 : 0,
  };
  sound.unlock();
  window.scrollTo(0, 0);
  app.innerHTML = `
    <section class="screen shift weather-${w.id}">
      <header class="bar">
        <div class="day-pill">Day <b>${r.day}</b></div>
        <div class="clock"><i id="clock-fill"></i><span id="clock-text"></span></div>
        <div class="earn"><small>Profit</small><b id="profit"></b></div>
        <button class="icon-btn" id="pause" type="button" aria-label="Pause"><svg viewBox="0 0 24 24"><rect x="6" y="5" width="4.5" height="14" rx="1.5"/><rect x="13.5" y="5" width="4.5" height="14" rx="1.5"/></svg></button>
        ${muteButton()}
      </header>
      <div class="goal-line"><i id="goal-fill"></i><span id="goal-text"></span></div>
      <div class="street">
        <div class="where">${esc(s.name)} · ${w.icon} ${w.name}</div>
        <div class="rain" aria-hidden="true"></div>
        <div class="truck">${truckSvg(r.levels)}</div>
        <div class="queue" id="queue" aria-label="Customers in line"></div>
        <div class="hint" id="hint" hidden></div>
      </div>
      <div class="burners" id="burners"></div>
      <div class="overlay" id="pause-overlay" hidden>
        <div class="card"><h2>Paused</h2><p>The grill waits for you.</p>
          <button class="btn primary" data-go="resume" type="button">Back to the window</button>
          <button class="btn ghost" data-go="quit" type="button">Give up the day</button>
        </div>
      </div>
    </section>`;
  $('#pause').addEventListener('click', () => setPaused(true));
  app.querySelector('[data-go="resume"]')!.addEventListener('click', () => setPaused(false));
  app.querySelector('[data-go="quit"]')!.addEventListener('click', () => {
    stopShift();
    garage();
  });
  $('#queue').addEventListener('click', (e) => {
    const card = (e.target as HTMLElement).closest<HTMLElement>('[data-cust]');
    if (card) startCooking(Number(card.dataset.cust));
  });
  $('#burners').addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-burner]');
    if (b) tapBurner(Number(b.dataset.burner));
  });
  renderBurners();
  renderQueue();
  last = performance.now();
  raf = requestAnimationFrame(tick);
}

function setPaused(p: boolean): void {
  if (!shift) return;
  shift.paused = p;
  $('#pause-overlay').hidden = !p;
  if (!p) last = performance.now();
}

function hint(text: string | null): void {
  const h = document.getElementById('hint');
  if (!h) return;
  h.hidden = !text;
  if (text) h.textContent = text;
}

function startCooking(id: number): void {
  const sh = shift;
  if (!sh || sh.paused) return;
  const c = sh.queue.find((x) => x.id === id);
  if (!c || c.cooking) return;
  const b = sh.burners.findIndex((x) => x.dish === null);
  if (b < 0) {
    sound.nope();
    shake('#burners');
    return;
  }
  sh.burners[b] = { dish: c.dish, for: c.id, elapsed: 0, cook: cookSeconds(c.dish, sh.run.levels), announced: false };
  sh.costs = round2(sh.costs + recipe(c.dish).cost);
  c.cooking = true;
  sound.sizzle();
  if (sh.tutorial === 1) {
    sh.tutorial = 2;
    hint('Cooking! Wait for the burner to glow.');
  }
  renderBurners();
  renderQueue();
}

function tapBurner(i: number): void {
  const sh = shift;
  if (!sh || sh.paused) return;
  const b = sh.burners[i];
  if (!b?.dish) return;
  const kept = sh.run.levels.helper > 0;
  const state = cookState(b.elapsed, b.cook, kept);
  if (state === 'cooking') {
    sound.nope();
    return;
  }
  if (state === 'burnt') {
    // Scrape it off; the customer (if still here) goes back to waiting for a fresh one.
    const c = sh.queue.find((x) => x.id === b.for);
    if (c) c.cooking = false;
    sh.burners[i] = { dish: null, for: null, elapsed: 0, cook: 0, announced: false };
    sound.tap();
    renderBurners();
    renderQueue();
    return;
  }
  if (serve(sh, i)) return;
  if (kept) {
    // It would never burn, so clear it by hand or it blocks the burner all day.
    sh.burners[i] = { dish: null, for: null, elapsed: 0, cook: 0, announced: false };
    sound.tap();
    flash('Nobody wanted it, so your helper ate it.');
    renderBurners();
  } else {
    sound.nope();
    flash('Nobody in line wants that one right now.');
  }
}

/** Hand finished food to whoever ordered it, or to the next person waiting for the same dish. */
function serve(sh: Shift, i: number): boolean {
  const b = sh.burners[i];
  if (!b?.dish) return false;
  const c = sh.queue.find((x) => x.id === b.for) ?? sh.queue.find((x) => !x.cooking && x.dish === b.dish);
  if (!c) return false;
  const left = 1 - c.waited / c.patience;
  const sale = saleValue(b.dish, sh.spot, sh.run.pricing, left);
  sh.sales = round2(sh.sales + sale.price);
  sh.tips = round2(sh.tips + sale.tip);
  sh.served += 1;
  sh.queue = sh.queue.filter((x) => x !== c);
  sh.burners[i] = { dish: null, for: null, elapsed: 0, cook: 0, announced: false };
  sound.cash();
  renderBurners();
  pop(`+${money(sale.price + sale.tip)}${sale.tip ? ' tip!' : ''}`, i);
  if (sh.tutorial === 2) {
    sh.tutorial = 3;
    write(KEY.tutorial, true);
    hint(null);
  }
  renderQueue();
  return true;
}

function pop(text: string, burner: number): void {
  const el = document.querySelector(`[data-burner="${burner}"]`);
  if (!el) return;
  const p = document.createElement('div');
  p.className = 'pop';
  p.textContent = text;
  el.appendChild(p);
  setTimeout(() => p.remove(), 1100);
}

function shake(sel: string): void {
  const el = document.querySelector(sel);
  if (!el) return;
  el.classList.remove('shake');
  void (el as HTMLElement).offsetWidth;
  el.classList.add('shake');
}

function tick(now: number): void {
  const sh = shift;
  if (!sh) return;
  const dt = Math.min((now - last) / 1000, 0.1) * SPEED;
  last = now;
  if (!sh.paused && !document.hidden) step(sh, dt);
  if (shift === sh) raf = requestAnimationFrame(tick);
}

function step(sh: Shift, dt: number): void {
  sh.t += dt;
  const open = sh.t < SHIFT_SECONDS;
  let arrived = false;
  // Arrivals: a steady random trickle at the planned rate, while the window is open.
  if (open) {
    const rate = customersPerMinute(sh.run, sh.spot, sh.weather) / 60;
    // The first customer arrives quickly so the day starts with something to do.
    if ((sh.nextId === 1 && sh.t > 1.2) || (sh.nextId > 1 && sh.rng() < rate * dt)) {
      if (sh.queue.length < MAX_QUEUE) {
        sh.queue.push({ id: sh.nextId, dish: pickOrder(sh.rng, sh.run.menu, sh.spot, sh.weather), face: randomFace(sh.rng), patience: patienceSeconds(sh.spot, sh.run.levels), waited: 0, cooking: false });
        if (sh.tutorial === 0) {
          sh.tutorial = 1;
          hint('Tap a customer to start cooking their order.');
        }
      } else {
        sh.walked += 1; // the line was too long, they didn't even join
      }
      sh.nextId += 1;
      arrived = true;
    }
  }
  let changed = arrived;
  for (const c of [...sh.queue]) {
    c.waited += dt;
    if (c.waited >= c.patience) {
      sh.queue = sh.queue.filter((x) => x !== c);
      sh.walked += 1;
      sound.walk();
      changed = true;
    }
  }
  const kept = sh.run.levels.helper > 0;
  sh.burners.forEach((b, i) => {
    if (!b.dish) return;
    const before = cookState(b.elapsed, b.cook, kept);
    b.elapsed += dt;
    const after = cookState(b.elapsed, b.cook, kept);
    if (sh.run.levels.helper > 1 && b.elapsed > b.cook + HELPER_SERVES_AFTER && serve(sh, i)) return;
    if (before !== after) {
      changed = true;
      if (after === 'ready') {
        sound.ready();
        if (sh.tutorial === 2) hint('It glows when it’s done: tap the burner to serve it!');
      }
      if (after === 'burnt') {
        sh.burnt += 1;
        sound.burnt();
      }
    }
  });
  if (sh.tutorial === 1 && sh.t > 1.2 && document.getElementById('hint')?.hidden) hint('Tap a customer to start cooking their order.');
  if (changed) renderQueue();
  renderBurnerProgress();
  renderQueueBars();
  renderHud(sh);
  // Closing time: no new customers. Finish who's left, up to a short grace period.
  if (!open) {
    sh.closing += dt;
    const busy = sh.queue.length > 0;
    if (!busy || sh.closing > 15) endShift(sh);
  }
}

function renderHud(sh: Shift): void {
  const left = Math.max(0, SHIFT_SECONDS - sh.t);
  $('#clock-fill').style.transform = `scaleX(${left / SHIFT_SECONDS})`;
  $('#clock-text').textContent = left > 0 ? `${Math.ceil(left)}s` : 'Closing…';
  const profit = sh.sales + sh.tips - sh.costs;
  $('#profit').textContent = money(round2(profit));
  $('#profit').classList.toggle('neg', profit < 0);
  const goal = dayGoal(sh.run.day);
  $('#goal-fill').style.transform = `scaleX(${Math.max(0, Math.min(1, profit / goal))})`;
  $('#goal-text').textContent = profit >= goal ? `Goal met! ★ (${money(goal)})` : `Goal ${money(goal)}`;
}

function custHtml(c: Customer): string {
  const mood = 1 - c.waited / c.patience;
  return `<span class="order">${dishSvg(c.dish)}</span>
        <span class="person">${personSvg(c.face, mood)}</span>
        <span class="wait"><i style="transform:scaleX(${mood})"></i></span>
        <kbd></kbd>`;
}

function renderQueue(): void {
  const sh = shift;
  if (!sh) return;
  const box = $('#queue');
  const keep = new Map<number, HTMLElement>();
  box.querySelectorAll<HTMLElement>('[data-cust]').forEach((el) => {
    const id = Number(el.dataset.cust);
    if (sh.queue.some((c) => c.id === id)) keep.set(id, el);
    else el.remove();
  });
  sh.queue.forEach((c, i) => {
    let el = keep.get(c.id);
    if (!el) {
      const btn = document.createElement('button');
      btn.type = 'button';
      el = btn;
      el.className = 'cust';
      el.dataset.cust = String(c.id);
      el.innerHTML = custHtml(c);
    }
    el.classList.toggle('cooking', c.cooking);
    el.setAttribute('aria-label', `${recipe(c.dish).name}${c.cooking ? ', cooking' : ''}`);
    el.querySelector('kbd')!.textContent = String(i + 1);
    if (box.children[i] !== el) box.insertBefore(el, box.children[i] ?? null);
  });
}

function renderQueueBars(): void {
  const sh = shift;
  if (!sh) return;
  document.querySelectorAll<HTMLElement>('#queue [data-cust]').forEach((el) => {
    const c = sh.queue.find((x) => x.id === Number(el.dataset.cust));
    if (!c) return;
    const mood = 1 - c.waited / c.patience;
    const bar = el.querySelector<HTMLElement>('.wait i')!;
    bar.style.transform = `scaleX(${mood})`;
    bar.classList.toggle('low', mood < 0.3);
    // Redraw the face only when the mood band changes.
    const band = mood > 0.6 ? 'h' : mood > 0.3 ? 'm' : 'l';
    if (el.dataset.band !== band) {
      el.dataset.band = band;
      el.querySelector('.person')!.innerHTML = personSvg(c.face, mood);
    }
  });
}

function renderBurners(): void {
  const sh = shift;
  if (!sh) return;
  $('#burners').innerHTML = sh.burners
    .map(
      (b, i) => `<button class="burner" data-burner="${i}" type="button">
        <span class="dish-slot">${b.dish ? dishSvg(b.dish) : ''}</span>
        <span class="ring"><i></i></span>
        <span class="label"></span>
        <kbd>${BURNER_KEYS[i].toUpperCase()}</kbd>
      </button>`,
    )
    .join('');
  renderBurnerProgress();
}

function renderBurnerProgress(): void {
  const sh = shift;
  if (!sh) return;
  const kept = sh.run.levels.helper > 0;
  document.querySelectorAll<HTMLElement>('#burners [data-burner]').forEach((el) => {
    const b = sh.burners[Number(el.dataset.burner)];
    const state = b.dish ? cookState(b.elapsed, b.cook, kept) : 'empty';
    if (el.dataset.state !== state) {
      el.dataset.state = state;
      el.querySelector('.dish-slot')!.innerHTML = b.dish ? dishSvg(b.dish) : '';
      el.querySelector('.label')!.textContent = state === 'empty' ? 'Free' : state === 'cooking' ? 'Cooking' : state === 'ready' ? 'Serve!' : 'Burnt: tap to scrap';
      el.setAttribute('aria-label', `Burner ${i18n(state)}`);
    }
    const fill = el.querySelector<HTMLElement>('.ring i')!;
    if (state === 'cooking') fill.style.transform = `scaleX(${b.elapsed / b.cook})`;
    else if (state === 'ready') fill.style.transform = kept ? 'scaleX(1)' : `scaleX(${1 - (b.elapsed - b.cook) / 3.2})`;
    else fill.style.transform = 'scaleX(0)';
  });
}
const i18n = (s: string) => ({ empty: 'free', cooking: 'cooking', ready: 'ready to serve', burnt: 'burnt' })[s] ?? s;

function endShift(sh: Shift): void {
  stopShift();
  const report = settleDay(sh.run, {
    spot: sh.spot.id, weather: sh.weather.id, served: sh.served, walked: sh.walked + sh.queue.length, burnt: sh.burnt,
    sales: sh.sales, tips: sh.tips, costs: sh.costs,
  });
  write(KEY.run, sh.run);
  if (report.met) sound.fanfare();
  dayReport(sh.run, report);
}

function dayReport(r: Run, rep: DayReport): void {
  const over = r.day > DAYS;
  window.scrollTo(0, 0);
  app.innerHTML = `
    <section class="screen card-screen">
      <div class="card receipt-card">
        <p class="eyebrow">Day ${rep.day} · ${esc(spot(rep.spot).name)} · ${weatherOf(rep.weather).icon}</p>
        <h2>${rep.met ? 'Goal smashed! ★' : rep.profit > 0 ? 'Not quite the goal' : 'A rough day'}</h2>
        <ul class="receipt">
          <li><span>Served</span><b>${rep.served}</b></li>
          <li><span>Walked off</span><b>${rep.walked}</b></li>
          <li><span>Burnt</span><b>${rep.burnt}</b></li>
          <li><span>Sales</span><b>${money(rep.sales)}</b></li>
          <li><span>Tips</span><b>${money(rep.tips)}</b></li>
          <li><span>Food, fuel &amp; parking</span><b>−${money(rep.costs)}</b></li>
          <li class="total"><span>Profit</span><b class="${rep.profit < 0 ? 'neg' : ''}">${money(rep.profit)}</b></li>
          <li><span>Goal</span><b>${money(rep.goal)} ${rep.met ? '✓' : '✗'}</b></li>
          <li class="total"><span>Cash in the tin</span><b>${money(r.cash)}</b></li>
        </ul>
        ${lostHtml(rep.walked, missedSales(rep), rep.burnt)}
        <p class="tip">${tipFor(rep)}</p>
        <button class="btn primary big" data-go="next" type="button">${over ? 'See the festival list' : `Plan day ${r.day}`}</button>
      </div>
    </section>`;
  app.querySelector('[data-go="next"]')!.addEventListener('click', () => (over ? finale(r) : garage()));
}

/** What slipped away, in pictures. */
function lostHtml(walked: number, missed: number, burnt: number): string {
  if (!walked && !burnt) return '<div class="lost none">Nobody walked off and nothing burnt.</div>';
  return `<div class="lost">
    ${walked ? `<span><b>🚶 ${walked}</b><small>walked off, about ${money(missed)} missed</small></span>` : ''}
    ${burnt ? `<span><b>♨️ ${burnt}</b><small>burnt</small></span>` : ''}
  </div>`;
}

function tipFor(rep: DayReport): string {
  const trouble = mainTrouble([rep]);
  if (trouble === 'burnt') return 'Burnt food cost you most. A kitchen helper takes it off the heat, or tap as soon as a burner says Serve!';
  if (trouble === 'walked') return 'The line was too slow. Another burner, turbo gas or an awning would help, or pick a quieter spot.';
  if (trouble === 'quiet') return 'Quiet day. Pick dishes with ▲ for the crowd, or put up a neon sign.';
  return rep.day >= DAYS ? 'Nice work. That was the last day: on to the festival.' : 'Nice work. Spend some profit in the garage to grow the truck.';
}

/** The week as seven bars against each day's goal, and the one thing to do differently. */
function weekHtml(r: Run): string {
  if (!r.history.length) return '';
  const top = Math.max(...r.history.map((d) => Math.max(d.profit, d.goal)), 1);
  const walked = r.history.reduce((n, d) => n + d.walked, 0);
  const burnt = r.history.reduce((n, d) => n + d.burnt, 0);
  const missed = r.history.reduce((n, d) => n + missedSales(d), 0);
  const trouble = mainTrouble(r.history);
  const next =
    trouble === 'burnt' ? 'Next time: hire the kitchen helper on day 1 or 2.'
    : trouble === 'walked' ? 'Next time: buy turbo gas or a burner early, so the line moves.'
    : trouble === 'quiet' ? 'Next time: go where the crowd is and cook what has ▲ on it.'
    : Object.values(r.levels).some((l) => l > 0) ? 'Next time: try a pricier spot, or learn a new recipe for its crowd.'
    : 'Next time: buy for the truck early, so it pays you back all week.';
  return `<div class="week" aria-label="Profit each day against the goal">${r.history
    .map((d) => `<div class="wday ${d.met ? 'met' : ''}"><small>${money(Math.round(d.profit))}</small><span class="wcol"><i style="height:${Math.max(3, (Math.max(0, d.profit) / top) * 100)}%"></i><u style="bottom:${(d.goal / top) * 100}%"></u></span><small>${weatherOf(d.weather).icon}<br>${d.met ? '★' : d.day}</small></div>`)
    .join('')}</div>
    ${lostHtml(walked, missed, burnt)}
    <p class="next-time">${next}</p>`;
}

function finale(r: Run): void {
  const f = finalRating(r);
  const total = earned(r);
  const best = read<Best | null>(KEY.best, null);
  const isBest = !best || total > (best.earned ?? best.cash);
  if (isBest) write(KEY.best, { cash: r.cash, stars: f.stars, title: f.title, earned: total });
  try {
    localStorage.removeItem(KEY.run);
  } catch {
    /* private mode: nothing was saved */
  }
  run = null;
  sound.fanfare();
  window.scrollTo(0, 0);
  app.innerHTML = `
    <section class="screen card-screen">
      <div class="card">
        <p class="eyebrow">The Street Food Festival</p>
        <h2>${esc(f.title)}</h2>
        <div class="hero small">${truckSvg({ awning: r.levels.awning, sign: Math.max(1, r.levels.sign), burner: r.levels.burner, helper: r.levels.helper })}</div>
        <p class="big-stars">${'★'.repeat(f.stars)}${'☆'.repeat(DAYS - f.stars)}</p>
        <p>You earned <b>${money(total)}</b>. ${f.festival ? 'The festival wants your truck on the main stage!' : f.stall ? `You get a stall at the festival! ${money(round2(FESTIVAL_GOAL - total))} more and it's the main stage.` : `${money(round2(STALL_GOAL - total))} more would have won you a stall.`}</p>
        ${festivalBar(total)}
        ${weekHtml(r)}
        ${isBest ? '<p class="best">New best run!</p>' : ''}
        <button class="btn primary big" data-go="again" type="button">Roll out again</button>
        <button class="btn ghost" data-go="title" type="button">Title</button>
      </div>
    </section>`;
  app.querySelector('[data-go="again"]')!.addEventListener('click', () => {
    run = newRun((Date.now() ^ (Math.random() * 1e9)) >>> 0);
    write(KEY.run, run);
    garage();
  });
  app.querySelector('[data-go="title"]')!.addEventListener('click', title);
}

// ---------- Keys and tab focus ----------
document.addEventListener('keydown', (e) => {
  if (e.key === 'm' || e.key === 'M') return toggleMute();
  const sh = shift;
  if (!sh) return;
  if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') return setPaused(!sh.paused);
  if (sh.paused) return;
  const n = Number(e.key);
  if (n >= 1 && n <= MAX_QUEUE && sh.queue[n - 1]) return startCooking(sh.queue[n - 1].id);
  const b = BURNER_KEYS.indexOf(e.key.toLowerCase());
  if (b >= 0 && b < sh.burners.length) tapBurner(b);
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && shift && !shift.paused) setPaused(true);
});
// Clicking into another window pauses too, and the click that comes back can't press anything.
pauseOnBlur(
  () => shift !== null,
  () => {
    if (shift && !shift.paused) setPaused(true);
  },
);

// Closed on the last day's receipt: the run is finished, so go straight to its result.
if (run && runOver(run)) finale(run);
else title();
