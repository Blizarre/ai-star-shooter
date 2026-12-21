# STAR-X 7

Context: Following all the reports about ai-generated video games, I wanted to see what the modern LLMs were capable of with my own eyes. This was built entirely from the [Google AI Studio](https://aistudio.google.com/) prompt using [Gemini 4 Neon](https://blog.google/innovation-and-ai/models-and-research/gemini-models/introducing-gemini-4-neon/) (soundtrack, sound effects, graphics, code).

A classic 16-bit arcade vertical shoot-'em-up built with React, TypeScript, Tailwind CSS, and HTML5 2D Canvas. Pilot the **STAR-X 7** interceptor across five scrolling biomes—from emerald jungle rivers and floating ocean cities to asteroid belts, prism nebulae, and the heart of an alien armada—upgrading your ship between stages in the **Scrap Hangar**.

![STAR-X 7 Gameplay Screenshot](screenshot1.png)

## Features

- **5-Stage Campaign + Loop 2**: Fight through 5 distinct 16-bit stages, each culminating in a multi-phase boss encounter, with an endless **Loop 2** challenge after victory.
- **4 Swappable Weapons (Up to Lv. 4)**: Unlock and upgrade **Spread Vulcan**, **Plasma Lance**, **Wave Helix**, and **Homing Missiles** on the fly during combat, with matching hardpoint visuals on the STAR-X 7 hull.
- **Scrap Hangar Upgrade Shop**: Spend gold scrap dropped by defeated enemies between stages on weapon unlocks/upgrades, Wingmen drones, Aegis Shield tiers, Scrap Magnet range, EMP refills, and Hull patches.
- **Overdrive & Combo Scoring**: Chain kills to build up to an `×8` multiplier and trigger **Overdrive 2×** mode for boosted score, fire rate, and tempo.
- **16-Bit Web Audio Synthesizer**: Real-time procedural 16-bit FM/wavetable soundtrack across all 5 biomes, title screen, shop, and boss battles—with independent **Music On/Off** and **Master Mute** controls saved locally.
- **Arcade Coins, Lives & Continue**: Insert coins anytime (`INSERT COIN [C]` or key `5`) to add reserve lives up to 9, respawn with full hull and shields, or revive during the classic 9-second `CONTINUE?` countdown—with a **1CC** badge for 1-coin clears.
- **3 Difficulty Tiers & High Scores**: Play on **Cadet**, **Arcade**, or **Ace**, and record 3-letter arcade initials on the persistent local leaderboard.

## Stages & Bosses

| Stage | Sector | Environment | Boss |
| :---: | :--- | :--- | :--- |
| **1** | Emerald Jungle | Canopy Rivers & Ancient Ruins | **IRONCLAD BASTION** — Hovering Siege Dreadnought |
| **2** | Azure Archipelago | Islands, Naval Fleet & Water-City | **CASTOR & POLLUX** — Twin Sea-Skimming Interceptors |
| **3** | Orbital Asteroid Belt | Drift Rocks & Mining Frontier | **CORE-DRILLER** — Armored Space Leviathan |
| **4** | Prism Nebula | Deep Space Crystal Corridor | **AEGIS-9** — The Prism Fortress |
| **5** | Armada Heart | Deep Space Invasion Core | **VESPERA HIVE** — Bio-Mechanical Dread-Queen |

## Controls

| Action | Keyboard | Mouse / Touch |
| :--- | :--- | :--- |
| **Move** | `WASD` or `Arrow Keys` | Click / touch & drag on playfield |
| **Focus Core** (precision speed + hitbox) | `Shift` | — |
| **Swap Weapon** | `1`–`4` or `Q` / `E` | Click weapon dock |
| **EMP Nova Bomb** | `X` or `B` | Right-click or click `EMP [X]` |
| **Insert Coin (+1 Life / Continue)** | `C` or `5` | Title screen `INSERT COIN`, HUD `+COIN`, or Continue modal |
| **Mute All Audio** | `M` | Top-right HUD audio button |
| **Cut Music Only** | — | Home screen `MUSIC: ON/OFF` or HUD music button |
| **Pause / Resume** | `P` or `Esc` | Top-right HUD pause button |
| **Quick Restart** | `R` | Top-right HUD restart button |

## Getting Started

### Prerequisites

- Node.js 20+ and npm

### Install & Run Locally

```bash
npm install
npm run dev
```

The development server runs at `http://localhost:3000`.

### Build, Type-Check & Tests

```bash
# Type-check with TypeScript
npm run lint

# Run pure game-logic & audio unit tests
npx tsx --test src/game/rules.test.ts

# Create a production build in dist/
npm run build
```

## Project Structure

```text
├── index.html                  # App shell & pixel font setup
├── vite.config.ts              # Vite + Tailwind config & asset copy plugin
└── src/
    ├── App.tsx                 # Top-level game phase orchestration & keyboard bindings
    ├── assets/images/          # Active 16-bit biome tiles, fillers & STAR-X 7 hero sprite
    ├── components/
    │   ├── TitleScreen.tsx     # Home screen, difficulty selector & music toggle
    │   ├── GameHud.tsx         # Perimeter HUD, weapon dock, EMP & utility buttons
    │   ├── ScrapHangar.tsx     # Between-stage weapon & support upgrade shop
    │   ├── StatusModal.tsx     # Pause, High Scores & Run Summary modals
    │   └── Icons.tsx           # Custom arcade HUD & title SVG emblems
    └── game/
        ├── engine.ts           # Main 60fps canvas loop, combat, pooled bullets & bosses
        ├── backgrounds.ts      # Paced biome scrolling & starfield renderer
        ├── artAssets.ts        # On-demand biome preloader, feathered tiles & hero extraction
        ├── sprites.ts          # Pre-baked 16-bit procedural enemy, boss & projectile atlas
        ├── audio.ts            # 16-bit Web Audio music sequencer & SFX synthesizer
        ├── rules.ts            # Pure scoring, balance, progression & collision logic
        ├── rules.test.ts       # Node test suite for core game rules & audio engine
        ├── constants.ts        # Stages, weapons, shop pricing & difficulty configs
        └── types.ts            # Shared TypeScript interfaces
```
