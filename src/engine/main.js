import * as THREE from 'three';
import { buildTown } from './town.js';
import { makeAvatar } from './avatar.js';
import { computeCamera } from './camera.js';
import { Captions } from './captions.js';
import { clamp, lerp, smooth, discTexture } from './util.js';

const S = {};

window.studio = {
  async init({ story, timeline }) {
    S.story = story;
    S.tl = timeline;
    const W = (S.W = timeline.width);
    const H = (S.H = timeline.height);
    const q = story.quality || {};

    const renderer = new THREE.WebGLRenderer({
      antialias: q.msaa !== false,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(1);
    renderer.setSize(W, H, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = q.shadows !== false;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    document.body.appendChild(renderer.domElement);
    S.renderer = renderer;

    const scene = new THREE.Scene();
    S.scene = scene;
    const camera = new THREE.PerspectiveCamera(45, W / H, 0.1, 400);
    S.camera = camera;

    const sun = new THREE.DirectionalLight('#fff4dc', 2.15);
    sun.position.set(14, 22, 11);
    sun.castShadow = renderer.shadowMap.enabled;
    const sm = W >= 900 ? 2048 : 1024;
    sun.shadow.mapSize.set(sm, sm);
    sun.shadow.camera.left = -26;
    sun.shadow.camera.right = 26;
    sun.shadow.camera.top = 26;
    sun.shadow.camera.bottom = -26;
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 90;
    sun.shadow.bias = -0.0009;
    sun.shadow.normalBias = 0.05;
    scene.add(sun);
    scene.add(sun.target);
    sun.target.position.set(0, 0, 0);

    const hemi = new THREE.HemisphereLight('#cdeaff', '#cdbf9b', 1.0);
    scene.add(hemi);
    const amb = new THREE.AmbientLight('#ffffff', 0.28);
    scene.add(amb);

    const lightPreset = {
      morning:   { sun: '#fff1d6', sunI: 2.0, sunPos: [10, 16, 12], hemi: 1.0, amb: 0.28 },
      noon:      { sun: '#fff6e0', sunI: 2.3, sunPos: [6, 26, 8], hemi: 1.05, amb: 0.3 },
      afternoon: { sun: '#ffecca', sunI: 2.05, sunPos: [16, 18, 10], hemi: 0.95, amb: 0.26 },
      dusk:      { sun: '#ffb37a', sunI: 1.55, sunPos: [18, 8, 12], hemi: 0.75, amb: 0.2 },
    }[story.env?.lighting] || {};
    if (lightPreset.sun) {
      sun.color.set(lightPreset.sun); sun.intensity = lightPreset.sunI; sun.position.set(...lightPreset.sunPos);
      hemi.intensity = lightPreset.hemi; amb.intensity = lightPreset.amb;
    }
    S.town = buildTown(scene, story.seed || 7, story.env?.theme || 'plaza', lightPreset);

    S.actors = {};
    const blob = discTexture();
    for (const [name, def] of Object.entries(story.cast || {})) {
      const av = makeAvatar(def);
      const holder = new THREE.Group();
      holder.add(av.group);
      holder.visible = false;
      scene.add(holder);
      const shadow = new THREE.Mesh(
        new THREE.PlaneGeometry(1, 1),
        new THREE.MeshBasicMaterial({ map: blob, transparent: true, depthWrite: false, opacity: 0.9 })
      );
      shadow.rotation.x = -Math.PI / 2;
      shadow.visible = false;
      scene.add(shadow);
      let ph = 0;
      for (const ch of name) ph = (ph * 31 + ch.charCodeAt(0)) % 997;
      S.actors[name] = { ...av, holder, shadow, h: av.height, y0: 0, yaw: 0, x: 0, z: 0, phaseOff: (ph % 100) / 10 };
    }

    S.captions = new Captions(W, H);

    if (q.dof !== false) S.post = makePost(W, H);

    // wait for the caption font
    try {
      const face = new FontFace('Anton', 'url(/assets/Anton-Regular.ttf)');
      await face.load();
      document.fonts.add(face);
    } catch (e) {
      console.warn('font failed', e);
    }
    S.captions.key = '';

    this.frame(0);
    return true;
  },

  frame(t) {
    const { tl, actors, scene, camera, renderer, captions } = S;
    const shot = shotAt(t);
    applyShot(shot, t, actors);
    S.town.update(t);

    const cam = computeCamera(shot.cam, snapshot(actors, shot), shotK(shot, t), t);
    camera.fov = cam.fov;
    camera.position.set(cam.pos[0], cam.pos[1], cam.pos[2]);
    camera.lookAt(cam.target[0], cam.target[1], cam.target[2]);
    camera.updateProjectionMatrix();

    const cap = captionAt(shot, t);
    const pop = cap ? 1 + 0.16 * Math.exp(-(t - cap.start) * 18) : 1;
    let words = [];
    if (cap) {
      let active = 0;
      for (let i = 0; i < cap.words.length; i++) if (t >= cap.words[i].start) active = i;
      words = cap.words.map((w, i) => ({ text: w.text, active: i === active }));
    }

    if (S.post) {
      S.post.focus = cam.focus;
      S.post.near = camera.near;
      S.post.far = camera.far;
      S.post.time = t;
      renderer.setRenderTarget(S.post.rt);
      renderer.clear();
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      renderer.clear();
      renderer.render(S.post.scene, S.post.camera);
    } else {
      renderer.setRenderTarget(null);
      renderer.clear();
      renderer.render(scene, camera);
    }

    captions.draw(words, pop);
    renderer.autoClear = false;
    renderer.render(captions.scene, captions.camera);
    renderer.autoClear = true;

    void tl;
    return renderer.domElement.toDataURL('image/png');
  },
};

function shotAt(t) {
  const shots = S.tl.shots;
  for (let i = shots.length - 1; i >= 0; i--) {
    if (t >= shots[i].start) return shots[i];
  }
  return shots[0];
}

function shotK(shot, t) {
  return clamp((t - shot.start) / shot.duration, 0, 1);
}

function applyShot(shot, t, actors) {
  for (const a of Object.values(actors)) {
    a.holder.visible = false;
    a.shadow.visible = false;
  }
  const k = shotK(shot, t);
  const e = smooth(k);

  // whoever the camera points at is the one saying the line
  const cap = captionAt(shot, t);
  const names = Object.keys(shot.cast || {});
  const speaker = names.includes(shot.cam?.a) ? shot.cam.a : names[0];
  const activeWord = cap?.words.find((w) => t >= w.start - 0.05 && t <= w.end + 0.08);
  const talkProg = activeWord ? clamp((t - activeWord.start) / Math.max(0.01, activeWord.end - activeWord.start), 0, 1) : false;
  const poseBlend = smooth(clamp((t - shot.start) / 0.18, 0, 1));

  for (const [name, s] of Object.entries(shot.cast || {})) {
    const a = actors[name];
    if (!a) continue;
    a.holder.visible = true;
    const x = lerp(s.from[0], s.to[0], e);
    const z = lerp(s.from[1], s.to[1], e);
    const dist = Math.hypot(s.to[0] - s.from[0], s.to[1] - s.from[1]);
    const jump = s.jump ? Math.sin(k * Math.PI) * 0.85 : 0;
    const y0 = (s.y0 || 0) + jump;
    a.holder.position.set(x, y0, z);
    const yaw = lerpAngle(s.yawFrom, s.yawTo, e);
    a.holder.rotation.y = yaw;

    a.shadow.visible = true;
    a.shadow.position.set(x, y0 + 0.035, z);
    a.shadow.scale.setScalar(a.h * 0.55);

    let mode = s.anim || (dist > 0.15 ? 'walk' : 'idle');
    if (s.anim === 'auto') mode = dist > 0.15 ? 'walk' : 'idle';
    if (s.face && a.setFace) a.setFace(s.face);
    a.update(t, mode, dist > 0.15 ? e * dist * 1.9 : (a.phaseOff || 0), name === speaker ? talkProg : false, poseBlend);

    a.x = x;
    a.z = z;
    a.y0 = y0;
    a.yaw = yaw;
  }

  S.town.resetProps();
  for (const [name, p] of Object.entries(shot.props || {})) {
    const obj = S.town.props[name];
    if (!obj) continue;
    obj.visible = p.show !== false;
    const tt = p.fall ? k * k : smooth(k);
    obj.position.set(
      lerp(p.from[0], p.to[0], tt),
      lerp(p.from[1], p.to[1], tt),
      lerp(p.from[2], p.to[2], tt)
    );
    if (p.spin) obj.rotation.set(k * p.spin * 3, k * p.spin * 2, k * p.spin * 5);
    else if (p.rot) obj.rotation.set(p.rot[0], p.rot[1], p.rot[2]);
  }
}

function snapshot(actors, shot) {
  const out = {};
  for (const name of Object.keys(shot.cast || {})) {
    const a = actors[name];
    if (a) out[name] = { x: a.x, z: a.z, y0: a.y0, h: a.h, yaw: a.yaw };
  }
  return out;
}

function captionAt(shot, t) {
  const caps = shot.captions || [];
  for (let i = caps.length - 1; i >= 0; i--) {
    if (t >= caps[i].start) {
      if (t < caps[i].end) return caps[i];
      break;
    }
  }
  return null;
}

function lerpAngle(a, b, t) {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

// --- depth of field post pass ------------------------------------------------
function makePost(W, H) {
  const rt = new THREE.WebGLRenderTarget(W, H, {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    depthTexture: new THREE.DepthTexture(W, H, THREE.UnsignedIntType),
  });
  rt.depthTexture.format = THREE.DepthFormat;

  const postScene = new THREE.Scene();
  const postCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, -10, 10);
  const uniforms = {
    tDiffuse: { value: rt.texture },
    tDepth: { value: rt.depthTexture },
    texel: { value: new THREE.Vector2(1 / W, 1 / H) },
    focusDist: { value: 6 },
    focusSpan: { value: 6 },
    camNear: { value: 0.1 },
    camFar: { value: 400 },
    blurMax: { value: 3.0 },
    time: { value: 0 },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: `
      precision highp float;
      varying vec2 vUv;
      uniform sampler2D tDiffuse;
      uniform sampler2D tDepth;
      uniform vec2 texel;
      uniform float focusDist, focusSpan, camNear, camFar, blurMax, time;

      float linearDepth(vec2 uv){
        float z = texture2D(tDepth, uv).x;
        float ndc = z * 2.0 - 1.0;
        return (2.0 * camNear * camFar) / (camFar + camNear - ndc * (camFar - camNear));
      }
      float coc(vec2 uv){
        float d = linearDepth(uv);
        // in front of the focus plane falls off faster than behind it
        float s = d < focusDist ? (focusDist - d) / (focusSpan * 0.5) : (d - focusDist) / (focusSpan * 1.7);
        return clamp(s, 0.0, 1.0);
      }
      vec3 toSRGB(vec3 c){
        return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(1.0/2.4)) - 0.055, step(vec3(0.0031308), c));
      }
      // everything below happens in display space, where these numbers look right
      vec3 grade(vec3 col, vec2 uv){
        vec3 c = toSRGB(col);
        c = (c - 0.5) * 1.05 + 0.5;
        float luma = dot(c, vec3(0.2126, 0.7152, 0.0722));
        c = mix(vec3(luma), c, 1.06);
        float vig = 1.0 - smoothstep(0.30, 0.95, length(uv - 0.5));
        c *= mix(0.86, 1.0, vig);
        float grain = fract(sin(dot(uv * vec2(1024.0, 768.0) + time, vec2(12.9898, 78.233))) * 43758.5453);
        c += (grain - 0.5) * 0.014;
        return clamp(c, 0.0, 1.0);
      }
      void main(){
        vec3 col = texture2D(tDiffuse, vUv).rgb;
        float r = coc(vUv) * blurMax;
        if (r > 0.3) {
          vec3 sum = col;
          float wsum = 1.0;
          for (int i = 0; i < 12; i++) {
            float fi = float(i);
            float a = fi * 2.39996323;
            float rad = sqrt((fi + 0.5) / 12.0) * r;
            vec2 off = vec2(cos(a), sin(a)) * rad * texel;
            sum += texture2D(tDiffuse, vUv + off).rgb;
            wsum += 1.0;
          }
          col = sum / wsum;
        }
        gl_FragColor = vec4(grade(col, vUv), 1.0);
      }
    `,
  });
  postScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat));

  return {
    rt,
    scene: postScene,
    camera: postCamera,
    uniforms,
    set focus(v) { uniforms.focusDist.value = v; uniforms.focusSpan.value = Math.max(3, v * 0.6); },
    set near(v) { uniforms.camNear.value = v; },
    set far(v) { uniforms.camFar.value = v; },
    set time(v) { uniforms.time.value = v; },
  };
}
