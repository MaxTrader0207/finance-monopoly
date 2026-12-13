// @ts-nocheck — 遊戲主程式片段：建置時依檔名順序串接成同一個模組（見 vite.config.ts），變數彼此共用。
/* ---------- 動畫 ---------- */
const clock = new THREE.Clock(), lastT = new THREE.Vector3().copy(controls.target);
function loop() {
  if (SIM) { requestAnimationFrame(loop); return; }
  const now = performance.now();
  if (!perfFrame(now)) { requestAnimationFrame(loop); return; }   // 省電模式限 30 FPS
  const t = clock.getElapsedTime(), deco = decoFrame(), dt = Math.min(0.05, Math.max(1 / 120, (now - (loop.prev || now - 16.7)) / 1000)); loop.prev = now;
  // 鏡頭平滑跟隨
  if (overview || SET.cam) { const goal = overview ? new THREE.Vector3(0, 0.6, 0) : follow.position.clone(); goal.y = 0.6;
  const nt = controls.target.clone().lerp(goal, 0.08), d = nt.clone().sub(controls.target);
  // 快到目標時直接停住：鏡頭若一直做極小的移動，陰影邊緣會跟著細微閃動
  if (controls.target.distanceToSquared(goal) > 0.0004) { controls.target.copy(nt); camera.position.add(d); } }
  if (deco) flags.forEach((f, k) => { const pa = f.geometry.attributes.position; for (let v = 0; v < pa.count; v++) { const x0 = pa.getX(v); pa.setZ(v, Math.sin(t * 6 + x0 * 9 + k) * 0.04 * (x0 + 0.225)); } pa.needsUpdate = true; });
  spinners.forEach((s, k) => { if (s.isJet) { s.scale.y = 1 + Math.sin(t * 6) * 0.25; } else if (s.isMesh) s.rotation.z = t * 0.8; else s.rotation.z = t * 2.2 + k; });
  landSpin.forEach(([o, sp]) => o.rotation.z = t * sp); centerTick(t);
  blinkers.forEach((b, k) => b.material.emissiveIntensity = Math.sin(t * 4 + k) > 0 ? 2.2 : 0.1);
  ripple.offset.set(t * 0.015, Math.sin(t * 0.4) * 0.02);
  clouds.rotation.y = t * 0.006;
  chars.forEach((c, k) => { const shut = ((t * 1000 + k * 830) % 3600) < 130; c.userData.eyes.forEach(e => e.scale.y = e.userData.by * (shut ? 0.12 : 1)); });
  for (let k = coinsArr.length - 1; k >= 0; k--) { const c = coinsArr[k], u = c.userData, a = (performance.now() - u.t0) / 1000; u.v.y -= 9.8 * dt; c.position.addScaledVector(u.v, dt); c.rotation.z += 0.3;
    if (c.position.y < 0.75) { c.position.y = 0.75; u.v.y *= -0.35; u.v.x *= 0.7; u.v.z *= 0.7; }
    if (!u.gain) { c.material.transparent = true; c.material.opacity = Math.max(0, 1 - a); }
    if (a > 1.3) { scene.remove(c); coinsArr.splice(k, 1); } }
  civicAnim.forEach(f => f(t)); if (typeof npcTick === 'function') { npcTick(t); plTalk(); }
  { const v = Math.cos(t * 0.25), goal = v > 0 ? 0 : Math.PI;   // 依行進方向平順轉向
    boat.position.set(isB.x + Math.sin(t * 0.25) * (ISW - 1.2), -0.19 + Math.sin(t * 2) * 0.015, wp(0, 0.8).z);
    boat.rotation.y += (goal - boat.rotation.y) * 0.04; boat.rotation.x = Math.sin(t * 1.6) * 0.03;
    boatParts.wake.material.opacity = Math.min(1, Math.abs(v) * 1.6);
    const pa = boatParts.flag.geometry.attributes.position; if (deco) for (let k = 0; k < pa.count; k++) { const x0 = pa.getX(k); pa.setZ(k, Math.sin(t * 7 + x0 * 30) * 0.012 * (x0 + 0.08) * 6); } if (deco) pa.needsUpdate = true; }
  chars.forEach((c, k) => {
    if (c.userData.act) return;
    const moving = busy && k === cur && c.position.y > standY(where[k]) + 0.04, A = c.userData.arms, R = c.userData.react;
    if (!(busy && k === cur)) { c.position.y = standY(where[k]) + Math.abs(Math.sin(t * 3 + k)) * 0.03; c.rotation.z = Math.sin(t * 2 + k) * 0.03; c.scale.set(1.35, 1.35 * (1 + Math.sin(t * 2.4 + k) * 0.015), 1.35); }
    const sw = moving ? Math.sin(t * 14) * 0.8 : Math.sin(t * 1.8 + k) * 0.1;
    A[0].rotation.x = sw; A[1].rotation.x = -sw; A[0].rotation.z = A[1].rotation.z = 0;
    if (R) { const a = (performance.now() - R.t0) / 900;
      if (a >= 1) { c.userData.react = null; c.rotation.y = 0.3; }
      else if (R.type === 'happy') { const u = Math.sin(a * Math.PI); c.position.y += u * 0.55; c.rotation.y = 0.3 + a * Math.PI * 2; A[0].rotation.z = -2.3 * u; A[1].rotation.z = 2.3 * u; }
      else { c.rotation.z = Math.sin(a * 40) * 0.14 * (1 - a); c.scale.y = 1.35 * (1 - Math.sin(a * Math.PI) * 0.14); A[0].rotation.x = A[1].rotation.x = 0.4; } }
  });
  birds.forEach(f => { const u = f.userData, a = t * u.sp + u.ph; f.position.set(Math.cos(a) * u.r, u.h + Math.sin(t * 0.5 + u.ph) * 1.2, Math.sin(a) * u.r); f.rotation.y = -(a + Math.PI / 2);
    f.children.forEach((b, k) => b.children.forEach((pv, s) => pv.rotation.x = (s ? 1 : -1) * Math.sin(t * 9 + k) * 0.6)); });
  const cc = chars[cur]; ring.position.set(cc.position.x, standY(where[cur]) + 0.02, cc.position.z); ring.scale.setScalar(1 + Math.sin(t * 5) * 0.08);
  for (let k = pops.length - 1; k >= 0; k--) { const p = pops[k], el = performance.now() - p.t0, a = el / (1400 + READ_EXTRA); p.sp.position.y = p.y0 + Math.min(1, el / 1400) * 0.9; p.sp.material.opacity = 1 - Math.max(0, a - 0.75) / 0.25; if (a >= 1) { scene.remove(p.sp); pops.splice(k, 1); } }
  controls.update(); followShadow(controls.target, camera.position); capApply(camera); renderer.render(scene, camera); capRestore(); requestAnimationFrame(loop);
}
loop();
addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });
