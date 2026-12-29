# Food Truck

An original business sim for the browser. You have seven days and one small truck. Each morning you check the forecast, pick where to park and plan the menu. Then the window opens and the line starts forming: cook fast, serve before the food burns, and spend the profit on a better truck. Earn $250 in the week for a stall at the Street Food Festival, or $600 for the main stage. Money spent on the truck still counts.

**Status: Playable v1.** One complete run on desktop and phone (375×812 touch): planning, cooking, daily goals, upgrades, new recipes, saves and a final rating. It has been played by scripted headless browser runs only, not yet by a person.

Play: https://zach-shirley.github.io/food-truck/

## How to play

1. **Plan the day.** The forecast covers all seven days. Pick a spot: Campus Quad, Office Park, Boardwalk Pier (from day 2) or Night Market (from day 3). Each crowd likes different food and pays differently, and the weather shifts what people crave (cold drinks on a scorcher, hot food in the rain). Dishes marked ▲ suit today's crowd and ▼ don't. A better menu fit brings more customers.
2. **Set prices.** Cheap brings more people for less money; Premium does the opposite.
3. **Cook.** Customers queue up with their order above their heads. Tap one to put their dish on a free burner. When the burner glows **Serve!**, tap it to hand the food over. Leave it too long and it burns; tap to scrape it off and cook again.
4. **Keep the line moving.** Each customer has a patience bar. Quick service earns a tip; slow service earns nothing, and an empty bar means they walk off. When the line is six deep, newcomers don't even join.
5. **Grow.** After each day, spend profit in the garage: extra burners, turbo gas, a striped awning (more patience), a neon sign (more customers), a bigger fridge (more dishes on the menu), a kitchen helper (nothing burns, then finished food is handed over for you) and five recipes to learn. Upgrades that answer yesterday's trouble are marked.

Every day has a profit goal (fuel, parking and ingredients come out first). Meeting it earns a star. The final rating looks at your stars and what the week earned, and shows each day against its goal and what slipped away.

Keys on desktop: `1`–`6` start cooking for a customer, `Q` `W` `E` `R` tap burners, `P` or `Esc` pauses, `M` mutes. The game also pauses itself when you switch tabs.

Saves are kept in your browser (`localStorage` keys starting with `food-truck:`). A run is saved at the start of every day, so you can close the tab and continue later.

## Development

```
npm install
npm run dev      # http://127.0.0.1:5371
npm test         # rules and scoring unit tests (Vitest)
npm run build    # type check and build to dist/
```

The rules (demand, menu fit, cooking windows, money, goals) live in `src/sim.ts` with no DOM code, and are covered by `tests/sim.test.ts`. Data for dishes, spots, weather and upgrades is in `src/data.ts`. All paths are relative, so the build runs from any folder (GitHub Pages, or `/play/food-truck/` on a game hub).

## Attribution

- Made by Zach Shirley with AI assistance (Claude Code).
- **Art:** the truck, dishes, customers and favicon are hand-written SVG generated in code. No third-party images.
- **Sound:** short effects synthesised live with the Web Audio API (`src/audio.ts`). No audio files.
- **Dev dependencies:** Vite, TypeScript and Vitest.

## Deployment

GitHub Pages, built by GitHub Actions (`.github/workflows/pages.yml`) on every push to `main`.

## License

No license. All rights reserved; source is public to read.
