import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import {
  ContactShadows,
  GizmoHelper,
  GizmoViewcube,
  Grid,
  OrbitControls,
  OrthographicCamera,
  PerspectiveCamera,
} from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import * as THREE from 'three';
import { Box, ChevronLeft, ChevronRight, Crosshair, Layers, RotateCcw, Square } from 'lucide-react';
import {
  BOARD_COLS,
  BOARD_ROWS,
  type BrickInstance,
  type BrickKind,
  type CameraPreset,
  type ContactLink,
} from '../types/circuit';
import {
  BASEPLATE_SLAB_HEIGHT,
  BRICK_HEIGHT,
  VEHICLE_WHEEL_CLEARANCE,
  computeAutoStackLayer,
  findVehicleGroups,
  getFloorY,
  getRotatedCells,
  hasBrickStackedAbove,
  layerToBottomY,
  studToWorldXZ,
  worldToStudXZ,
  wouldCollideAtLayer,
} from '../engine/geometry';
import { BRICK_MAP } from '../engine/catalog';
import { useWorkbenchStore } from '../store/useWorkbenchStore';
import { LegoBrick3D, type VehicleMotionState } from './LegoBrick3D';

/** Optional Classic LEGO Stud Baseplate (toggleable — OFF by default for free-build tabletop & cars!) */
function LegoBaseplate({
  onBoardClick,
}: {
  onBoardClick: () => void;
}) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const count = BOARD_COLS * BOARD_ROWS;

  useEffect(() => {
    if (!meshRef.current) return;
    const dummy = new THREE.Object3D();
    let idx = 0;
    for (let gx = 0; gx < BOARD_COLS; gx++) {
      for (let gz = 0; gz < BOARD_ROWS; gz++) {
        const { wx, wz } = studToWorldXZ(gx, gz);
        dummy.position.set(wx, BASEPLATE_SLAB_HEIGHT + 0.06, wz);
        dummy.updateMatrix();
        meshRef.current.setMatrixAt(idx++, dummy.matrix);
      }
    }
    meshRef.current.instanceMatrix.needsUpdate = true;
  }, []);

  return (
    <group>
      <mesh
        position={[0, BASEPLATE_SLAB_HEIGHT / 2, 0]}
        receiveShadow
        castShadow
        onClick={(e) => {
          e.stopPropagation();
          onBoardClick();
        }}
      >
        <boxGeometry args={[BOARD_COLS + 0.45, BASEPLATE_SLAB_HEIGHT, BOARD_ROWS + 0.45]} />
        <meshStandardMaterial color="#e6edf5" roughness={0.34} metalness={0.04} />
      </mesh>

      <mesh position={[0, 0.045, 0]} receiveShadow>
        <boxGeometry args={[BOARD_COLS + 0.72, 0.09, BOARD_ROWS + 0.72]} />
        <meshStandardMaterial color="#cbd5e1" roughness={0.45} />
      </mesh>

      <instancedMesh ref={meshRef} args={[undefined, undefined, count]} receiveShadow castShadow>
        <cylinderGeometry args={[0.28, 0.29, 0.12, 18]} />
        <meshStandardMaterial color="#d8e1ec" roughness={0.3} metalness={0.04} />
      </instancedMesh>
    </group>
  );
}

/** Subtle glowing ring at every active vertical stud-to-clutch electrical contact (tracks moving cars!) */
function ContactGlowRings({
  contacts,
  floorY,
  vehicleLiftByBrick,
  isSimulating,
  vehicleMotionRef,
}: {
  contacts: ContactLink[];
  floorY: number;
  vehicleLiftByBrick: Map<string, number>;
  isSimulating: boolean;
  vehicleMotionRef: React.MutableRefObject<Record<string, VehicleMotionState>>;
}) {
  const ringRefs = useRef<(THREE.Mesh | null)[]>([]);
  const energizedContacts = useMemo(() => contacts.filter((c) => c.energized), [contacts]);

  useFrame(() => {
    energizedContacts.forEach((c, idx) => {
      const mesh = ringRefs.current[idx];
      if (!mesh) return;
      const { wx, wz } = studToWorldXZ(c.gx, c.gz);
      const veh = vehicleMotionRef.current[c.lowerBrickId];
      const liftY = vehicleLiftByBrick.get(c.lowerBrickId) ?? 0;
      mesh.position.set(
        wx + (veh?.dx ?? 0),
        layerToBottomY(c.lowerLayer + 1, floorY) + liftY + 0.005,
        wz + (veh?.dz ?? 0),
      );
    });
  });

  if (!isSimulating) return null;
  return (
    <group>
      {energizedContacts.map((c, idx) => {
        const { wx, wz } = studToWorldXZ(c.gx, c.gz);
        const liftY = vehicleLiftByBrick.get(c.lowerBrickId) ?? 0;
        const seamY = layerToBottomY(c.lowerLayer + 1, floorY) + liftY + 0.005;
        return (
          <mesh
            key={idx}
            ref={(el) => {
              ringRefs.current[idx] = el;
            }}
            position={[wx, seamY, wz]}
            rotation={[-Math.PI / 2, 0, 0]}
          >
            <ringGeometry args={[0.31, 0.41, 20]} />
            <meshBasicMaterial color="#facc15" transparent opacity={0.78} side={THREE.DoubleSide} />
          </mesh>
        );
      })}
    </group>
  );
}

/** Compute exact 3D bounding-box center of all bricks currently on the studio floor */
function computeBuildCenter(
  bricks: BrickInstance[],
  floorY: number,
  vehicleLiftByBrick: Map<string, number>,
): THREE.Vector3 {
  if (bricks.length === 0) return new THREE.Vector3(0, floorY + 0.6, 0);
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  for (const b of bricks) {
    const { width, depth } = getRotatedCells(b.kind, b.rotation);
    const origin = studToWorldXZ(b.gx, b.gz);
    const liftY = vehicleLiftByBrick.get(b.id) ?? 0;
    const by = layerToBottomY(b.layer, floorY) + liftY;
    minX = Math.min(minX, origin.wx - 0.5);
    maxX = Math.max(maxX, origin.wx - 0.5 + width);
    minZ = Math.min(minZ, origin.wz - 0.5);
    maxZ = Math.max(maxZ, origin.wz - 0.5 + depth);
    minY = Math.min(minY, by);
    maxY = Math.max(maxY, by + BRICK_HEIGHT);
  }

  return new THREE.Vector3((minX + maxX) / 2, (minY + maxY) / 2, (minZ + maxZ) / 2);
}

/** Smooth Fusion-360 style camera controller supporting Perspective 3D + Orthographic 2D */
function CameraRig({
  preset,
  trigger,
  projectionMode,
  controlsEnabled,
  buildCenter,
}: {
  preset: CameraPreset;
  trigger: number;
  projectionMode: 'perspective' | 'orthographic';
  controlsEnabled: boolean;
  buildCenter: THREE.Vector3;
}) {
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const targetPos = useRef<THREE.Vector3 | null>(null);
  const targetLook = useRef<THREE.Vector3>(buildCenter.clone());
  const hasInitializedRef = useRef(false);
  const { camera } = useThree();

  const getPresetOffset = (p: CameraPreset): THREE.Vector3 => {
    switch (p) {
      case 'iso':
        return new THREE.Vector3(8.5, 9.5, 11.2);
      case 'top':
        return new THREE.Vector3(0, 22, 0.01);
      case 'front':
        return new THREE.Vector3(0, 1.8, 18);
      case 'low':
        return new THREE.Vector3(10.5, 2.8, 10.5);
    }
  };

  useEffect(() => {
    const offset = getPresetOffset(preset);
    const nextLook = buildCenter.clone();
    const nextPos = nextLook.clone().add(offset);

    if (!hasInitializedRef.current) {
      // Snap cleanly on very first load so the LEGO build starts dead-center immediately
      camera.position.copy(nextPos);
      if (controlsRef.current) {
        controlsRef.current.target.copy(nextLook);
        controlsRef.current.update();
      }
      targetPos.current = null;
      hasInitializedRef.current = true;
    } else {
      targetLook.current = nextLook;
      targetPos.current = nextPos;
    }

    if (projectionMode === 'orthographic' && camera instanceof THREE.OrthographicCamera) {
      camera.zoom = preset === 'top' ? 56 : 52;
      camera.updateProjectionMatrix();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preset, trigger, projectionMode, camera]);

  useFrame((_, delta) => {
    if (!targetPos.current || !controlsRef.current) return;
    const safeDelta = Math.min(delta, 0.05);
    const step = 1 - Math.exp(-safeDelta * 4.5);
    camera.position.lerp(targetPos.current, step);
    controlsRef.current.target.lerp(targetLook.current, step);
    controlsRef.current.update();
    if (camera.position.distanceTo(targetPos.current) < 0.03) {
      targetPos.current = null;
    }
  });

  return (
    <>
      {projectionMode === 'perspective' ? (
        <PerspectiveCamera makeDefault fov={36} near={0.1} far={150} />
      ) : (
        <OrthographicCamera makeDefault zoom={56} near={-60} far={120} />
      )}
      <OrbitControls
        ref={controlsRef}
        makeDefault
        enabled={controlsEnabled}
        enableDamping
        dampingFactor={0.045}
        rotateSpeed={0.55}
        panSpeed={0.65}
        zoomSpeed={0.75}
        screenSpacePanning
        minDistance={6}
        maxDistance={40}
        maxPolarAngle={Math.PI - 0.08}
        onStart={() => {
          targetPos.current = null;
        }}
      />
    </>
  );
}

function SceneContent({
  projectClientToStudRef,
  catalogHoverStud,
}: {
  projectClientToStudRef: React.MutableRefObject<
    ((clientX: number, clientY: number, kind: BrickKind, rotation?: 0 | 1 | 2 | 3) => { gx: number; gz: number } | null) | null
  >;
  catalogHoverStud: { gx: number; gz: number } | null;
}) {
  const {
    bricks,
    selectedBrickId,
    showLabels,
    showBaseplate,
    isSimulating,
    simResult,
    draggingBrickId,
    catalogDragKind,
    catalogDragRotation,
    activeBrickColor,
    cameraPreset,
    cameraTrigger,
    projectionMode,
    selectBrick,
    moveBrick,
    setDraggingBrickId,
    commitBrickMove,
    toggleSwitch,
    cycleDriveMode,
  } = useWorkbenchStore();

  const floorY = getFloorY(showBaseplate);

  const { camera, gl, raycaster } = useThree();

  // Expose exact 3D camera ray-plane projection so HTML5 drag-drop from the sidebar lands right under the cursor!
  useEffect(() => {
    projectClientToStudRef.current = (
      clientX: number,
      clientY: number,
      kind: BrickKind,
      rotation: 0 | 1 | 2 | 3 = 0,
    ) => {
      const rect = gl.domElement.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return null;
      const ndc = new THREE.Vector2(
        ((clientX - rect.left) / rect.width) * 2 - 1,
        -((clientY - rect.top) / rect.height) * 2 + 1,
      );
      const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -floorY);
      const hit = new THREE.Vector3();
      raycaster.setFromCamera(ndc, camera);
      if (!raycaster.ray.intersectPlane(plane, hit)) return null;

      const { width, depth } = getRotatedCells(kind, rotation);
      const cornerWorldX = hit.x - (width - 1) / 2;
      const cornerWorldZ = hit.z - (depth - 1) / 2;
      return worldToStudXZ(cornerWorldX, cornerWorldZ);
    };
    return () => {
      projectClientToStudRef.current = null;
    };
  }, [camera, gl, raycaster, floorY, projectClientToStudRef]);
  const dragStartedRef = useRef(false);
  const dragGrabOffsetRef = useRef<{ ox: number; oz: number }>({ ox: 0, oz: 0 });
  const dragWorldRef = useRef<{ x: number; z: number } | null>(null);
  const dragPlaneYRef = useRef<number>(floorY + BRICK_HEIGHT * 0.5);

  const dragStartScreenRef = useRef<{ x: number; y: number } | null>(null);
  const dragActivatedRef = useRef(false);

  // Live 60FPS vehicle driving motion driver (glides connected LEGO cars forward & reverse!)
  const vehicleGroups = useMemo(() => findVehicleGroups(bricks), [bricks]);
  const vehicleLiftByBrick = useMemo(() => {
    const map = new Map<string, number>();
    // Give wheeled vehicles clean ground clearance so rubber tires rest flush on the smooth studio floor!
    for (const grp of vehicleGroups) {
      for (const bid of grp.brickIds) {
        map.set(bid, VEHICLE_WHEEL_CLEARANCE);
      }
    }
    for (const b of bricks) {
      if ((b.kind === 'drive_motor' || b.kind === 'wheel_axle') && !map.has(b.id)) {
        map.set(b.id, VEHICLE_WHEEL_CLEARANCE);
      }
    }
    return map;
  }, [vehicleGroups, bricks]);

  const buildCenter = useMemo(
    () => computeBuildCenter(bricks, floorY, vehicleLiftByBrick),
    [bricks, floorY, vehicleLiftByBrick],
  );
  const vehicleOffsetMapRef = useRef<Record<string, number>>({});
  const vehicleMotionRef = useRef<Record<string, VehicleMotionState>>({});

  useFrame((_, delta) => {
    const safeDelta = Math.min(delta, 0.05);
    const nextMotion: Record<string, VehicleMotionState> = {};

    for (const grp of vehicleGroups) {
      const tel = simResult.bricks[grp.motorId];
      const currentMa = isSimulating && !draggingBrickId && tel ? tel.currentMa : 0;
      const prevOffset = vehicleOffsetMapRef.current[grp.motorId] ?? 0;

      let offset = prevOffset;
      let wheelSpin = 0;

      if (!isSimulating || draggingBrickId) {
        offset = THREE.MathUtils.lerp(prevOffset, 0, 1 - Math.exp(-safeDelta * 8));
        if (Math.abs(offset) < 0.005) offset = 0;
      } else if (Math.abs(currentMa) >= 5) {
        const speedStudsPerSec = THREE.MathUtils.clamp((currentMa / 150) * 3.4, -4.0, 4.0);
        const proposed = prevOffset + speedStudsPerSec * safeDelta;
        const clamped = THREE.MathUtils.clamp(proposed, grp.minOffset, grp.maxOffset);
        const actuallyMoved = Math.abs(clamped - prevOffset) > 0.0005;
        offset = clamped;
        wheelSpin = actuallyMoved ? speedStudsPerSec * 2.4 : speedStudsPerSec * 0.65;
      }

      vehicleOffsetMapRef.current[grp.motorId] = offset;
      const dx = grp.axis === 'x' ? offset : 0;
      const dz = grp.axis === 'z' ? offset : 0;
      for (const bid of grp.brickIds) {
        nextMotion[bid] = { dx, dz, wheelSpin };
      }
    }

    vehicleMotionRef.current = nextMotion;
  });

  const handleStartDrag = (
    id: string,
    clickPoint: THREE.Vector3,
    brickCenterX: number,
    brickCenterZ: number,
  ) => {
    dragStartedRef.current = true;
    dragActivatedRef.current = false;
    dragStartScreenRef.current = null;
    const brick = bricks.find((b) => b.id === id);
    const liftY = brick ? (vehicleLiftByBrick.get(brick.id) ?? 0) : 0;
    dragPlaneYRef.current = brick
      ? layerToBottomY(brick.layer, floorY) + liftY + BRICK_HEIGHT * 0.5
      : floorY + BRICK_HEIGHT * 0.5;
    dragGrabOffsetRef.current = {
      ox: clickPoint.x - brickCenterX,
      oz: clickPoint.z - brickCenterZ,
    };
    dragWorldRef.current = { x: brickCenterX, z: brickCenterZ };
    setDraggingBrickId(id);
  };

  // Pure mathematical ray-plane intersection on window pointermove:
  // Zero mesh occlusion, zero height-jump jitter, silky-smooth 60fps tracking!
  useEffect(() => {
    if (!draggingBrickId) return;
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -dragPlaneYRef.current);
    const hit = new THREE.Vector3();
    const ndc = new THREE.Vector2();

    const onWinMove = (ev: PointerEvent) => {
      if (!dragStartScreenRef.current) {
        dragStartScreenRef.current = { x: ev.clientX, y: ev.clientY };
      }
      if (!dragActivatedRef.current) {
        const distPx = Math.hypot(
          ev.clientX - dragStartScreenRef.current.x,
          ev.clientY - dragStartScreenRef.current.y,
        );
        if (distPx < 5) return; // Require deliberate >5px movement before moving brick
        dragActivatedRef.current = true;
        document.body.style.cursor = 'grabbing';
      }

      const brick = useWorkbenchStore.getState().bricks.find((b) => b.id === draggingBrickId);
      if (!brick) return;

      const rect = gl.domElement.getBoundingClientRect();
      ndc.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      ndc.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(ndc, camera);
      if (!raycaster.ray.intersectPlane(plane, hit)) return;

      const targetCenterX = hit.x - dragGrabOffsetRef.current.ox;
      const targetCenterZ = hit.z - dragGrabOffsetRef.current.oz;
      dragWorldRef.current = { x: targetCenterX, z: targetCenterZ };

      const { width, depth } = getRotatedCells(brick.kind, brick.rotation);
      const cornerWorldX = targetCenterX - (width - 1) / 2;
      const cornerWorldZ = targetCenterZ - (depth - 1) / 2;
      const { gx, gz } = worldToStudXZ(cornerWorldX, cornerWorldZ);

      moveBrick(draggingBrickId, gx, gz, dragStartedRef.current);
      dragStartedRef.current = false;
    };

    const onWinUp = () => {
      dragWorldRef.current = null;
      commitBrickMove();
      document.body.style.cursor = 'auto';
    };

    window.addEventListener('pointermove', onWinMove);
    window.addEventListener('pointerup', onWinUp);
    return () => {
      window.removeEventListener('pointermove', onWinMove);
      window.removeEventListener('pointerup', onWinUp);
    };
  }, [draggingBrickId, camera, gl, raycaster, moveBrick, commitBrickMove]);

  const draggingBrick = draggingBrickId
    ? bricks.find((b) => b.id === draggingBrickId) ?? null
    : null;
  const ghostCells = draggingBrick
    ? getRotatedCells(draggingBrick.kind, draggingBrick.rotation).cells
    : [];

  return (
    <>
      <color attach="background" args={['#f4f7fb']} />

      {/* Clean crisp architectural studio light */}
      <ambientLight intensity={0.82} />
      <directionalLight
        position={[11, 20, 12]}
        intensity={1.15}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-13}
        shadow-camera-right={13}
        shadow-camera-top={13}
        shadow-camera-bottom={-13}
      />
      <directionalLight position={[-10, 11, -10]} intensity={0.38} color="#dbeafe" />

      <CameraRig
        preset={cameraPreset}
        trigger={cameraTrigger}
        projectionMode={projectionMode}
        controlsEnabled={!draggingBrickId}
        buildCenter={buildCenter}
      />

      {/* Crisp visible infinite engineering stud grid sitting cleanly on the studio floor */}
      <Grid
        position={[0, 0.002, 0]}
        args={[180, 180]}
        cellSize={1}
        cellThickness={0.75}
        cellColor="#cbd5e1"
        sectionSize={4}
        sectionThickness={1.25}
        sectionColor="#94a3b8"
        fadeDistance={85}
        fadeStrength={1.0}
      />
      <ContactShadows
        position={[0, 0.004, 0]}
        opacity={0.2}
        scale={48}
        blur={2}
        far={8}
        color="#334155"
      />

      {/* Smooth architectural studio floor (always receives crisp soft shadows) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]} receiveShadow>
        <planeGeometry args={[240, 240]} />
        <meshStandardMaterial color="#f1f5f9" roughness={0.88} metalness={0.02} />
      </mesh>

      {showBaseplate && (
        <LegoBaseplate
          onBoardClick={() => {
            // Keep current brick inspector open until another brick is selected
          }}
        />
      )}

      {/* All Stacked LEGO Electronic, Structural Chassis & Wire Bricks */}
      {bricks.map((brick) => (
        <LegoBrick3D
          key={brick.id}
          brick={brick}
          telemetry={simResult.bricks[brick.id]}
          floorY={floorY}
          vehicleLiftY={vehicleLiftByBrick.get(brick.id) ?? 0}
          isSimulating={isSimulating}
          isSelected={selectedBrickId === brick.id}
          isDragging={draggingBrickId === brick.id}
          isPinned={hasBrickStackedAbove(brick, bricks)}
          isOverlapping={wouldCollideAtLayer(brick, brick.layer, bricks)}
          dragWorldRef={dragWorldRef}
          vehicleMotionRef={vehicleMotionRef}
          showLabels={showLabels}
          onSelect={selectBrick}
          onStartDrag={handleStartDrag}
          onToggleSwitch={toggleSwitch}
          onCycleDriveMode={cycleDriveMode}
        />
      ))}

      {/* Live 3D Brick Ghost Preview while dragging from the right-hand LEGO Bricks panel */}
      {catalogDragKind && catalogHoverStud && (() => {
        const def = BRICK_MAP[catalogDragKind];
        const layer = computeAutoStackLayer(
          catalogDragKind,
          catalogHoverStud.gx,
          catalogHoverStud.gz,
          catalogDragRotation,
          bricks,
        );
        const previewBrick: BrickInstance = {
          id: '__catalog_preview__',
          kind: catalogDragKind,
          label: def.shortName,
          gx: catalogHoverStud.gx,
          gz: catalogHoverStud.gz,
          layer,
          rotation: catalogDragRotation,
          color: def.isWire ? activeBrickColor : undefined,
          resistance: def.defaultResistance,
          voltage: def.defaultVoltage,
          ledColor: def.defaultLedColor,
          switchClosed: catalogDragKind === 'switch' || catalogDragKind === 'pushbutton' ? true : undefined,
          driveMode: catalogDragKind === 'polarity_switch' ? 'fwd' : undefined,
        };
        const previewCells = getRotatedCells(catalogDragKind, catalogDragRotation).cells;
        return (
          <group>
            <LegoBrick3D
              brick={previewBrick}
              floorY={floorY}
              vehicleLiftY={
                catalogDragKind === 'drive_motor' || catalogDragKind === 'wheel_axle'
                  ? VEHICLE_WHEEL_CLEARANCE
                  : 0
              }
              isSimulating={false}
              isSelected={true}
              isDragging={false}
              isPinned={false}
              isOverlapping={wouldCollideAtLayer(previewBrick, layer, bricks)}
              dragWorldRef={dragWorldRef}
              vehicleMotionRef={vehicleMotionRef}
              showLabels={false}
              onSelect={() => {}}
              onStartDrag={() => {}}
              onToggleSwitch={() => {}}
              onCycleDriveMode={() => {}}
            />
            {previewCells.map((c, idx) => {
              const { wx, wz } = studToWorldXZ(
                catalogHoverStud.gx + c.rx,
                catalogHoverStud.gz + c.rz,
              );
              const seamY = layerToBottomY(layer, floorY) + 0.02;
              return (
                <mesh
                  key={`cat-ghost-${idx}`}
                  position={[wx, seamY, wz]}
                  rotation={[-Math.PI / 2, 0, 0]}
                >
                  <planeGeometry args={[0.92, 0.92]} />
                  <meshBasicMaterial
                    color={c.terminalId ? '#f59e0b' : '#2563eb'}
                    transparent
                    opacity={0.45}
                    depthWrite={false}
                  />
                </mesh>
              );
            })}
          </group>
        );
      })()}

      {/* Translucent Magnetic Snap Target Footprint underneath the lifted brick */}
      {draggingBrick &&
        ghostCells.map((c, idx) => {
          const { wx, wz } = studToWorldXZ(draggingBrick.gx + c.rx, draggingBrick.gz + c.rz);
          const liftY = vehicleLiftByBrick.get(draggingBrick.id) ?? 0;
          const seamY = layerToBottomY(draggingBrick.layer, floorY) + liftY + 0.02;
          return (
            <mesh key={`ghost-${idx}`} position={[wx, seamY, wz]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[0.92, 0.92]} />
              <meshBasicMaterial
                color={c.terminalId ? '#f59e0b' : '#3b82f6'}
                transparent
                opacity={0.42}
                depthWrite={false}
              />
            </mesh>
          );
        })}

      {/* Real Interactive Autodesk Fusion 360-style 3D ViewCube (big, crisp, high-contrast!) */}
      <GizmoHelper alignment="top-right" margin={[84, 84]}>
        <group scale={1.38}>
          <GizmoViewcube
            faces={['RIGHT', 'LEFT', 'TOP', 'BOTTOM', 'FRONT', 'BACK']}
            color="#ffffff"
            strokeColor="#475569"
            textColor="#0f172a"
            hoverColor="#2563eb"
            opacity={1}
            font="800 22px Inter, sans-serif"
          />
        </group>
      </GizmoHelper>

      {/* Glowing golden seam rings where stacked conductive studs carry current */}
      <ContactGlowRings
        contacts={simResult.contacts}
        floorY={floorY}
        vehicleLiftByBrick={vehicleLiftByBrick}
        isSimulating={isSimulating}
        vehicleMotionRef={vehicleMotionRef}
      />
    </>
  );
}

/** Compact CAD Mode Bar paired with the live 3D Fusion ViewCube */
function ViewCubeHUD() {
  const {
    projectionMode,
    triggerCameraPreset,
    toggleProjectionMode,
  } = useWorkbenchStore();

  return (
    <div className="pointer-events-none absolute left-4 top-4 z-10 flex flex-col gap-2">
      <div className="pointer-events-auto flex items-center gap-1 rounded-xl border border-slate-200/90 bg-white/92 p-1 shadow-sm backdrop-blur-md">
        <button
          onClick={toggleProjectionMode}
          title="Switch between 3D Perspective Orbit and 2D Orthographic View (Fusion 360 style)"
          className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
            projectionMode === 'perspective'
              ? 'bg-slate-900 text-white'
              : 'bg-blue-600 text-white'
          }`}
        >
          {projectionMode === 'perspective' ? (
            <Box className="h-3.5 w-3.5" />
          ) : (
            <Layers className="h-3.5 w-3.5" />
          )}
          {projectionMode === 'perspective' ? '3D Orbit' : '2D Ortho'}
        </button>

        <div className="mx-0.5 h-4 w-px bg-slate-200" />

        <button
          onClick={() => triggerCameraPreset(projectionMode === 'orthographic' ? 'top' : 'iso')}
          title="Center on Build (F)"
          className="flex items-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-semibold text-slate-600 hover:bg-blue-50 hover:text-blue-700"
        >
          <Crosshair className="h-3.5 w-3.5" />
          Center
        </button>

        <button
          onClick={() => triggerCameraPreset('iso')}
          title="Home / Reset Isometric View"
          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

/** Floating RC Drive Remote Pill whenever an H-Bridge Fwd/Rev Switch is on the board */
function DriveRemoteHUD() {
  const { bricks, simResult, isSimulating, setDriveMode } = useWorkbenchStore();
  const hSwitch = bricks.find((b) => b.kind === 'polarity_switch');
  const motor = bricks.find((b) => b.kind === 'drive_motor');
  if (!hSwitch) return null;

  const mode = hSwitch.driveMode ?? 'stop';
  const motorMa = motor && isSimulating ? (simResult.bricks[motor.id]?.currentMa ?? 0) : 0;

  return (
    <div className="pointer-events-auto absolute left-1/2 top-4 z-10 flex -translate-x-1/2 items-center gap-1.5 rounded-2xl border border-slate-200/95 bg-white/95 p-1.5 shadow-md backdrop-blur-md">
      <button
        onClick={() => setDriveMode(hSwitch.id, 'rev')}
        className={`flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold transition-all ${
          mode === 'rev'
            ? 'bg-amber-500 text-white shadow-sm'
            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
        }`}
      >
        <ChevronLeft className="h-3.5 w-3.5" />
        REV
      </button>
      <button
        onClick={() => setDriveMode(hSwitch.id, 'stop')}
        className={`flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold transition-all ${
          mode === 'stop'
            ? 'bg-slate-900 text-white shadow-sm'
            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
        }`}
      >
        <Square className="h-3 w-3" fill="currentColor" />
        STOP
      </button>
      <button
        onClick={() => setDriveMode(hSwitch.id, 'fwd')}
        className={`flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold transition-all ${
          mode === 'fwd'
            ? 'bg-emerald-600 text-white shadow-sm'
            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
        }`}
      >
        FWD
        <ChevronRight className="h-3.5 w-3.5" />
      </button>
      {motor && (
        <span
          className={`ml-1 rounded-lg px-2 py-1 font-mono text-[11px] font-bold ${
            motorMa > 5
              ? 'bg-emerald-50 text-emerald-700'
              : motorMa < -5
                ? 'bg-amber-50 text-amber-700'
                : 'bg-slate-50 text-slate-400'
          }`}
        >
          {motorMa > 0 ? `+${motorMa.toFixed(0)}` : motorMa.toFixed(0)} mA
        </span>
      )}
    </div>
  );
}

export function Viewport3D() {
  const { addBrick, draggingBrickId, catalogDragKind, catalogDragRotation, setCatalogDragKind } =
    useWorkbenchStore();
  const [catalogHoverStud, setCatalogHoverStud] = useState<{ gx: number; gz: number } | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const projectClientToStudRef = useRef<
    ((clientX: number, clientY: number, kind: BrickKind, rotation?: 0 | 1 | 2 | 3) => { gx: number; gz: number } | null) | null
  >(null);

  // Pure PointerEvent catalog dragging: zero HTML ghost card, live R rotate & ↑/↓ keys always work!
  useEffect(() => {
    if (!catalogDragKind) return;

    const onWinMove = (ev: PointerEvent) => {
      const container = containerRef.current;
      if (!container) return;
      const rect = container.getBoundingClientRect();
      const inside =
        ev.clientX >= rect.left &&
        ev.clientX <= rect.right &&
        ev.clientY >= rect.top &&
        ev.clientY <= rect.bottom;
      if (!inside) {
        setCatalogHoverStud(null);
        return;
      }

      const rot = useWorkbenchStore.getState().catalogDragRotation;
      const projected = projectClientToStudRef.current?.(
        ev.clientX,
        ev.clientY,
        catalogDragKind,
        rot,
      );
      if (projected) {
        setCatalogHoverStud((prev) =>
          prev && prev.gx === projected.gx && prev.gz === projected.gz ? prev : projected,
        );
      }
    };

    const onWinUp = (ev: PointerEvent) => {
      const container = containerRef.current;
      const state = useWorkbenchStore.getState();
      const kind = state.catalogDragKind;
      const rot = state.catalogDragRotation;

      if (container && kind) {
        const rect = container.getBoundingClientRect();
        const inside =
          ev.clientX >= rect.left &&
          ev.clientX <= rect.right &&
          ev.clientY >= rect.top &&
          ev.clientY <= rect.bottom;
        if (inside) {
          const projected = projectClientToStudRef.current?.(ev.clientX, ev.clientY, kind, rot);
          if (projected) {
            addBrick(kind, projected.gx, projected.gz, rot);
          } else {
            addBrick(kind, undefined, undefined, rot);
          }
        } else {
          // Simple click inside sidebar panel without dragging out: spawn near center!
          addBrick(kind, undefined, undefined, rot);
        }
      }

      setCatalogDragKind(null);
      setCatalogHoverStud(null);
    };

    window.addEventListener('pointermove', onWinMove);
    window.addEventListener('pointerup', onWinUp);
    return () => {
      window.removeEventListener('pointermove', onWinMove);
      window.removeEventListener('pointerup', onWinUp);
    };
  }, [catalogDragKind, addBrick, setCatalogDragKind]);

  return (
    <div
      ref={containerRef}
      className={`relative h-full w-full select-none overflow-hidden bg-[#f4f7fb] ${
        draggingBrickId || catalogDragKind ? 'cursor-grabbing' : ''
      }`}
    >
      <ViewCubeHUD />
      <DriveRemoteHUD />

      <Canvas shadows dpr={[1, 2]}>
        <SceneContent
          projectClientToStudRef={projectClientToStudRef}
          catalogHoverStud={catalogHoverStud}
        />
      </Canvas>

      {/* Clean interaction hint pill (bottom-right to never collide with Inspector card) */}
      <div className="pointer-events-none absolute bottom-4 right-4 hidden rounded-full border border-slate-200/80 bg-white/88 px-3.5 py-1 text-[11px] font-medium text-slate-600 shadow-sm backdrop-blur-sm xl:block">
        Drag to move · <kbd className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[10px] text-slate-700">↑/↓</kbd> layer · <kbd className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[10px] text-slate-700">R</kbd> rotate · <kbd className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[10px] text-slate-700">F</kbd> center
      </div>
    </div>
  );
}
