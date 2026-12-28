# VoltBrick — Hackathon Submission Kit

**Event:** Agora Edtech Sprint (HCM) by VisionTech  
**Deadline:** Dec 29, 2026 @ 5:00 AM GMT+7  
**Live Demo:** https://voltbrick.vercel.app/  
**Repository:** https://github.com/adsp17/Hackanton-Agora-Edtech-Sprint-HCM-

---

## 1. Demo Video Script (Target: ~110 Seconds)

Record your screen at 1080p (e.g., OBS Studio / Loom / Win+G) with the app open at `http://localhost:5173` (or your deployed live URL) and browser zoomed to 100%.

### Shot-by-Shot Timeline

| Time | On-Screen Action | Voiceover Narration (English) |
| :--- | :--- | :--- |
| **0:00–0:14** | Open **Switched LED Flashlight** in 3D Orbit, slowly orbit around the glossy LEGO bricks & glowing green LED. | *"Learning electronics shouldn't start with tangled breadboards and fried LEDs. Meet VoltBrick — LEGO for electronics, starting as a 3D web workbench with a roadmap to real snap-together hardware kits."* |
| **0:14–0:35** | Click the **ViewCube** (`TOP`, `FRONT`, `ISO`) and toggle `3D Orbit` ↔ `2D Ortho`. Click the blue **Switch lever** in 3D to turn the green LED OFF and ON. | *"Every component is a modular LEGO brick with printed symbols and polarity marks — even the wires are conductive bricks you stack directly onto gold studs. You can inspect from any angle using the live 3D ViewCube, flip switches in real time, and watch live Ohm's Law math update instantly."* |
| **0:35–0:55** | Switch right panel to **Missions → `01 Save the LED!`**. Watch red LED **burn out with 3D smoke (`430mA`)**. Delete amber wire `W2`, drag a **Resistor Brick** from panel, press **`R`** mid-drag to rotate, drop it onto the gold studs → LED turns safe & glows! | *"VoltBrick runs a real Modified Nodal Analysis DC solver. Connect an LED straight to 9 volts and it burns out with rising smoke. Drop a 330-ohm Resistor Brick right onto the studs using live rotation, and current drops safely to a glowing level."* |
| **0:55–1:20** | Load **Missions → `05 LEGO Rover Car (Fwd & Rev)`**. Switch to **`LOW`** angle. Click **`FWD ▶`**, **`■ STOP`**, **`◀ REV`** on the top RC Remote and watch the chunky rubber-tire LEGO car drive smoothly back & forth while current flips `+147 mA` ↔ `−147 mA`! | *"And it's not just flat circuits — with our motorized off-road wheel axle and 4-terminal H-Bridge direction switch, students build and drive free-standing LEGO cars straight across the studio floor, seeing current polarity reverse in real time."* |
| **1:20–1:38** | Click **Schematic** tab (show auto-generated blueprint), then **Components** tab (show SKU BOM table, `$39` Starter Kit, CSV export). Click **Send To** to show zero-backend share link. | *"One click converts any 3D build into a 2D engineering schematic and a hardware Bill of Materials with SKUs and CSV export. Students share exact 3D builds via a single URL."* |
| **1:38–1:50** | End on cover slide of `pitch-deck.html` or back on orbiting LEGO Rover Car. | *"Build online free with zero hardware risk, then ship modular VoltBrick kits to classrooms. That's VoltBrick — thank you!"* |

---

## 2. Devpost Copy-Paste Content (Submission `#1369892`)

### Project Name
**VoltBrick**

### Elevator Pitch (Tagline)
LEGO for electronics: build, simulate, and drive circuits in 3D with zero loose wires — then export them as physical modular hardware kits.

### Inspiration
Traditional electronics kits overwhelm beginners with tangled jumper wires, invisible breadboard connections, and fragile components that burn out on the first mistake. We wanted electronics to feel as intuitive as snapping LEGO bricks together — starting on the web so any student can learn free before transitioning to physical classroom kits.

### What It Does
**VoltBrick** is a browser-based 3D modular electronics workbench where **even the wires are conductive LEGO bricks** stacked vertically across layers:
- **Zero Loose Wires (Pure Stud-to-Stud Stacking):** Conductive busbar bricks (`1×2`, `1×3`, `1×4`, `1×5`, `L-Corner`, `T-Split`, `1×1 Riser`) connect automatically across gold terminal studs.
- **Real DC Circuit Solver (MNA):** Computes live voltages, currents, power, LED forward-voltage glow, accurate **Ohm's Law (`I = (V − Vf) / R`)**, buzzer pulsing, fan speed, short-circuit warnings, and **LED burnout with 3D smoke particles**.
- **Motorized LEGO Rover Cars:** Off-road rubber-tire `Car Motor` axles with Red (`+`) and Black (`−`) studs pair with a 4-terminal **H-Bridge Polarity Switch (`FWD / STOP / REV`)** to drive assembled LEGO cars across an infinite studio floor.
- **Autodesk Fusion 360-Style Controls:** Live rotating 3D ViewCube, `3D Orbit` ↔ `2D Ortho` switching, pure PointerEvent drag-and-drop with live `R` rotation, `↑/↓` layer stacking with visual overlap warnings, copy/paste/duplicate, undo/redo, and `F` Center on Build.
- **Schematic + Hardware Kit BOM:** Synchronized 2D engineering schematic and SKU-level Bill of Materials with CSV export.
- **Zero-Backend Classroom Sharing:** Share exact 3D builds via URL hash (`Send To`), plus 5 auto-graded STEM missions.

### Business Model & Monetization
- **Free Web Digital Twin ($0):** Viral student adoption & demand validation with zero hardware manufacturing risk.
- **School SaaS ($299 / school / yr):** Curriculum packs, teacher auto-grading dashboard, and lab templates.
- **Physical VoltBrick Kits (~60% target gross margin):** Starter Kit ($39) & Classroom Bundle of 20 kits ($650) with spring-loaded brass stud contacts and QR-paired web missions.

### How We Built It
- **Frontend & 3D Engine:** React 19, TypeScript, Vite, Three.js, `@react-three/fiber`, `@react-three/drei`, Tailwind CSS
- **State & Physics:** Zustand, custom Modified Nodal Analysis DC solver with Gaussian elimination, procedural CanvasTexture brick decals
- **Testing:** Vitest (7/7 unit tests covering Ohm's Law, LED burnout, switches, short circuits, H-Bridge polarity reversal, and zero voxel collisions across all 5 missions)

### Challenges We Ran Into
1. **Pure 3D Drag & Mid-Drag Rotation:** Native HTML5 drag-and-drop swallows keyboard `keydown` events in Chrome/Edge; replacing it with a custom `PointerEvent` + mathematical `THREE.Plane` raycaster unlocked silky 60 FPS dragging with live `R` rotation and zero ghost cards.
2. **Stacked Camera & Collision UX:** Fixed dynamic camera re-centering interference with the rotating 3D ViewCube, added real LEGO stack-locking (`hasBrickStackedAbove`), and replaced raw Z-fighting with translucent red wireframe overlap warnings.
3. **Accurate LED Education Math:** Upgraded the live Ohm's Law readout from total apparent resistance to `I = (V − Vf) / R` per LED color forward voltage.

### What's Next (Hardware Roadmap)
1. **Pilot Phase:** Deploy free web workbench to STEM classrooms and analyze BOM exports to validate top brick SKUs.
2. **Physical Prototypes:** 3D-printed ABS bricks with spring-loaded brass stud contacts piloted across schools in Ho Chi Minh City & ASEAN.
3. **Smart MCU Bricks:** Injection-molded Starter/Rover Kits plus ESP32/micro:bit brick modules bridging electronics to coding & IoT.

### Built With
`react` `typescript` `vite` `three.js` `react-three-fiber` `zustand` `tailwindcss` `vitest`

### Third-Party Libraries & Attribution
- React (MIT), Vite (MIT), TypeScript (Apache-2.0), Three.js (MIT), `@react-three/fiber` & `@react-three/drei` (MIT), Zustand (MIT), Tailwind CSS (MIT), Lucide React (ISC), Vitest (MIT).
