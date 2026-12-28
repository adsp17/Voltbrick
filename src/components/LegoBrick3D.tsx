import { useMemo, useRef, useState } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import type { BrickInstance, BrickSimTelemetry } from '../types/circuit';
import { BRICK_MAP, formatResistance } from '../engine/catalog';
import { getBrickDecals, getEffectiveBrickColor } from '../engine/brickTextures';
import {
  BRICK_HEIGHT,
  STUD_HEIGHT,
  getRotatedCells,
  layerToBottomY,
  studToWorldXZ,
} from '../engine/geometry';

export interface VehicleMotionState {
  dx: number;
  dz: number;
  /** Signed wheel angular velocity (rad/s) for spinning tires in sync */
  wheelSpin: number;
}

interface LegoBrick3DProps {
  brick: BrickInstance;
  telemetry?: BrickSimTelemetry;
  floorY: number;
  vehicleLiftY: number;
  isSimulating: boolean;
  isSelected: boolean;
  isDragging: boolean;
  isPinned: boolean;
  isOverlapping: boolean;
  dragWorldRef: React.MutableRefObject<{ x: number; z: number } | null>;
  vehicleMotionRef: React.MutableRefObject<Record<string, VehicleMotionState>>;
  showLabels: boolean;
  onSelect: (id: string) => void;
  onStartDrag: (id: string, clickPoint: THREE.Vector3, brickCenterX: number, brickCenterZ: number) => void;
  onToggleSwitch: (id: string) => void;
  onCycleDriveMode: (id: string) => void;
}

/** Rising smoke particles when an LED brick burns out */
function SmokeEffect({ active }: { active: boolean }) {
  const puffs = useRef<(THREE.Mesh | null)[]>([]);
  const seeds = useMemo(
    () =>
      Array.from({ length: 6 }, (_, i) => ({
        phase: i * 0.16,
        ox: Math.sin(i * 2.4) * 0.14,
        oz: Math.cos(i * 1.9) * 0.14,
      })),
    [],
  );

  useFrame((state) => {
    if (!active) return;
    const t = state.clock.elapsedTime;
    puffs.current.forEach((mesh, i) => {
      if (!mesh) return;
      const p = (t * 0.85 + seeds[i].phase) % 1;
      mesh.position.set(
        seeds[i].ox + Math.sin(t * 2 + i) * 0.08,
        0.35 + p * 1.35,
        seeds[i].oz + Math.cos(t * 1.7 + i) * 0.08,
      );
      mesh.scale.setScalar(0.09 + p * 0.23);
      (mesh.material as THREE.MeshStandardMaterial).opacity = (1 - p) * 0.68;
    });
  });

  if (!active) return null;
  return (
    <group>
      {seeds.map((_, i) => (
        <mesh
          key={i}
          ref={(el) => {
            puffs.current[i] = el;
          }}
        >
          <sphereGeometry args={[1, 10, 10]} />
          <meshStandardMaterial color="#334155" transparent opacity={0.5} depthWrite={false} />
        </mesh>
      ))}
    </group>
  );
}

/** Flush LEGO turntable rotor cap for DC Motor bricks */
function LegoTurntableRotor({ speed }: { speed: number }) {
  const rotorRef = useRef<THREE.Group>(null);
  useFrame((_, delta) => {
    if (!rotorRef.current || speed <= 0.02) return;
    rotorRef.current.rotation.y += delta * (4 + speed * 26);
  });

  return (
    <group ref={rotorRef} position={[0, BRICK_HEIGHT / 2 + 0.09, 0]}>
      <mesh castShadow>
        <cylinderGeometry args={[0.36, 0.38, 0.12, 20]} />
        <meshStandardMaterial color="#0f172a" roughness={0.3} metalness={0.4} />
      </mesh>
      {[0, 1, 2, 3].map((idx) => (
        <mesh
          key={idx}
          rotation={[0, (idx * Math.PI) / 2, 0]}
          position={[
            Math.cos((idx * Math.PI) / 2) * 0.34,
            0.05,
            -Math.sin((idx * Math.PI) / 2) * 0.34,
          ]}
        >
          <boxGeometry args={[0.42, 0.05, 0.14]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.22} />
        </mesh>
      ))}
    </group>
  );
}

/** Acoustic pulse ring for energized Buzzer brick */
function BuzzerPulse({ active }: { active: boolean }) {
  const ringRef = useRef<THREE.Mesh>(null);
  useFrame((state) => {
    if (!ringRef.current || !active) return;
    const p = (state.clock.elapsedTime * 2.4) % 1;
    const s = 0.45 + p * 0.85;
    ringRef.current.scale.set(s, s, 1);
    ringRef.current.position.y = BRICK_HEIGHT / 2 + 0.22 + p * 0.32;
    (ringRef.current.material as THREE.MeshBasicMaterial).opacity = (1 - p) * 0.72;
  });

  if (!active) return null;
  return (
    <mesh ref={ringRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, BRICK_HEIGHT / 2 + 0.25, 0]}>
      <ringGeometry args={[0.34, 0.43, 28]} />
      <meshBasicMaterial color="#c084fc" transparent opacity={0.65} side={THREE.DoubleSide} />
    </mesh>
  );
}

/** Animated glowing current beads gliding directly along energized Wire LEGO Bricks */
function WireEnergyPulse({
  cells,
  active,
}: {
  cells: { lx: number; lz: number }[];
  active: boolean;
}) {
  const dotRef = useRef<THREE.Mesh>(null);
  useFrame((state) => {
    if (!dotRef.current || !active || cells.length < 2) return;
    const t = (state.clock.elapsedTime * 1.4) % 1;
    const seg = t * (cells.length - 1);
    const idx = Math.min(cells.length - 2, Math.floor(seg));
    const frac = seg - idx;
    const a = cells[idx];
    const b = cells[idx + 1];
    dotRef.current.position.set(
      a.lx + (b.lx - a.lx) * frac,
      BRICK_HEIGHT / 2 + 0.03,
      a.lz + (b.lz - a.lz) * frac,
    );
  });

  if (!active || cells.length < 2) return null;
  return (
    <mesh ref={dotRef}>
      <sphereGeometry args={[0.13, 12, 12]} />
      <meshBasicMaterial color="#fef08a" />
    </mesh>
  );
}

/** Authentic cylindrical LEGO stud with metallic gold conductive ring on terminal studs */
function LegoStud({
  x,
  z,
  bodyColor,
  terminalRole,
  energized,
}: {
  x: number;
  z: number;
  bodyColor: string;
  terminalRole?: 'pos' | 'neg' | 'neutral' | 'wire';
  energized: boolean;
}) {
  const isConductive = Boolean(terminalRole);
  const studColor =
    terminalRole === 'pos'
      ? '#dc2626'
      : terminalRole === 'neg'
        ? '#1e293b'
        : isConductive
          ? bodyColor
          : bodyColor;

  return (
    <group position={[x, BRICK_HEIGHT / 2 + STUD_HEIGHT / 2, z]}>
      {/* Main LEGO stud cylinder */}
      <mesh castShadow receiveShadow>
        <cylinderGeometry args={[0.3, 0.3, STUD_HEIGHT, 24]} />
        <meshStandardMaterial color={studColor} roughness={0.22} metalness={0.05} />
      </mesh>
      {/* Metallic conductive gold contact cap on terminal studs (signals stackable contact point!) */}
      {isConductive && (
        <mesh position={[0, STUD_HEIGHT / 2 + 0.008, 0]}>
          <cylinderGeometry args={[0.21, 0.21, 0.025, 22]} />
          <meshStandardMaterial
            color={energized ? '#fde047' : '#d4af37'}
            metalness={0.88}
            roughness={0.18}
            emissive={energized ? '#facc15' : '#000000'}
            emissiveIntensity={energized ? 0.65 : 0}
          />
        </mesh>
      )}
    </group>
  );
}

/** Iconic LEGO 37x18R chunky off-road rubber tires + recessed light-grey 6-spoke wheel rims */
function LegoWheelPair({
  brickId,
  alongZ,
  isDrive,
  vehicleMotionRef,
}: {
  brickId: string;
  alongZ: boolean;
  isDrive: boolean;
  vehicleMotionRef: React.MutableRefObject<Record<string, VehicleMotionState>>;
}) {
  const leftWheelRef = useRef<THREE.Group>(null);
  const rightWheelRef = useRef<THREE.Group>(null);

  useFrame((_, delta) => {
    const spin = vehicleMotionRef.current[brickId]?.wheelSpin ?? 0;
    if (Math.abs(spin) < 0.01) return;
    const step = Math.min(delta, 0.05) * spin;
    if (leftWheelRef.current) leftWheelRef.current.rotation.y += step;
    if (rightWheelRef.current) rightWheelRef.current.rotation.y += step;
  });

  // Axle spans ±Z when rotated vertical (rot 1/3 -> car drives along X), or ±X when horizontal (rot 0/2 -> car drives along Z)
  const wheelOffset = 1.88;
  const wheelRot: [number, number, number] = alongZ ? [Math.PI / 2, 0, 0] : [0, 0, Math.PI / 2];
  const leftPos: [number, number, number] = alongZ ? [0, -0.05, -wheelOffset] : [-wheelOffset, -0.05, 0];
  const rightPos: [number, number, number] = alongZ ? [0, -0.05, wheelOffset] : [wheelOffset, -0.05, 0];

  const treadCount = 14;
  const spokeCount = 6;

  const renderWheel = (ref: React.RefObject<THREE.Group | null>, pos: [number, number, number]) => (
    <group position={pos} rotation={wheelRot}>
      {/* Light-grey LEGO axle collar joining the 2x3 brick to the wheel hub */}
      <mesh>
        <cylinderGeometry args={[0.24, 0.24, 0.95, 16]} />
        <meshStandardMaterial color="#94a3b8" roughness={0.35} metalness={0.08} />
      </mesh>
      <group ref={ref}>
        {/* Fat matte-black rubber off-road tire carcass */}
        <mesh castShadow receiveShadow>
          <cylinderGeometry args={[0.8, 0.8, 0.62, 28]} />
          <meshStandardMaterial color="#18181b" roughness={0.86} metalness={0.04} />
        </mesh>

        {/* Rounded rubber tire shoulder rings on both sidewalls */}
        <mesh position={[0, 0.24, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.74, 0.1, 10, 28]} />
          <meshStandardMaterial color="#1f1f23" roughness={0.88} />
        </mesh>
        <mesh position={[0, -0.24, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.74, 0.1, 10, 28]} />
          <meshStandardMaterial color="#1f1f23" roughness={0.88} />
        </mesh>

        {/* 14 chunky off-road tread lug blocks around the tire circumference (LEGO 37x18R style!) */}
        {Array.from({ length: treadCount }).map((_, i) => {
          const angle = (i / treadCount) * Math.PI * 2;
          return (
            <group key={i} rotation={[0, angle, 0]}>
              <mesh position={[0.81, 0.14, 0]} castShadow>
                <boxGeometry args={[0.13, 0.24, 0.2]} />
                <meshStandardMaterial color="#141417" roughness={0.9} />
              </mesh>
              <mesh position={[0.81, -0.14, 0.08]} castShadow>
                <boxGeometry args={[0.13, 0.24, 0.2]} />
                <meshStandardMaterial color="#141417" roughness={0.9} />
              </mesh>
            </group>
          );
        })}

        {/* Recessed dark tire interior backing */}
        <mesh>
          <cylinderGeometry args={[0.53, 0.53, 0.5, 24]} />
          <meshStandardMaterial color="#0f172a" roughness={0.7} />
        </mesh>

        {/* Classic Light-Grey LEGO 6-Spoke Wheel Rim (visible on both outer and inner faces!) */}
        <mesh>
          <cylinderGeometry args={[0.48, 0.48, 0.56, 24]} />
          <meshStandardMaterial color="#cbd5e1" roughness={0.32} metalness={0.08} />
        </mesh>
        {/* Outer rim dish ring */}
        <mesh position={[0, 0.28, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.45, 0.055, 8, 24]} />
          <meshStandardMaterial color="#e2e8f0" roughness={0.28} />
        </mesh>
        <mesh position={[0, -0.28, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.45, 0.055, 8, 24]} />
          <meshStandardMaterial color="#e2e8f0" roughness={0.28} />
        </mesh>

        {/* 6 crisp radial wheel spokes */}
        {Array.from({ length: spokeCount }).map((_, i) => (
          <mesh key={`sp-${i}`} rotation={[0, (i / spokeCount) * Math.PI, 0]}>
            <boxGeometry args={[0.86, 0.6, 0.075]} />
            <meshStandardMaterial color="#94a3b8" roughness={0.34} />
          </mesh>
        ))}

        {/* Center hub ring + dark hollow axle pinhole (subtle red accent dot on motorized axle hub) */}
        <mesh>
          <cylinderGeometry args={[0.19, 0.19, 0.62, 18]} />
          <meshStandardMaterial color="#e2e8f0" roughness={0.28} />
        </mesh>
        <mesh>
          <cylinderGeometry args={[0.11, 0.11, 0.65, 16]} />
          <meshStandardMaterial color={isDrive ? '#1e293b' : '#334155'} roughness={0.6} />
        </mesh>
      </group>
    </group>
  );

  return (
    <group>
      {renderWheel(leftWheelRef, leftPos)}
      {renderWheel(rightWheelRef, rightPos)}
    </group>
  );
}

export function LegoBrick3D({
  brick,
  telemetry,
  floorY,
  vehicleLiftY,
  isSimulating,
  isSelected,
  isDragging,
  isPinned,
  isOverlapping,
  dragWorldRef,
  vehicleMotionRef,
  showLabels,
  onSelect,
  onStartDrag,
  onToggleSwitch,
  onCycleDriveMode,
}: LegoBrick3DProps) {
  const def = BRICK_MAP[brick.kind];
  const [hovered, setHovered] = useState(false);
  const groupRef = useRef<THREE.Group>(null);
  const initializedRef = useRef(false);

  const isBurned = isSimulating && telemetry?.status === 'burned';
  const isShort = isSimulating && telemetry?.status === 'short';
  const intensity = isSimulating ? (telemetry?.intensity ?? 0) : 0;
  const isEnergized = isSimulating && (telemetry?.status === 'ok' || telemetry?.status === 'overcurrent');
  const isBaseplate = brick.kind.startsWith('baseplate_');
  const plateColor = brick.color ?? '#e6edf5';
  const bodyColor = isShort ? '#ef4444' : getEffectiveBrickColor(brick.kind, brick.color);
  const ledHex = brick.ledColor ?? def.defaultLedColor ?? '#ef4444';

  const { cells, width, depth } = useMemo(
    () => getRotatedCells(brick.kind, brick.rotation),
    [brick.kind, brick.rotation],
  );

  // World position of brick bounding-box center
  const originWorld = studToWorldXZ(brick.gx, brick.gz);
  const centerX = originWorld.wx + (width - 1) / 2;
  const centerZ = originWorld.wz + (depth - 1) / 2;
  const centerY = layerToBottomY(brick.layer, floorY) + vehicleLiftY + BRICK_HEIGHT / 2;

  // High-DPI printed LEGO top & side graphics
  const decals = useMemo(
    () =>
      getBrickDecals({
        kind: brick.kind,
        bodyColor,
        resistance: brick.resistance,
        voltage: brick.voltage,
        ledColor: brick.ledColor,
        switchClosed: brick.switchClosed,
        driveMode: brick.driveMode,
        energized: isEnergized,
        burned: isBurned,
      }),
    [
      brick.kind,
      bodyColor,
      brick.resistance,
      brick.voltage,
      brick.ledColor,
      brick.switchClosed,
      brick.driveMode,
      isEnergized,
      isBurned,
    ],
  );

  // Is this a simple full rectangle (all cells fill width*depth) or L / T compound shape?
  const isRectangular = cells.length === width * depth;

  // Build 6-face material array for authentic rectangular printed LEGO bricks!
  // BoxGeometry face order: [+X right, -X left, +Y top, -Y bottom, +Z front, -Z back]
  const rectMaterials = useMemo(() => {
      const plain = new THREE.MeshStandardMaterial({
      color: isOverlapping ? '#ef4444' : bodyColor,
      roughness: 0.24,
      metalness: 0.04,
      transparent: isOverlapping,
      opacity: isOverlapping ? 0.62 : 1,
      emissive: isOverlapping ? '#dc2626' : hovered && !isSelected ? '#38bdf8' : '#000000',
      emissiveIntensity: isOverlapping ? 0.45 : hovered && !isSelected ? 0.08 : 0,
    });
    const topMat = new THREE.MeshStandardMaterial({
      map: decals.top,
      roughness: 0.24,
      metalness: 0.04,
      transparent: isOverlapping,
      opacity: isOverlapping ? 0.62 : 1,
      emissive: isOverlapping ? '#dc2626' : isEnergized && def.isWire ? '#f59e0b' : '#000000',
      emissiveIntensity: isOverlapping ? 0.35 : isEnergized && def.isWire ? 0.16 : 0,
    });
    const sideMat = new THREE.MeshStandardMaterial({
      map: decals.side,
      roughness: 0.24,
      metalness: 0.04,
      transparent: isOverlapping,
      opacity: isOverlapping ? 0.62 : 1,
    });

    // When rotated 90°/270°, the long printed sides are on ±X instead of ±Z
    const isRotatedVertical = brick.rotation === 1 || brick.rotation === 3;
    const isWidePanel =
      brick.kind === 'battery_9v' ||
      brick.kind === 'battery_3v' ||
      brick.kind === 'polarity_switch' ||
      brick.kind === 'chassis_2x3' ||
      brick.kind.startsWith('baseplate_');

    if (isWidePanel) {
      return isRotatedVertical
        ? [plain, plain, topMat, plain, sideMat, sideMat]
        : [sideMat, sideMat, topMat, plain, sideMat, sideMat];
    }

    return isRotatedVertical
      ? [sideMat, sideMat, topMat, plain, plain, plain]
      : [plain, plain, topMat, plain, sideMat, sideMat];
  }, [bodyColor, decals, hovered, isSelected, isEnergized, isOverlapping, def.isWire, brick.rotation, brick.kind]);

  // Compute local coordinates relative to bounding-box center for every occupied stud cell
  const localCells = useMemo(
    () =>
      cells.map((c) => ({
        ...c,
        lx: c.rx - (width - 1) / 2,
        lz: c.rz - (depth - 1) / 2,
      })),
    [cells, width, depth],
  );

  // Locate center cell (index 1 for 1x3 components) for LED dome / Switch / Motor / Buzzer actuator
  const centerCell = localCells.find((c) => !c.terminalId) ?? localCells[0];

  const handlePointerDown = (e: ThreeEvent<PointerEvent>) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    onSelect(brick.id);
    if (!isPinned) {
      onStartDrag(brick.id, e.point, centerX, centerZ);
    }
  };

  // Smooth spring-damped physical LEGO pick-up, velocity tilt, glide, and magnetic drop
  const prevPosRef = useRef<{ x: number; z: number }>({ x: centerX, z: centerZ });

  useFrame((_, delta) => {
    if (!groupRef.current) return;
    const safeDelta = Math.min(delta, 0.05);
    const liftY = isDragging ? 0.48 : 0;
    const baseY = isBaseplate ? layerToBottomY(brick.layer, floorY) : centerY;
    const veh = vehicleMotionRef.current[brick.id];
    const carDx = !isDragging && veh ? veh.dx : 0;
    const carDz = !isDragging && veh ? veh.dz : 0;
    const targetX = isDragging && dragWorldRef.current ? dragWorldRef.current.x : centerX + carDx;
    const targetZ = isDragging && dragWorldRef.current ? dragWorldRef.current.z : centerZ + carDz;
    const targetY = baseY + liftY;

    if (!initializedRef.current) {
      groupRef.current.position.set(targetX, targetY, targetZ);
      prevPosRef.current = { x: targetX, z: targetZ };
      initializedRef.current = true;
      return;
    }

    const posDamp = 1 - Math.exp(-safeDelta * (isDragging ? 18 : 15));
    const nextX = THREE.MathUtils.lerp(groupRef.current.position.x, targetX, posDamp);
    const nextY = THREE.MathUtils.lerp(groupRef.current.position.y, targetY, posDamp);
    const nextZ = THREE.MathUtils.lerp(groupRef.current.position.z, targetZ, posDamp);

    // Subtle physical inertia tilt proportional to drag velocity
    const vx = (nextX - prevPosRef.current.x) / Math.max(safeDelta, 0.008);
    const vz = (nextZ - prevPosRef.current.z) / Math.max(safeDelta, 0.008);
    prevPosRef.current = { x: nextX, z: nextZ };

    const targetTiltZ = isDragging ? THREE.MathUtils.clamp(-vx * 0.0055, -0.09, 0.09) : 0;
    const targetTiltX = isDragging ? THREE.MathUtils.clamp(vz * 0.0055, -0.09, 0.09) : 0;
    const tiltDamp = 1 - Math.exp(-safeDelta * 12);

    groupRef.current.position.set(nextX, nextY, nextZ);
    groupRef.current.rotation.z = THREE.MathUtils.lerp(groupRef.current.rotation.z, targetTiltZ, tiltDamp);
    groupRef.current.rotation.x = THREE.MathUtils.lerp(groupRef.current.rotation.x, targetTiltX, tiltDamp);

    const targetScale = isDragging ? 1.035 : 1.0;
    groupRef.current.scale.setScalar(
      THREE.MathUtils.lerp(groupRef.current.scale.x, targetScale, posDamp),
    );
  });

  // Rotate top decal plane smoothly to match brick orientation when rectangular
  const topPlaneRotY = (-brick.rotation * Math.PI) / 2;
  const unrotatedW = brick.rotation === 1 || brick.rotation === 3 ? depth : width;
  const unrotatedD = brick.rotation === 1 || brick.rotation === 3 ? width : depth;

  // Sleek thin authentic LEGO Baseplate design (matches the original clean baseplate!)
  if (isBaseplate) {
    const plateH = 0.24;
    const lipH = 0.08;
    const plateBottomY = layerToBottomY(brick.layer, floorY);
    const studColor = brick.color ? plateColor : '#d8e1ec';
    return (
      <group
        position={[centerX, plateBottomY, centerZ]}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHovered(true);
          document.body.style.cursor = isPinned ? 'pointer' : 'grab';
        }}
        onPointerOut={(e) => {
          e.stopPropagation();
          setHovered(false);
          document.body.style.cursor = 'auto';
        }}
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          e.stopPropagation();
          onSelect(brick.id);
          if (!isPinned) {
            onStartDrag(brick.id, e.point, centerX, centerZ);
          }
        }}
        ref={groupRef}
      >
        {/* Selection halo */}
        {isSelected && (
          <mesh position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[width + 0.36, depth + 0.36]} />
            <meshBasicMaterial color="#2563eb" transparent opacity={0.28} />
          </mesh>
        )}

        {/* Thin beveled bottom lip */}
        <mesh position={[0, lipH / 2, 0]} receiveShadow>
          <boxGeometry args={[width + 0.18, lipH, depth + 0.18]} />
          <meshStandardMaterial color="#cbd5e1" roughness={0.45} />
        </mesh>

        {/* Main slim architectural LEGO baseplate slab */}
        <mesh position={[0, plateH / 2, 0]} receiveShadow castShadow>
          <boxGeometry args={[width - 0.04, plateH, depth - 0.04]} />
          <meshStandardMaterial
            color={plateColor}
            roughness={0.34}
            metalness={0.04}
            emissive={hovered && !isSelected ? '#38bdf8' : '#000000'}
            emissiveIntensity={hovered && !isSelected ? 0.06 : 0}
          />
        </mesh>

        {/* Clean crisp cylindrical baseplate studs */}
        {localCells.map((c, idx) => (
          <mesh
            key={idx}
            position={[c.lx, plateH + 0.055, c.lz]}
            castShadow
            receiveShadow
          >
            <cylinderGeometry args={[0.27, 0.28, 0.11, 16]} />
            <meshStandardMaterial color={studColor} roughness={0.3} metalness={0.04} />
          </mesh>
        ))}
      </group>
    );
  }

  return (
    <group ref={groupRef}>
      {/* Crisp blue selection outline plate */}
      {isSelected && (
        <mesh position={[0, -BRICK_HEIGHT / 2 + 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[width + 0.24, depth + 0.24]} />
          <meshBasicMaterial color="#2563eb" transparent opacity={0.32} />
        </mesh>
      )}

      {/* Crisp pulsing red warning frame when overlapping another brick (instead of ugly Z-fighting!) */}
      {isOverlapping && (
        <mesh>
          <boxGeometry args={[width + 0.14, BRICK_HEIGHT + 0.12, depth + 0.14]} />
          <meshBasicMaterial
            color="#ef4444"
            transparent
            opacity={0.34}
            wireframe={false}
            depthWrite={false}
          />
        </mesh>
      )}
      {isOverlapping && (
        <mesh>
          <boxGeometry args={[width + 0.15, BRICK_HEIGHT + 0.13, depth + 0.15]} />
          <meshBasicMaterial color="#dc2626" wireframe />
        </mesh>
      )}

      {/* Main LEGO Brick Body */}
      {isRectangular ? (
        <group>
          <mesh
            castShadow
            receiveShadow
            material={rectMaterials}
            onPointerOver={(e) => {
              e.stopPropagation();
              setHovered(true);
              document.body.style.cursor = isPinned ? 'pointer' : 'grab';
            }}
            onPointerOut={(e) => {
              e.stopPropagation();
              setHovered(false);
              document.body.style.cursor = 'auto';
            }}
            onPointerDown={handlePointerDown}
          >
            <boxGeometry args={[width - 0.05, BRICK_HEIGHT, depth - 0.05]} />
          </mesh>

          {/* Properly oriented printed top-face sticker (always aligns with brick rotation!) */}
          <mesh
            position={[0, BRICK_HEIGHT / 2 + 0.004, 0]}
            rotation={[-Math.PI / 2, 0, topPlaneRotY]}
          >
            <planeGeometry args={[unrotatedW - 0.08, unrotatedD - 0.08]} />
            <meshStandardMaterial
              map={decals.top}
              roughness={0.22}
              metalness={0.04}
              emissive={isEnergized && def.isWire ? '#f59e0b' : '#000000'}
              emissiveIntensity={isEnergized && def.isWire ? 0.18 : 0}
            />
          </mesh>
        </group>
      ) : (
        /* L-shaped / T-shaped compound LEGO brick (built cleanly from per-cell 1x1 blocks) */
        <group
          onPointerOver={(e) => {
            e.stopPropagation();
            setHovered(true);
            document.body.style.cursor = isPinned ? 'pointer' : 'grab';
          }}
          onPointerOut={(e) => {
            e.stopPropagation();
            setHovered(false);
            document.body.style.cursor = 'auto';
          }}
          onPointerDown={handlePointerDown}
        >
          {localCells.map((c, idx) => (
            <mesh key={idx} position={[c.lx, 0, c.lz]} castShadow receiveShadow>
              <boxGeometry args={[0.96, BRICK_HEIGHT, 0.96]} />
              <meshStandardMaterial
                color={bodyColor}
                roughness={0.24}
                metalness={0.04}
                emissive={isEnergized ? '#f59e0b' : hovered ? '#38bdf8' : '#000000'}
                emissiveIntensity={isEnergized ? 0.15 : hovered ? 0.08 : 0}
              />
            </mesh>
          ))}
          {/* Printed copper top traces connecting L/T arms */}
          {localCells.map((c, idx) => (
            <mesh key={`trace-${idx}`} position={[c.lx, BRICK_HEIGHT / 2 + 0.008, c.lz]}>
              <boxGeometry args={[0.38, 0.015, 0.38]} />
              <meshStandardMaterial
                color={isEnergized ? '#fde047' : '#f59e0b'}
                emissive={isEnergized ? '#facc15' : '#000000'}
                emissiveIntensity={isEnergized ? 0.5 : 0}
              />
            </mesh>
          ))}
        </group>
      )}

      {/* LEGO Studs on every cell (center cell of LED/Switch/Button/Motor/Buzzer/H-Bridge uses its specialized actuator!) */}
      {localCells.map((c, idx) => {
        const isCenterActuator =
          !c.terminalId &&
          (brick.kind === 'led' ||
            brick.kind === 'switch' ||
            brick.kind === 'pushbutton' ||
            brick.kind === 'polarity_switch' ||
            brick.kind === 'motor' ||
            brick.kind === 'buzzer');
        if (isCenterActuator) return null;

        return (
          <LegoStud
            key={idx}
            x={c.lx}
            z={c.lz}
            bodyColor={bodyColor}
            terminalRole={c.role}
            energized={isEnergized}
          />
        );
      })}

      {/* Animated energy pulse gliding along energized Conductive Wire LEGO Bricks */}
      {def.isWire && <WireEnergyPulse cells={localCells} active={isEnergized} />}

      {/* Specialized Flush LEGO Center Actuators */}
      {brick.kind === 'led' && (
        <group position={[centerCell.lx, BRICK_HEIGHT / 2, centerCell.lz]}>
          {/* Translucent LEGO Round Lamp Stud */}
          <mesh position={[0, 0.16, 0]} castShadow>
            <cylinderGeometry args={[0.33, 0.35, 0.28, 24]} />
            <meshStandardMaterial
              color={isBurned ? '#1e293b' : ledHex}
              transparent
              opacity={isBurned ? 0.92 : 0.82}
              roughness={isBurned ? 0.9 : 0.1}
              emissive={isBurned ? '#000000' : ledHex}
              emissiveIntensity={intensity > 0 ? 0.8 + intensity * 2.6 : 0.06}
            />
          </mesh>
          <mesh position={[0, 0.31, 0]}>
            <sphereGeometry args={[0.32, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshStandardMaterial
              color={isBurned ? '#0f172a' : ledHex}
              transparent
              opacity={isBurned ? 0.95 : 0.85}
              roughness={isBurned ? 0.9 : 0.1}
              emissive={isBurned ? '#000000' : ledHex}
              emissiveIntensity={intensity > 0 ? 0.8 + intensity * 2.6 : 0.06}
            />
          </mesh>
          {intensity > 0 && !isBurned && (
            <pointLight
              position={[0, 0.65, 0]}
              color={ledHex}
              intensity={intensity * 4.2}
              distance={5.5}
              decay={2}
            />
          )}
          <SmokeEffect active={isBurned} />
        </group>
      )}

      {brick.kind === 'switch' && (
        <group
          position={[centerCell.lx, BRICK_HEIGHT / 2, centerCell.lz]}
          onPointerDown={(e) => {
            e.stopPropagation();
            onSelect(brick.id);
          }}
          onClick={(e) => {
            e.stopPropagation();
            onToggleSwitch(brick.id);
          }}
          onPointerOver={(e) => {
            e.stopPropagation();
            document.body.style.cursor = 'pointer';
          }}
          onPointerOut={() => {
            document.body.style.cursor = 'auto';
          }}
        >
          <mesh position={[0, 0.06, 0]} castShadow>
            <boxGeometry args={[0.64, 0.12, 0.46]} />
            <meshStandardMaterial color="#0f172a" roughness={0.35} />
          </mesh>
          <group position={[0, 0.1, 0]} rotation={[0, 0, brick.switchClosed ? -0.42 : 0.42]}>
            <mesh position={[0, 0.18, 0]} castShadow>
              <cylinderGeometry args={[0.065, 0.08, 0.36, 16]} />
              <meshStandardMaterial color="#e2e8f0" metalness={0.85} roughness={0.2} />
            </mesh>
            <mesh position={[0, 0.38, 0]}>
              <sphereGeometry args={[0.12, 14, 14]} />
              <meshStandardMaterial
                color={brick.switchClosed ? '#22c55e' : '#ef4444'}
                roughness={0.24}
              />
            </mesh>
          </group>
        </group>
      )}

      {brick.kind === 'pushbutton' && (
        <group
          position={[centerCell.lx, BRICK_HEIGHT / 2, centerCell.lz]}
          onPointerDown={(e) => {
            e.stopPropagation();
            onSelect(brick.id);
          }}
          onClick={(e) => {
            e.stopPropagation();
            onToggleSwitch(brick.id);
          }}
          onPointerOver={(e) => {
            e.stopPropagation();
            document.body.style.cursor = 'pointer';
          }}
          onPointerOut={() => {
            document.body.style.cursor = 'auto';
          }}
        >
          <mesh position={[0, 0.05, 0]} castShadow>
            <cylinderGeometry args={[0.38, 0.4, 0.1, 24]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.3} />
          </mesh>
          <mesh position={[0, brick.switchClosed ? 0.12 : 0.22, 0]} castShadow>
            <cylinderGeometry args={[0.29, 0.31, 0.18, 24]} />
            <meshStandardMaterial
              color={brick.switchClosed ? '#ef4444' : '#991b1b'}
              roughness={0.2}
              emissive={brick.switchClosed && isSimulating ? '#ef4444' : '#000000'}
              emissiveIntensity={brick.switchClosed ? 0.3 : 0}
            />
          </mesh>
        </group>
      )}

      {brick.kind === 'motor' && (
        <group position={[centerCell.lx, 0, centerCell.lz]}>
          <LegoTurntableRotor speed={intensity} />
        </group>
      )}

      {brick.kind === 'buzzer' && (
        <group position={[centerCell.lx, 0, centerCell.lz]}>
          <mesh position={[0, BRICK_HEIGHT / 2 + 0.08, 0]} castShadow>
            <cylinderGeometry args={[0.34, 0.36, 0.16, 24]} />
            <meshStandardMaterial color="#1e1b4b" roughness={0.3} />
          </mesh>
          <mesh position={[0, BRICK_HEIGHT / 2 + 0.17, 0]}>
            <cylinderGeometry args={[0.12, 0.12, 0.03, 18]} />
            <meshStandardMaterial color="#c084fc" />
          </mesh>
          <BuzzerPulse active={isSimulating && intensity > 0} />
        </group>
      )}

      {/* Interactive 3-position H-Bridge Direction Lever (FWD / STOP / REV) */}
      {brick.kind === 'polarity_switch' && (
        <group
          position={[0, BRICK_HEIGHT / 2, 0]}
          onPointerDown={(e) => {
            e.stopPropagation();
            onSelect(brick.id);
          }}
          onClick={(e) => {
            e.stopPropagation();
            onCycleDriveMode(brick.id);
          }}
          onPointerOver={(e) => {
            e.stopPropagation();
            document.body.style.cursor = 'pointer';
          }}
          onPointerOut={() => {
            document.body.style.cursor = 'auto';
          }}
        >
          <mesh position={[0, 0.08, 0]} castShadow>
            <boxGeometry args={[1.15, 0.16, 0.56]} />
            <meshStandardMaterial color="#0f172a" roughness={0.35} />
          </mesh>
          <group
            position={[0, 0.14, 0]}
            rotation={[
              0,
              0,
              brick.driveMode === 'fwd' ? -0.46 : brick.driveMode === 'rev' ? 0.46 : 0,
            ]}
          >
            <mesh position={[0, 0.22, 0]} castShadow>
              <cylinderGeometry args={[0.08, 0.1, 0.44, 16]} />
              <meshStandardMaterial color="#e2e8f0" metalness={0.85} roughness={0.2} />
            </mesh>
            <mesh position={[0, 0.46, 0]}>
              <sphereGeometry args={[0.15, 16, 16]} />
              <meshStandardMaterial
                color={
                  brick.driveMode === 'fwd'
                    ? '#22c55e'
                    : brick.driveMode === 'rev'
                      ? '#f59e0b'
                      : '#94a3b8'
                }
                roughness={0.22}
              />
            </mesh>
          </group>
        </group>
      )}

      {/* Chunky Rubber LEGO Wheels mounted on both ends of Drive Motor & Wheel Axle Bricks */}
      {(brick.kind === 'drive_motor' || brick.kind === 'wheel_axle') && (
        <LegoWheelPair
          brickId={brick.id}
          alongZ={brick.rotation === 1 || brick.rotation === 3}
          isDrive={brick.kind === 'drive_motor'}
          vehicleMotionRef={vehicleMotionRef}
        />
      )}

      {/* Optional Floating Tag (OFF by default so printed brick graphics shine, or ALWAYS shown if Burned!) */}
      {(showLabels || isBurned) && (
        <Html
          position={[0, BRICK_HEIGHT / 2 + 0.72, 0]}
          center
          distanceFactor={16}
          style={{ pointerEvents: 'none' }}
        >
          <div
            className={`whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold shadow-sm border backdrop-blur-sm ${
              isBurned
                ? 'bg-red-600/95 text-white border-red-400'
                : isSelected
                  ? 'bg-blue-600 text-white border-blue-400'
                  : 'bg-white/90 text-slate-700 border-slate-200'
            }`}
          >
            {isBurned
              ? `⚠ ${brick.label} BURNED! Add Resistor`
              : `${brick.label}${brick.kind === 'resistor' ? ` · ${formatResistance(brick.resistance ?? 330)}` : ''} · L${brick.layer + 1}`}
            {isSimulating && telemetry && !def.isWire && Math.abs(telemetry.currentMa) >= 0.5 && (
              <span className={`ml-1.5 font-mono text-[10px] ${isBurned || isSelected ? 'text-white/90' : 'text-emerald-600'}`}>
                {Math.abs(telemetry.currentMa).toFixed(0)}mA
              </span>
            )}
          </div>
        </Html>
      )}
    </group>
  );
}
