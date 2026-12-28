# VoltBrick — 3D Snap-and-Stack Modular Electronics Workbench

**True LEGO-style electronics with zero loose wires: even the wires are conductive LEGO bricks you stack directly onto component studs.**

- **Live Demo:** https://voltbrick.vercel.app/
- **Event:** **Agora Edtech Sprint (HCM)** by VisionTech

---

## Why VoltBrick?

Traditional breadboards and jumper wires intimidate beginners, tangle fast, and burn out real parts during classroom experiments. **VoltBrick** reimagines electronics education as a **100% modular, snap-and-stack 3D LEGO workbench** that scales seamlessly from a free web digital twin to physical classroom hardware kits.

### Key Features
- **Zero Loose Wires — Pure Stud-to-Stud Stacking:** Every wire (`1×2`, `1×3`, `1×4`, `1×5`, `L-Corner`, `T-Split`, `1×1 Riser`) is a conductive LEGO brick. Stack a Wire Brick onto two gold terminal studs and current flows vertically across layers automatically.
- **Iconic Printed LEGO Bricks + Structural Building:** High-DPI top and side component markings, resistor color codes, polarity badges (`+` / `−`), draggable thin baseplates (`Plate 6×4`, `Plate 10×6`), and structural `Chassis` blocks on an **open infinite 3D grid**.
- **Motorized LEGO Rover Cars (Forward / Stop / Reverse):** Built-in `Car Motor` (`drive_motor`) and matching off-road `Car Wheels` (`wheel_axle`) pair with a 4-terminal **H-Bridge Polarity Switch (`FWD / STOP / REV`)** so students can build and drive actual LEGO cars right in the browser.
- **Real DC Circuit Solver (Modified Nodal Analysis):** Gaussian-elimination nodal solver computes live voltages, branch currents, power dissipation, **accurate LED Ohm's Law (`I = (V − Vf) / R`)**, DC fan speed, buzzer pulsing, short-circuit detection, and **LED burnout with rising 3D smoke particles**.
- **Autodesk Fusion 360-Style Controls:** Live rotating **3D ViewCube** (`FRONT`, `BACK`, `LEFT`, `RIGHT`, `TOP`, `BOTTOM`), `3D Orbit` / `2D Ortho` projection toggle, `R` rotate mid-drag, `↑/↓` layer stacking with visual red overlap warning, `Ctrl+C / Ctrl+V / Ctrl+D`, `Ctrl+Z / Ctrl+Y`, and `F` Center on Build.
- **Auto-Generated Blueprint & Physical Kit BOM:** Synchronized 2D **Schematic Blueprint** and **Bill of Materials** (SKUs, unit pricing, CSV export) bridging straight into the SaaS + Hardware business model.
- **Zero-Backend Classroom Sharing:** Share exact 3D LEGO builds via URL hash (`Send To`), no account required.
- **5 Guided Interactive Missions:** Live physics-graded lessons including *Save the LED!* and *LEGO Rover Car (Fwd & Rev)*.

---

## Business Model (SaaS + Hardware)

1. **Free Web Digital Twin:** Zero hardware CAC and viral student adoption before manufacturing tooling.
2. **School SaaS ($299 / school / yr):** Curriculum packs, auto-graded STEM missions, and instant lab sharing.
3. **Physical VoltBrick Kits (~60% target gross margin):** Starter Kit ($39) & Classroom Bundle of 20 kits ($650) with QR-paired web missions.

---

## Quick Start

```bash
npm install
npm run dev      # Start local dev server (http://localhost:5173)
npm test         # Run DC circuit solver & mission unit tests (Vitest)
npm run build    # Type-check & build production bundle
```

### Keyboard & Mouse Controls
- **Drag** any brick from the right **LEGO Bricks** panel straight onto the 3D studio grid (press **`R`** mid-drag to rotate!).
- **Drag** existing top bricks smoothly with zero-jitter ray-plane tracking; bricks underneath a stack are safely locked for inspection.
- **Click** Switch, Pushbutton, or H-Bridge levers directly in 3D to control power & motor direction.
- **Shortcuts:** `R` rotate · `↑ / ↓` layer stack · `Ctrl+C / Ctrl+V` copy/paste · `Ctrl+D` duplicate · `Delete` remove · `Ctrl+Z / Ctrl+Y` undo/redo · `F` center view · `Space` play/pause simulation.

---

## Third-Party Libraries & Attribution

- [React](https://react.dev/) (MIT)
- [Vite](https://vitejs.dev/) (MIT)
- [TypeScript](https://www.typescriptlang.org/) (Apache-2.0)
- [Three.js](https://threejs.org/) (MIT)
- [@react-three/fiber](https://github.com/pmndrs/react-three-fiber) & [@react-three/drei](https://github.com/pmndrs/drei) (MIT)
- [Zustand](https://github.com/pmndrs/zustand) (MIT)
- [Tailwind CSS](https://tailwindcss.com/) (MIT)
- [Lucide React](https://lucide.dev/) (ISC)
- [Vitest](https://vitest.dev/) (MIT)
