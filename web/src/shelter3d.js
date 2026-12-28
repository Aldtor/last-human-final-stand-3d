// =========================================================================
// INTERACTIVE 3D ISOMETRIC SHELTER OUTPOST
// Tap any 3D building to inspect/upgrade, drag horizontally to orbit.
// Uses RobotExpressive.glb (CC0-1.0, Tomás Laulhé / Quaternius) sentinel.
// =========================================================================
import * as THREE from 'three';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';

export const CAMP_LAYOUT = [
  { id: 'hq',       x: 0.0,  z: -2.2, label: 'HQ',       color: 0xf59e0b },
  { id: 'wall',     x: 0.0,  z:  4.6, label: 'WALL',     color: 0x94a3b8 },
  { id: 'lab',      x: -4.2, z: -1.6, label: 'LAB',      color: 0x22d3ee },
  { id: 'barracks', x:  4.2, z: -1.6, label: 'BARRACKS', color: 0xf97316 },
  { id: 'depot',    x: -3.8, z:  2.2, label: 'DEPOT',    color: 0xfacc15 },
  { id: 'medbay',   x:  3.8, z:  2.2, label: 'MEDBAY',   color: 0x34d399 },
];

export function createShelter3D(scene) {
  const group = new THREE.Group();
  group.visible = false;
  scene.add(group);

  const buildings = {}; // id -> { root, topGroup, beacon, dish, crane, lvlRing, hitMesh }
  const hitMeshes = [];
  let sentinel = null;
  let sentinelMixer = null;
  let sentinelAngle = 0;
  let drone = null;
  let orbitAngle = 0.08;
  let targetOrbit = 0.08;
  let selectedId = 'hq';

  // Ground plateau & perimeter pad
  const padMat = new THREE.MeshStandardMaterial({ color: 0x3a322b, roughness: 0.92, metalness: 0.08 });
  const pad = new THREE.Mesh(new THREE.CylinderGeometry(11.6, 12.2, 0.5, 32), padMat);
  pad.position.set(0, -0.25, 1.0);
  pad.receiveShadow = true;
  group.add(pad);

  // Subtle paved walkway cross
  const pathMat = new THREE.MeshStandardMaterial({ color: 0x52483f, roughness: 0.88 });
  const pH = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.04, 1.8), pathMat);
  pH.position.set(0, 0.01, 0.8); pH.receiveShadow = true; group.add(pH);
  const pV = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.04, 9.0), pathMat);
  pV.position.set(0, 0.01, 1.2); pV.receiveShadow = true; group.add(pV);

  // Outer sandbag / defense perimeter posts
  const postGeo = new THREE.CylinderGeometry(0.18, 0.24, 1.1, 6);
  const postMat = new THREE.MeshStandardMaterial({ color: 0x6b5d4f, roughness: 0.9 });
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const p = new THREE.Mesh(postGeo, postMat);
    p.position.set(Math.cos(a) * 10.6, 0.55, 1.0 + Math.sin(a) * 10.6);
    p.castShadow = true;
    group.add(p);
  }

  // Soft warm camp lighting pool
  const campLight = new THREE.PointLight(0xffd28a, 18, 22, 1.4);
  campLight.position.set(0, 6.2, 1.2);
  group.add(campLight);

  function makeBasePad(colorHex, size = 2.6) {
    const g = new THREE.Group();
    const base = new THREE.Mesh(
      new THREE.BoxGeometry(size, 0.22, size),
      new THREE.MeshStandardMaterial({ color: 0x2a2420, roughness: 0.78, metalness: 0.2 })
    );
    base.position.y = 0.11; base.receiveShadow = true; base.castShadow = true;
    g.add(base);
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(size * 0.62, size * 0.72, 28),
      new THREE.MeshBasicMaterial({ color: colorHex, side: THREE.DoubleSide, transparent: true, opacity: 0.45 })
    );
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.05;
    g.add(ring);
    return { g, ring };
  }

  function buildOne(def) {
    const { g: root, ring: lvlRing } = makeBasePad(def.color, def.id === 'wall' ? 8.2 : def.id === 'hq' ? 3.4 : 2.5);
    root.position.set(def.x, 0, def.z);
    if (def.id === 'wall') root.children[0].scale.set(1.0, 1.0, 0.24);
    const topGroup = new THREE.Group();
    root.add(topGroup);

    const concrete = new THREE.MeshStandardMaterial({ color: 0xbcb3a6, roughness: 0.72, metalness: 0.12 });
    const darkMetal = new THREE.MeshStandardMaterial({ color: 0x374151, roughness: 0.45, metalness: 0.6 });
    const accent = new THREE.MeshStandardMaterial({ color: def.color, roughness: 0.38, metalness: 0.35, emissive: def.color, emissiveIntensity: 0.18 });
    let beacon = null, dish = null, crane = null;

    if (def.id === 'hq') {
      const body = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.8, 2.3), concrete);
      body.position.y = 1.1; body.castShadow = true; body.receiveShadow = true; root.add(body);
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.26, 2.4), accent);
      stripe.position.y = 1.85; root.add(stripe);
      const upper = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.9, 1.5), darkMetal);
      upper.position.y = 2.45; upper.castShadow = true; topGroup.add(upper);
      const glass = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.32, 0.1), new THREE.MeshBasicMaterial({ color: 0xfef08a }));
      glass.position.set(0, 1.1, 1.16); root.add(glass);
      dish = new THREE.Group(); dish.position.set(0.45, 3.1, 0);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.6, 6), darkMetal);
      const plate = new THREE.Mesh(new THREE.ConeGeometry(0.5, 0.22, 10), new THREE.MeshStandardMaterial({ color: 0xe5e7eb, roughness: 0.35 }));
      plate.rotation.x = Math.PI * 0.65; plate.position.set(0, 0.35, 0.15);
      dish.add(pole, plate); topGroup.add(dish);
      beacon = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), new THREE.MeshBasicMaterial({ color: 0xfbbf24 }));
      beacon.position.set(-0.55, 3.25, 0); topGroup.add(beacon);
    } else if (def.id === 'wall') {
      const main = new THREE.Mesh(new THREE.BoxGeometry(7.8, 1.25, 0.72), concrete);
      main.position.y = 0.8; main.castShadow = true; main.receiveShadow = true; root.add(main);
      for (let i = -3; i <= 3; i++) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.38, 0.78), accent);
        m.position.set(i * 1.12, 1.55, 0); m.castShadow = true; topGroup.add(m);
      }
      [-3.7, 3.7].forEach(tx => {
        const tw = new THREE.Mesh(new THREE.BoxGeometry(0.95, 2.2, 0.95), darkMetal);
        tw.position.set(tx, 1.1, 0); tw.castShadow = true; root.add(tw);
        const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.18, 0.18), new THREE.MeshBasicMaterial({ color: 0xffe4a8 }));
        lamp.position.set(tx, 2.1, 0.5); root.add(lamp);
      });
      beacon = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
      beacon.position.set(3.7, 2.45, 0); topGroup.add(beacon);
    } else if (def.id === 'lab') {
      const hall = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.2, 1.8), darkMetal);
      hall.position.y = 0.8; hall.castShadow = true; root.add(hall);
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.76, 16, 12), new THREE.MeshStandardMaterial({ color: 0x67e8f9, emissive: 0x0891b2, emissiveIntensity: 0.45, roughness: 0.15, metalness: 0.2, transparent: true, opacity: 0.88 }));
      dome.position.y = 1.52; topGroup.add(dome);
      const coil = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.08, 8, 18), accent);
      coil.rotation.x = Math.PI / 2; coil.position.y = 1.48; topGroup.add(coil);
      beacon = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 8), new THREE.MeshBasicMaterial({ color: 0x22d3ee }));
      beacon.position.set(0, 2.38, 0); topGroup.add(beacon);
    } else if (def.id === 'barracks') {
      const tent = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 2.1, 10, 1, false, 0, Math.PI), new THREE.MeshStandardMaterial({ color: 0x5c5346, roughness: 0.85 }));
      tent.rotation.z = Math.PI / 2; tent.rotation.y = Math.PI / 2; tent.position.y = 0.22; tent.castShadow = true; root.add(tent);
      const door = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.72, 0.12), new THREE.MeshBasicMaterial({ color: 0xfdba74 }));
      door.position.set(0, 0.56, 1.04); root.add(door);
      const roof = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.18, 0.5), accent);
      roof.position.set(0, 1.24, 0); topGroup.add(roof);
      beacon = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), new THREE.MeshBasicMaterial({ color: 0xf97316 }));
      beacon.position.set(0.65, 1.46, 0); topGroup.add(beacon);
    } else if (def.id === 'depot') {
      const padH = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.14, 1.9), accent);
      padH.position.y = 0.26; root.add(padH);
      [[ -0.45, 0.58, -0.3 ], [ 0.35, 0.58, 0.2 ], [ -0.1, 1.15, -0.1 ]].forEach(([cx, cy, cz], i) => {
        const box = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.62, 0.72), new THREE.MeshStandardMaterial({ color: i === 2 ? 0xd97706 : 0x78716c, roughness: 0.7 }));
        box.position.set(cx, cy, cz); box.castShadow = true; root.add(box);
      });
      crane = new THREE.Group(); crane.position.set(0.72, 0.25, -0.62);
      const mast = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.2, 0.18), accent); mast.position.y = 1.1;
      const arm = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.16, 0.16), darkMetal); arm.position.set(-0.65, 2.1, 0);
      crane.add(mast, arm); topGroup.add(crane);
      beacon = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
      beacon.position.set(-0.7, 2.26, 0); crane.add(beacon);
    } else if (def.id === 'medbay') {
      const med = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.25, 1.8), new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.45 }));
      med.position.y = 0.84; med.castShadow = true; root.add(med);
      const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.16, 0.28), accent); crossH.position.set(0, 1.54, 0);
      const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.92), accent); crossV.position.set(0, 1.54, 0);
      topGroup.add(crossH, crossV);
      const win = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.34, 0.1), new THREE.MeshBasicMaterial({ color: 0x6ee7b7 }));
      win.position.set(0, 0.86, 0.91); root.add(win);
      beacon = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), new THREE.MeshBasicMaterial({ color: 0x34d399 }));
      beacon.position.set(0.72, 1.68, 0.65); topGroup.add(beacon);
    }

    // Invisible generous hit volume for easy thumb tapping on mobile
    const hitW = def.id === 'wall' ? 8.2 : 2.9;
    const hitD = def.id === 'wall' ? 1.9 : 2.9;
    const hitMesh = new THREE.Mesh(
      new THREE.BoxGeometry(hitW, 3.2, hitD),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitMesh.position.y = 1.6;
    hitMesh.userData.buildingId = def.id;
    root.add(hitMesh);
    hitMeshes.push(hitMesh);

    group.add(root);
    buildings[def.id] = { def, root, topGroup, beacon, dish, crane, lvlRing, hitMesh };
  }

  CAMP_LAYOUT.forEach(buildOne);

  // Hovering camp security drone
  drone = new THREE.Group();
  const dBody = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 1), new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.6, roughness: 0.25 }));
  const dEye = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), new THREE.MeshBasicMaterial({ color: 0x22d3ee }));
  dEye.position.set(0, -0.02, 0.24);
  drone.add(dBody, dEye);
  drone.position.set(0, 4.4, 1.0);
  group.add(drone);

  // Optional patrolling CC0 RobotExpressive sentinel
  function attachSentinel(robotProto, robotClips) {
    if (sentinel || !robotProto) return;
    sentinel = SkeletonUtils.clone(robotProto.children[0]);
    sentinel.scale.setScalar(0.68);
    sentinel.traverse(o => { if (o.isMesh) o.castShadow = true; });
    group.add(sentinel);
    if (robotClips && robotClips.length) {
      sentinelMixer = new THREE.AnimationMixer(sentinel);
      const walk = robotClips.find(c => /walk/i.test(c.name)) || robotClips[0];
      const act = sentinelMixer.clipAction(walk);
      act.timeScale = 1.05;
      act.play();
    }
  }

  function syncLevels(buildingLevels) {
    CAMP_LAYOUT.forEach(def => {
      const b = buildings[def.id];
      const lvl = Math.max(0, buildingLevels[def.id] || 0);
      const scaleY = 1 + Math.min(0.45, Math.max(0, lvl - 1) * 0.045);
      b.topGroup.scale.setScalar(0.92 + Math.min(0.32, lvl * 0.032));
      b.root.scale.set(1, def.id === 'wall' ? scaleY : 1, 1);
      const isSel = def.id === selectedId;
      b.lvlRing.material.opacity = isSel ? 0.96 : lvl > 0 ? 0.42 : 0.16;
      b.lvlRing.scale.setScalar(isSel ? 1.08 : 1.0);
    });
  }

  function setSelected(id) {
    if (buildings[id]) selectedId = id;
    Object.values(buildings).forEach(b => {
      b.lvlRing.material.opacity = b.def.id === selectedId ? 0.96 : 0.36;
      b.lvlRing.scale.setScalar(b.def.id === selectedId ? 1.08 : 1.0);
    });
  }

  function orbitBy(deltaX) {
    targetOrbit = Math.max(-0.85, Math.min(0.85, targetOrbit - deltaX * 0.0055));
  }

  function update(dt, now, camera, portrait) {
    if (!group.visible) return;
    orbitAngle += (targetOrbit - orbitAngle) * Math.min(1, dt * 6);
    const radius = portrait ? 25.0 : 17.0;
    const height = portrait ? 16.5 : 11.2;
    camera.position.set(Math.sin(orbitAngle) * radius, height, 1.0 + Math.cos(orbitAngle) * radius);
    camera.lookAt(0, 1.0, 1.0);

    const t = now * 0.001;
    Object.values(buildings).forEach((b, idx) => {
      if (b.dish) b.dish.rotation.y = t * 0.9;
      if (b.crane) b.crane.rotation.y = Math.sin(t * 0.6) * 0.55;
      if (b.beacon) b.beacon.scale.setScalar(0.82 + Math.sin(t * 4.5 + idx) * 0.25);
      if (b.def.id === selectedId) {
        b.lvlRing.material.opacity = 0.72 + Math.sin(t * 5) * 0.24;
      }
    });

    if (drone) {
      drone.position.set(Math.cos(t * 0.7) * 5.2, 4.4 + Math.sin(t * 2.1) * 0.3, 1.0 + Math.sin(t * 0.7) * 4.2);
      drone.rotation.y = -t * 0.7;
    }

    if (sentinel) {
      sentinelAngle += dt * 0.42;
      const sx = Math.cos(sentinelAngle) * 3.1;
      const sz = 1.0 + Math.sin(sentinelAngle) * 2.4;
      sentinel.position.set(sx, 0, sz);
      sentinel.rotation.y = -sentinelAngle;
      if (sentinelMixer) sentinelMixer.update(dt);
    }
  }

  function pickBuilding(ndcX, ndcY, camera) {
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(ndcX, ndcY), camera);
    const hits = ray.intersectObjects(hitMeshes, false);
    if (hits.length) {
      const id = hits[0].object.userData.buildingId;
      setSelected(id);
      return id;
    }
    return null;
  }

  function getLabelPositions(camera, width, height) {
    const out = [];
    CAMP_LAYOUT.forEach(def => {
      const y = def.id === 'hq' ? 4.1 : def.id === 'wall' ? 2.6 : 2.9;
      const v = new THREE.Vector3(def.x, y, def.z).project(camera);
      if (v.z > 1) return;
      out.push({
        id: def.id,
        label: def.label,
        color: def.color,
        x: (v.x * 0.5 + 0.5) * width,
        y: (-v.y * 0.5 + 0.5) * height,
        selected: def.id === selectedId,
      });
    });
    return out;
  }

  return {
    group,
    attachSentinel,
    syncLevels,
    setSelected,
    getSelected: () => selectedId,
    orbitBy,
    update,
    pickBuilding,
    getLabelPositions,
    setVisible: v => { group.visible = !!v; },
  };
}
