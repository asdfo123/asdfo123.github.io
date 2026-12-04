// hero.js — multi-part sculpted web-slinger hero (red/blue suit), animated pose
import * as THREE from '../../_shared/three.module.js';

// Suit palette
const RED = 0xc0162c, RED_DARK = 0x7d0e22, BLUE = 0x1b2a6b, BLUE_DARK = 0x101a4a;
const RED_M = new THREE.MeshStandardMaterial({ color: RED, roughness: 0.42, metalness: 0.12 });
const RED_DM = new THREE.MeshStandardMaterial({ color: RED_DARK, roughness: 0.5, metalness: 0.1 });
const BLUE_M = new THREE.MeshStandardMaterial({ color: BLUE, roughness: 0.45, metalness: 0.12 });
const BLUE_DM = new THREE.MeshStandardMaterial({ color: BLUE_DARK, roughness: 0.5, metalness: 0.1 });
const BLACK_M = new THREE.MeshStandardMaterial({ color: 0x0a0c14, roughness: 0.5, metalness: 0.2 });
const EYE_M = new THREE.MeshStandardMaterial({ color: 0xf2f6ff, roughness: 0.25, metalness: 0.1,
  emissive: 0x5566aa, emissiveIntensity: 0.5 });
const WEB_M = new THREE.MeshStandardMaterial({ color: 0x141824, roughness: 0.6, metalness: 0.1 });

function part(geo, mat, parent, x, y, z, sx = 1, sy = 1, sz = 1) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.scale.set(sx, sy, sz);
  parent.add(m);
  return m;
}

// Build the body in a T-pose facing +z (forward), origin roughly at hips.
export function buildHero() {
  const root = new THREE.Group();          // overall transform (position + facing)
  const rig = new THREE.Group();           // animation rig (lean / tuck)
  root.add(rig);

  const seg = {
    capsule: new THREE.CapsuleGeometry(1, 1, 6, 10),
    sphere: new THREE.SphereGeometry(1, 14, 10),
    box: new THREE.BoxGeometry(1, 1, 1),
  };

  // ---- torso: red upper chest/shoulders, blue lower abdomen
  const torso = new THREE.Group();
  torso.position.set(0, 0, 0);
  rig.add(torso);

  // chest (tapered via scaled sphere)
  part(seg.sphere, RED_M, torso, 0, 0.62, 0, 1.28, 1.18, 0.86);
  // upper chest plate
  part(seg.sphere, RED_M, torso, 0, 1.02, 0.08, 1.12, 0.62, 0.78);
  // blue abdomen
  part(seg.sphere, BLUE_M, torso, 0, -0.28, 0, 1.02, 0.92, 0.74);
  // waist / belt
  part(seg.sphere, RED_DM, torso, 0, -0.72, 0, 0.92, 0.34, 0.7);
  // spider emblem (chest) — black stylized body + legs
  const em = new THREE.Group();
  em.position.set(0, 0.78, 0.82);
  torso.add(em);
  part(seg.sphere, BLACK_M, em, 0, 0, 0, 0.14, 0.28, 0.06);
  for (let i = -1; i <= 1; i += 2) {
    for (let j = 0; j < 3; j++) {
      const leg = part(seg.box, BLACK_M, em, i * (0.2 + j * 0.09), 0.12 - j * 0.12, 0, 0.34, 0.045, 0.05);
      leg.rotation.z = i * (0.5 + j * 0.12);
    }
  }
  // back spider emblem (small)
  part(seg.sphere, BLACK_M, torso, 0, 0.8, -0.8, 0.16, 0.26, 0.05);

  // ---- head: red mask, white eye lenses, web pattern
  const head = new THREE.Group();
  head.position.set(0, 1.95, 0.06);
  rig.add(head);
  part(seg.sphere, RED_M, head, 0, 0, 0, 0.74, 0.82, 0.76);
  part(seg.sphere, RED_DM, head, 0, -0.12, 0.5, 0.56, 0.5, 0.34); // jaw/mask front
  // big white eye lenses with black rims
  for (const side of [-1, 1]) {
    const rim = part(seg.sphere, BLACK_M, head, side * 0.32, 0.1, 0.62, 0.3, 0.38, 0.14);
    rim.rotation.z = side * 0.25;
    const eye = part(seg.sphere, EYE_M, head, side * 0.33, 0.12, 0.72, 0.24, 0.3, 0.09);
    eye.rotation.z = side * 0.25;
  }
  // subtle web lines on mask
  for (let i = 0; i < 3; i++) {
    const line = part(seg.box, WEB_M, head, 0, 0.28 - i * 0.22, 0.66, 1.3, 0.02, 0.02);
    line.rotation.z = 0;
  }

  // ---- arms (shoulder -> upper -> forearm -> hand)
  function buildArm(side) {
    const arm = new THREE.Group();
    arm.position.set(side * 1.25, 1.05, 0);
    rig.add(arm);
    // shoulder red cap
    part(seg.sphere, RED_M, arm, 0, 0, 0, 0.5, 0.5, 0.5);
    // upper arm (blue with red stripe)
    const upper = part(seg.capsule, BLUE_M, arm, side * 0.12, -1.0, 0, 0.42, 0.95, 0.42);
    upper.rotation.z = side * 0.22;
    const stripe = part(seg.capsule, RED_M, arm, side * 0.12, -0.95, 0.02, 0.43, 0.35, 0.43);
    stripe.rotation.z = side * 0.22;
    // elbow
    part(seg.sphere, BLUE_DM, arm, side * 0.34, -1.85, 0, 0.4, 0.4, 0.4);
    // forearm (red gauntlet)
    const fore = new THREE.Group();
    fore.position.set(side * 0.42, -1.9, 0);
    arm.add(fore);
    part(seg.capsule, RED_M, fore, 0, -0.9, 0, 0.38, 0.92, 0.38);
    // web-shooter band
    part(seg.capsule, BLACK_M, fore, 0, -1.35, 0, 0.4, 0.16, 0.4);
    // hand / fist
    const hand = part(seg.sphere, RED_M, fore, 0, -1.75, 0.06, 0.34, 0.36, 0.34);
    return { arm, fore, hand, side };
  }
  const armL = buildArm(-1), armR = buildArm(1);

  // ---- legs (hip -> thigh -> shin -> boot)
  function buildLeg(side) {
    const leg = new THREE.Group();
    leg.position.set(side * 0.55, -0.9, 0);
    rig.add(leg);
    part(seg.sphere, BLUE_M, leg, 0, 0, 0, 0.55, 0.55, 0.55);
    const thigh = part(seg.capsule, BLUE_M, leg, side * 0.08, -1.0, 0, 0.5, 1.0, 0.5);
    thigh.rotation.z = side * 0.06;
    part(seg.sphere, BLUE_DM, leg, side * 0.14, -1.9, 0, 0.46, 0.46, 0.46); // knee
    const shin = new THREE.Group();
    shin.position.set(side * 0.16, -1.95, 0);
    leg.add(shin);
    part(seg.capsule, RED_M, shin, 0, -0.9, 0, 0.42, 0.9, 0.42);
    // boot
    part(seg.sphere, RED_DM, shin, 0, -1.75, 0.18, 0.44, 0.32, 0.66);
    part(seg.box, BLACK_M, shin, 0, -1.86, 0.2, 0.7, 0.12, 1.0); // sole
    return { leg, shin, side };
  }
  const legL = buildLeg(-1), legR = buildLeg(1);

  // ---- subtle suit rim glow (the red arc seen around the shoulders in the clip)
  const glowMat = new THREE.MeshBasicMaterial({ color: 0xff2a44, transparent: true, opacity: 0.0,
    blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.BackSide, fog: false });
  const aura = part(seg.sphere, glowMat, rig, 0, 0.6, 0, 2.1, 2.6, 1.9);
  aura.visible = true;

  // web-shooter muzzle anchor (hand tip of right arm)
  const webOrigin = new THREE.Object3D();
  webOrigin.position.set(0, 0.1, 0.1);
  armR.hand.add(webOrigin);

  // ---- animation state
  root.userData = { rig, head, armL, armR, legL, legR, aura, webOrigin, torso };

  return root;
}

// Pose the rig given swing state. All angles are smooth targets.
export function animateHero(hero, s, dt) {
  const u = hero.userData;
  const rig = u.rig;
  // swing tuck: legs trail back, torso pitches forward, arms reach to the web
  const lerp = (a, b, t) => a + (b - a) * Math.min(1, t);
  const k = Math.min(1, dt * 9);

  // body pitch (dive vs climb)
  const pitch = s.pitch * 0.5 + (s.swinging ? -0.18 : 0.12);
  rig.rotation.x = lerp(rig.rotation.x, pitch, k);
  // banking lean from steering
  rig.rotation.z = lerp(rig.rotation.z, -s.lean * 0.55, k);
  // slight yaw into the turn
  rig.rotation.y = lerp(rig.rotation.y, -s.lean * 0.25, k);

  // legs trail behind in a streamlined swing tuck
  const legTuck = s.swinging ? 0.55 : 0.2;
  const legKick = Math.sin(s.t * 11) * (s.swinging ? 0.12 : 0.05);
  u.legL.leg.rotation.x = lerp(u.legL.leg.rotation.x, legTuck + legKick, k);
  u.legR.leg.rotation.x = lerp(u.legR.leg.rotation.x, legTuck - legKick, k);
  u.legL.shin.rotation.x = lerp(u.legL.shin.rotation.x, -0.55, k);
  u.legR.shin.rotation.x = lerp(u.legR.shin.rotation.x, -0.35, k);
  u.legL.leg.rotation.z = lerp(u.legL.leg.rotation.z, 0.12, k);
  u.legR.leg.rotation.z = lerp(u.legR.leg.rotation.z, -0.12, k);

  // right arm reaches up toward the web anchor; left arm swept back
  const reach = s.swinging ? 1 : 0.2;
  u.armR.arm.rotation.x = lerp(u.armR.arm.rotation.x, -2.1 * reach - 0.15, k);
  u.armR.arm.rotation.z = lerp(u.armR.arm.rotation.z, -0.5 * reach, k);
  u.armR.fore.rotation.x = lerp(u.armR.fore.rotation.x, -0.5 * reach, k);
  u.armL.arm.rotation.x = lerp(u.armL.arm.rotation.x, 0.6 + Math.sin(s.t * 11) * 0.1, k);
  u.armL.arm.rotation.z = lerp(u.armL.arm.rotation.z, 0.55, k);
  u.armL.fore.rotation.x = lerp(u.armL.fore.rotation.x, -0.4, k);

  // head looks into the turn / toward the web
  u.head.rotation.y = lerp(u.head.rotation.y, -s.lean * 0.35, k);
  u.head.rotation.x = lerp(u.head.rotation.x, -0.15 - s.pitch * 0.2, k);

  // aura intensity with speed / swinging
  const targetGlow = s.swinging ? 0.10 + Math.min(0.18, s.speed * 0.0022) : 0.0;
  u.aura.material.opacity = lerp(u.aura.material.opacity, targetGlow, k);
  u.aura.scale.set(2.1 + s.speed * 0.0006, 2.6 + s.speed * 0.0006, 1.9);
}
