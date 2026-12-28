# VoltBrick

**3D Snap-and-Stack Modular Electronics Workbench — LEGO-style circuits with zero loose wires.**

[![Live App](https://img.shields.io/badge/Live_Demo-voltbrick.vercel.app-2563eb?style=for-the-badge)](https://voltbrick.vercel.app/)
[![Tests](https://img.shields.io/badge/Solver_Tests-7%2F7_Passing-16a34a?style=for-the-badge)](#quick-start)
[![License](https://img.shields.io/badge/Built_For-Agora_Edtech_Sprint_(HCM)-0f172a?style=for-the-badge)](#)

![VoltBrick 3D Workbench](docs/screenshots/01-workbench-3d.png)

---

## Overview

Breadboards and jumper wires slow beginners down, tangle easily, and fry components before students understand why a circuit failed. **VoltBrick** replaces loose wiring with **conductive LEGO bricks** stacked vertically stud-to-clutch on an open 3D grid.

Built web-first as a zero-install digital twin, VoltBrick is designed to bridge directly into physical modular LEGO-compatible classroom hardware bundles.

---

## Screenshots

| Live Ohm's Law & Burnout Protection | Motorized 4-Wheel LEGO Rover Car |
| :---: | :---: |
| ![Save the LED Mission](docs/screenshots/02-save-the-led.png) | ![Motorized LEGO Rover Car](docs/screenshots/03-lego-rover-car.png) |
| **330Ω Resistor snapped onto gold studs** (`I = (V − Vf) / R → 20.7 mA`) | **H-Bridge Fwd/Stop/Rev drive** (`+147 mA ↔ −147 mA`) |

| Physical Kit Bill of Materials (BOM) |
| :---: |
| ![Hardware BOM & SKUs](docs/screenshots/04-components-bom.png) |
| Auto-generated hardware SKUs, unit pricing, and CSV export |

---

## Core Capabilities

- **Zero Loose Wires (Vertical Busbar Stacking):** Conductive wire bricks (`1×2`, `1×3`, `1×4`, `1×5`, `L-Corner`, `T-Split`, `1×1 Riser`) snap directly onto gold terminal studs to carry current across layers.
- **Modified Nodal Analysis (MNA) DC Solver:** Computes live node voltages, branch currents, power dissipation, accurate LED Ohm's Law (`I = (V − Vf) / R`), DC fan speed, buzzer pulsing, short-circuit alerts, and LED burnout with rising 3D smoke particles.
- **Motorized LEGO Rover Robotics:** Combine `Car Motor` (`drive_motor`), off-road `Car Wheels` (`wheel_axle`), structural `Chassis` bricks, and a 4-terminal **H-Bridge Polarity Switch** (`FWD / STOP / REV`) to build and drive free-standing LEGO cars across the grid.
- **CAD-Style 3D Navigation:** Live rotating **3D ViewCube** (`FRONT`, `BACK`, `LEFT`, `RIGHT`, `TOP`, `BOTTOM`), `3D Orbit` ↔ `2D Ortho` toggle, live 3D brick preview on sidebar drag, mid-drag `R` rotation, `↑/↓` layer nudging with overlap detection, copy/paste (`Ctrl+C/V/D`), and undo/redo (`Ctrl+Z/Y`).
- **Procedural Tactile Sound Engine:** Zero-dependency Web Audio API synthesizer (`src/engine/sfx.ts`) for ABS LEGO brick snaps, toggle switch clicks, burnout sizzle, mission completion chimes, and live DC Rover motor hum (with a mute toggle in the top bar).
- **2D Schematic, Hardware BOM & Instant Sharing:** Live 2D blueprint view, physical SKU Bill of Materials with CSV export, and zero-backend URL hash sharing (`Send To`).
- **5 Interactive Missions:** Built-in physics-checked challenges from *Save the LED!* to *LEGO Rover Car (Fwd & Rev)*.

---

## Hardware Roadmap & Business Model

VoltBrick pairs a free browser workbench with affordable modular physical kits:

| Tier | Offering | Target Price |
| :--- | :--- | :---: |
| **Free Web Workbench** | 3D simulator, 5 missions, schematic & BOM export | `$0` |
| **Starter Circuit Bundle** | 28 conductive & electronic bricks + mission cards | `$29` |
| **Rover Robotics Bundle** | 45 bricks incl. motorized wheel axles & H-Bridge | `$49` |
| **Expansion Add-On Packs** | Sensors, extra motors, LEDs & structural chassis packs | `$12` |
| **School Lab Pack (20×)** | 20 classroom bundles + curriculum portal | `$490` |

Full market research, hardware cutaway architecture, and 5-year financial projections (NPV, IRR, Payback Period) are included in [docs/pitch-deck.html](docs/pitch-deck.html).

---

## Project Structure

```text
src/
├── components/
│   ├── Viewport3D.tsx       # Three.js / R3F studio, ViewCube, ray-plane drag, RC Remote HUD
│   ├── LegoBrick3D.tsx      # 3D procedural LEGO bricks, glowing LEDs, smoke, spinning wheels
│   ├── TopBar.tsx           # Toolbar, view switcher, audio mute, simulation & share controls
│   ├── ComponentPanel.tsx   # Pointer-drag brick catalog & graded Missions panel
│   ├── InspectorPanel.tsx   # Live brick telemetry, resistance/voltage tuning, layer controls
│   ├── SchematicView.tsx    # Synchronized 2D engineering schematic & netlist
│   ├── BomView.tsx          # Physical SKU Bill of Materials & CSV export
│   └── ShareModal.tsx       # Zero-backend Base64 URL hash sharing
├── engine/
│   ├── solver.ts            # Modified Nodal Analysis (MNA) DC solver + Union-Find netlist
│   ├── solver.test.ts       # Vitest unit test suite (7/7 passing)
│   ├── geometry.ts          # Voxel collision, auto-stacking, stack-locking, vehicle BFS
│   ├── catalog.ts           # Brick specs, dimensions, terminal maps, hardware SKUs
│   ├── brickTextures.ts     # High-DPI CanvasTexture top & side component decals
│   ├── challenges.ts        # 5 interactive physics-graded missions
│   ├── sfx.ts               # Procedural Web Audio API sound engine
│   └── share.ts             # URL hash state encoder/decoder
├── store/
│   └── useWorkbenchStore.ts # Zustand state, undo/redo history, clipboard, audio triggers
└── types/
    └── circuit.ts           # Core circuit & brick TypeScript definitions
```

---

## Quick Start

```bash
npm install
npm run dev      # Start local dev server (http://localhost:5173)
npm test         # Run DC circuit solver & mission unit tests (Vitest)
npm run build    # Type-check & build production bundle
```

### Controls
- **Drag** any brick from the right **LEGO Bricks** panel onto the 3D grid (press **`R`** mid-drag to rotate).
- **Click** Switch, Pushbutton, or H-Bridge levers directly in 3D to toggle power and motor direction.
- **Shortcuts:** `R` rotate · `↑ / ↓` layer stack · `Ctrl+C / Ctrl+V` copy/paste · `Ctrl+D` duplicate · `Delete` remove · `Ctrl+Z / Ctrl+Y` undo/redo · `F` center camera · `Space` play/pause simulation.

---

## Third-Party Libraries & Licenses

- [React](https://react.dev/) (MIT)
- [Vite](https://vitejs.dev/) (MIT)
- [TypeScript](https://www.typescriptlang.org/) (Apache-2.0)
- [Three.js](https://threejs.org/) (MIT)
- [@react-three/fiber](https://github.com/pmndrs/react-three-fiber) & [@react-three/drei](https://github.com/pmndrs/drei) (MIT)
- [Zustand](https://github.com/pmndrs/zustand) (MIT)
- [Tailwind CSS](https://tailwindcss.com/) (MIT)
- [Lucide React](https://lucide.dev/) (ISC)
- [Vitest](https://vitest.dev/) (MIT)
