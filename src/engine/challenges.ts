import type { ChallengeDef } from '../types/circuit';

export const CHALLENGES: ChallengeDef[] = [
  {
    id: 'save-the-led',
    number: '01',
    title: 'Save the LED!',
    difficulty: 'Beginner',
    concept: "Ohm's Law (I = V / R)",
    goal: 'The red LED is burning out because the Amber Wire Brick connects 9V straight to LED (+). Delete W2 and snap a 330Ω Resistor Brick across those same studs!',
    hint: 'Click the amber vertical Wire Brick (W2), press Delete, then add a Resistor Brick, press R once to rotate vertical, and drop it on top of S1(b) and D1(+).',
    bricks: [
      // Layer 0 components (centered around gx=11, gz=7)
      { id: 'b1', kind: 'battery_9v', label: 'B1', gx: 7, gz: 5, layer: 0, rotation: 0, voltage: 9 },
      { id: 's1', kind: 'switch', label: 'S1', gx: 10, gz: 5, layer: 0, rotation: 0, switchClosed: true },
      { id: 'd1', kind: 'led', label: 'D1', gx: 10, gz: 7, layer: 0, rotation: 2, ledColor: '#ef4444' },
      // Layer 1 stacked conductive wire bricks
      { id: 'w1', kind: 'wire_1x3', label: 'W1', gx: 8, gz: 5, layer: 1, rotation: 0, color: '#dc2626' },
      { id: 'w2', kind: 'wire_1x3', label: 'W2', gx: 12, gz: 5, layer: 1, rotation: 1, color: '#d97706' },
      { id: 'w3', kind: 'wire_1x3', label: 'W3', gx: 8, gz: 7, layer: 1, rotation: 0, color: '#334155' },
    ],
    evaluate: (bricks, sim) => {
      const hasResistor = bricks.some((b) => b.kind === 'resistor');
      const ledOk = bricks
        .filter((b) => b.kind === 'led')
        .every((b) => sim.bricks[b.id]?.status === 'ok');
      const ledLit = bricks.some(
        (b) => b.kind === 'led' && (sim.bricks[b.id]?.currentMa ?? 0) >= 2,
      );
      const passed = hasResistor && ledOk && ledLit && !sim.hasShortCircuit;
      return {
        passed,
        feedback: passed
          ? 'Awesome! Your stacked Resistor Brick protected the LED in the safe glow zone.'
          : 'LED is overcurrent! Replace the amber Wire Brick W2 with a 330Ω Resistor Brick.',
        checklist: [
          { label: 'Resistor Brick snapped in loop', done: hasResistor },
          { label: 'LED glowing safely (< 35 mA)', done: ledOk && ledLit },
          { label: 'No short circuit', done: !sim.hasShortCircuit },
        ],
      };
    },
  },
  {
    id: 'starter-led-switch',
    number: '02',
    title: 'Switched LED Flashlight',
    difficulty: 'Beginner',
    concept: 'Stacked LEGO Series Loop',
    goal: 'Zero loose wires — pure snap-and-stack LEGO electronics! Click the blue Toggle Switch Brick (S1) in 3D to flip the green LED ON and OFF.',
    hint: 'Drag any Wire Brick off its gold studs to break the circuit, then drop it back on top to reconnect!',
    bricks: [
      // Layer 0 components (centered around gx=11, gz=7)
      { id: 'b1', kind: 'battery_9v', label: 'B1', gx: 7, gz: 5, layer: 0, rotation: 0, voltage: 9 },
      { id: 's1', kind: 'switch', label: 'S1', gx: 10, gz: 5, layer: 0, rotation: 0, switchClosed: true },
      { id: 'r1', kind: 'resistor', label: 'R1', gx: 13, gz: 5, layer: 0, rotation: 1, resistance: 330 },
      { id: 'd1', kind: 'led', label: 'D1', gx: 10, gz: 7, layer: 0, rotation: 2, ledColor: '#22c55e' },
      // Layer 1 stacked conductive wire bricks bridging gold terminal studs
      { id: 'w1', kind: 'wire_1x3', label: 'W1', gx: 8, gz: 5, layer: 1, rotation: 0, color: '#dc2626' },
      { id: 'w2', kind: 'wire_1x2', label: 'W2', gx: 12, gz: 5, layer: 1, rotation: 0, color: '#2563eb' },
      { id: 'w3', kind: 'wire_1x2', label: 'W3', gx: 12, gz: 7, layer: 1, rotation: 0, color: '#16a34a' },
      { id: 'w4', kind: 'wire_1x3', label: 'W4', gx: 8, gz: 7, layer: 1, rotation: 0, color: '#334155' },
    ],
    evaluate: (bricks, sim) => {
      const hasSwitch = bricks.some((b) => b.kind === 'switch');
      const ledLit = bricks.some(
        (b) => b.kind === 'led' && sim.bricks[b.id]?.status === 'ok',
      );
      const passed = hasSwitch && ledLit && !sim.hasShortCircuit;
      return {
        passed,
        feedback: passed
          ? 'Circuit live! Try clicking S1 to toggle power, or switch to FRONT view to inspect the stacked layers.'
          : 'Click Switch S1 to turn it ON and close the circuit loop.',
        checklist: [
          { label: 'Switch Brick in series', done: hasSwitch },
          { label: 'Green LED safely glowing', done: ledLit },
          { label: 'No safety warnings', done: sim.activeWarnings.length === 0 },
        ],
      };
    },
  },
  {
    id: 'parallel-duo',
    number: '03',
    title: '3D Parallel LED + Fan Tower',
    difficulty: 'Easy',
    concept: 'Multi-Layer Parallel Buses',
    goal: 'Notice how Layer 1 & Layer 2 Conductive Wire Bricks bridge across each other in 3D to power a Cyan LED and a spinning DC Fan Motor simultaneously!',
    hint: 'Switch to FRONT or LOW camera angle to see the 3-layer LEGO busbar architecture.',
    bricks: [
      // Layer 0 components (centered around gx=11, gz=7)
      { id: 'b1', kind: 'battery_9v', label: 'B1', gx: 6, gz: 5, layer: 0, rotation: 0, voltage: 9 },
      { id: 'r1', kind: 'resistor', label: 'R1', gx: 9, gz: 5, layer: 0, rotation: 0, resistance: 330 },
      { id: 'd1', kind: 'led', label: 'D1', gx: 12, gz: 5, layer: 0, rotation: 1, ledColor: '#06b6d4' },
      { id: 'm1', kind: 'motor', label: 'M1', gx: 15, gz: 5, layer: 0, rotation: 1 },
      // Layer 1 wire bridges
      { id: 'w1', kind: 'wire_1x3', label: 'W1', gx: 7, gz: 5, layer: 1, rotation: 0, color: '#dc2626' },
      { id: 'w2', kind: 'wire_1x2', label: 'W2', gx: 11, gz: 5, layer: 1, rotation: 0, color: '#d97706' },
      { id: 'w4', kind: 'wire_1x5', label: 'W4', gx: 8, gz: 4, layer: 1, rotation: 0, color: '#dc2626' },
      { id: 'w6', kind: 'wire_1x2', label: 'W6', gx: 15, gz: 4, layer: 1, rotation: 1, color: '#dc2626' },
      { id: 'w7', kind: 'wire_1x4', label: 'W7', gx: 12, gz: 7, layer: 1, rotation: 0, color: '#334155' },
      { id: 'w8', kind: 'wire_1x5', label: 'W8', gx: 7, gz: 7, layer: 1, rotation: 0, color: '#334155' },
      // Layer 2 stacked 3D jumpers
      { id: 'w3', kind: 'wire_1x2', label: 'W3', gx: 8, gz: 4, layer: 2, rotation: 1, color: '#dc2626' },
      { id: 'w5', kind: 'wire_1x4', label: 'W5', gx: 12, gz: 4, layer: 2, rotation: 0, color: '#dc2626' },
      { id: 'w9', kind: 'wire_1x2', label: 'W9', gx: 11, gz: 7, layer: 2, rotation: 0, color: '#334155' },
    ],
    evaluate: (bricks, sim) => {
      const ledOk = bricks.some(
        (b) => b.kind === 'led' && sim.bricks[b.id]?.status === 'ok',
      );
      const motorOk = bricks.some(
        (b) => b.kind === 'motor' && sim.bricks[b.id]?.status === 'ok',
      );
      const passed = ledOk && motorOk && !sim.hasShortCircuit;
      return {
        passed,
        feedback: passed
          ? 'Both parallel branches energized! Layer 2 red busbar bridges power cleanly to the motor.'
          : 'Make sure both LED and DC Motor are stacked onto the + and − Wire Brick rails.',
        checklist: [
          { label: 'Cyan LED branch lit safely', done: ledOk },
          { label: 'DC Fan Motor spinning', done: motorOk },
          { label: 'No short circuit', done: !sim.hasShortCircuit },
        ],
      };
    },
  },
  {
    id: 'alarm-button',
    number: '04',
    title: 'Pushbutton Alarm Stack',
    difficulty: 'Intermediate',
    concept: 'Tactile Buzzer Loop',
    goal: 'Press the red Pushbutton Brick (SW1) in 3D to trigger the Piezo Buzzer Brick through a 220Ω current-limiting Resistor Brick.',
    hint: 'Click the red Pushbutton cap in 3D or toggle it from the Inspector panel.',
    bricks: [
      // Layer 0 components (centered around gx=11, gz=7)
      { id: 'b1', kind: 'battery_9v', label: 'B1', gx: 7, gz: 5, layer: 0, rotation: 0, voltage: 9 },
      { id: 'btn1', kind: 'pushbutton', label: 'SW1', gx: 10, gz: 5, layer: 0, rotation: 0, switchClosed: true },
      { id: 'bz1', kind: 'buzzer', label: 'BZ1', gx: 13, gz: 5, layer: 0, rotation: 1 },
      { id: 'r1', kind: 'resistor', label: 'R1', gx: 10, gz: 7, layer: 0, rotation: 2, resistance: 220 },
      // Layer 1 wire bridges
      { id: 'w1', kind: 'wire_1x3', label: 'W1', gx: 8, gz: 5, layer: 1, rotation: 0, color: '#dc2626' },
      { id: 'w2', kind: 'wire_1x2', label: 'W2', gx: 12, gz: 5, layer: 1, rotation: 0, color: '#7c3aed' },
      { id: 'w3', kind: 'wire_1x2', label: 'W3', gx: 12, gz: 7, layer: 1, rotation: 0, color: '#2563eb' },
      { id: 'w4', kind: 'wire_1x3', label: 'W4', gx: 8, gz: 7, layer: 1, rotation: 0, color: '#334155' },
    ],
    evaluate: (bricks, sim) => {
      const bzOk = bricks.some(
        (b) => b.kind === 'buzzer' && sim.bricks[b.id]?.status === 'ok',
      );
      return {
        passed: bzOk,
        feedback: bzOk
          ? 'Alarm sounding! Try clicking R1 and raising its resistance to see current drop.'
          : 'Press Pushbutton SW1 to close the circuit and trigger the Buzzer.',
        checklist: [
          { label: 'Pushbutton Brick installed', done: bricks.some((b) => b.kind === 'pushbutton') },
          { label: 'Buzzer Brick energized', done: bzOk },
        ],
      };
    },
  },
  {
    id: 'lego-rover-car',
    number: '05',
    title: 'LEGO Rover Car (Fwd & Rev)',
    difficulty: 'Easy',
    concept: 'Free-Standing LEGO Vehicle',
    goal: 'Built purely from LEGO bricks with iconic chunky off-road wheel axles! Flip the blue H-Bridge Switch (or the top RC Remote) between FWD, STOP, and REV to drive your LEGO car across the studio floor!',
    hint: 'Look at the front motorized wheel axle — Red (+) and Black (−) studs power the built-in motor directly!',
    bricks: [
      // Layer 0: Rear 2x3 Off-Road Wheels + 9V Power Core + H-Bridge Cockpit + Front 2x3 Motorized Wheels
      { id: 'wa1', kind: 'wheel_axle', label: 'AX1', gx: 6, gz: 5, layer: 0, rotation: 1 },
      { id: 'b1', kind: 'battery_9v', label: 'B1', gx: 8, gz: 5, layer: 0, rotation: 0, voltage: 9 },
      { id: 'swd', kind: 'polarity_switch', label: 'H1', gx: 10, gz: 5, layer: 0, rotation: 0, driveMode: 'fwd' },
      { id: 'dm1', kind: 'drive_motor', label: 'DM1', gx: 12, gz: 5, layer: 0, rotation: 1 },
      // Layer 1: Red Structural Hood + Side Conductive Wire Rails locking all 4 blocks into 1 solid car!
      { id: 'ch1', kind: 'chassis_2x3', label: 'CH1', gx: 7, gz: 5, layer: 1, rotation: 0, color: '#e11d48' },
      { id: 'w1', kind: 'wire_1x2', label: 'W1', gx: 9, gz: 5, layer: 1, rotation: 0, color: '#dc2626' },
      { id: 'w2', kind: 'wire_1x2', label: 'W2', gx: 9, gz: 7, layer: 1, rotation: 0, color: '#334155' },
      { id: 'w3', kind: 'wire_1x3', label: 'W3', gx: 11, gz: 5, layer: 1, rotation: 0, color: '#dc2626' },
      { id: 'w4', kind: 'wire_1x3', label: 'W4', gx: 11, gz: 7, layer: 1, rotation: 0, color: '#334155' },
      // Layer 2: Sporty Yellow LEGO Rear Spoiler Bar
      { id: 'ch2', kind: 'chassis_1x3', label: 'CH2', gx: 7, gz: 5, layer: 2, rotation: 1, color: '#eab308' },
    ],
    evaluate: (bricks, sim) => {
      const dm = bricks.find((b) => b.kind === 'drive_motor');
      const tel = dm ? sim.bricks[dm.id] : null;
      const moving = Boolean(tel && Math.abs(tel.currentMa) >= 10);
      const dir = tel && tel.currentMa > 0 ? 'FORWARD ▶' : tel && tel.currentMa < 0 ? 'REVERSE ◀' : 'STOPPED';
      return {
        passed: moving && !sim.hasShortCircuit,
        feedback: moving
          ? `Rover driving ${dir} (${tel!.currentMa > 0 ? '+' : ''}${tel!.currentMa.toFixed(0)} mA)! Flip H1 to reverse direction.`
          : 'Switch H1 to FWD or REV to drive your LEGO Rover Car.',
        checklist: [
          { label: 'Drive Motor Wheel Brick mounted', done: Boolean(dm) },
          { label: 'H-Bridge Fwd/Rev Switch connected', done: bricks.some((b) => b.kind === 'polarity_switch') },
          { label: 'Rover powered & rolling', done: moving && !sim.hasShortCircuit },
        ],
      };
    },
  },
];
