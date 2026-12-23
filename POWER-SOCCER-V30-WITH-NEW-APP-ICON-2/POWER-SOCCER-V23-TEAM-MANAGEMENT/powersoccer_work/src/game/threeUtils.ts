import * as THREE from 'three';

let cachedSoftwareGl: boolean | null = null;

export function detectSoftwareGl(): boolean {
  if (cachedSoftwareGl !== null) return cachedSoftwareGl;
  if (typeof document === 'undefined') {
    cachedSoftwareGl = false;
    return false;
  }
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) {
      cachedSoftwareGl = true;
      return true;
    }
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    cachedSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    return cachedSoftwareGl;
  } catch {
    cachedSoftwareGl = true;
    return true;
  }
}

export type GraphicsTier = 'low' | 'balanced' | 'high';

/** Select a stable graphics tier without assuming every phone has a powerful GPU. */
export function getGraphicsTier(): GraphicsTier {
  if (detectSoftwareGl()) return 'low';
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  const isMobile = /Android|iPhone|iPad|iPod/i.test(ua);
  const memory = typeof navigator !== 'undefined'
    ? (navigator as Navigator & { deviceMemory?: number }).deviceMemory || 4 : 8;
  const cores = typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 4 : 8;
  if (memory <= 3 || cores <= 4) return 'low';
  if (isMobile || memory <= 6 || cores <= 6) return 'balanced';
  return 'high';
}

export function createRenderer(container: HTMLElement): THREE.WebGLRenderer {
  const tier = getGraphicsTier();
  const isMobile = typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  const settings = {
    low: { antialias: false, pixelRatio: 1, shadows: false },
    balanced: { antialias: !isMobile, pixelRatio: isMobile ? 1.35 : 1.6, shadows: true },
    high: { antialias: true, pixelRatio: 2, shadows: true },
  }[tier];

  const renderer = new THREE.WebGLRenderer({
    antialias: settings.antialias,
    alpha: false,
    powerPreference: tier === 'high' ? 'high-performance' : 'default',
    stencil: false,
    depth: true,
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = tier === 'high' ? 1.08 : 1.12;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, settings.pixelRatio));
  renderer.shadowMap.enabled = settings.shadows;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.info.autoReset = true;
  renderer.sortObjects = true;

  const w = Math.max(1, container.clientWidth || window.innerWidth || 320);
  const h = Math.max(1, container.clientHeight || window.innerHeight || 240);
  renderer.setSize(w, h, false);
  renderer.setClearColor(0x071b12, 1);
  container.appendChild(renderer.domElement);
  return renderer;
}

function safeCreateCanvas2d(w: number, h: number): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D | null } {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  let ctx: CanvasRenderingContext2D | null = null;
  try {
    ctx = canvas.getContext('2d');
  } catch {
    ctx = null;
  }
  return { canvas, ctx };
}

function makeFallbackTexture(canvas: HTMLCanvasElement, colorSpace: THREE.ColorSpace = THREE.SRGBColorSpace): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = colorSpace;
  return tex;
}

export function createPitchTexture(maxAniso: number, pitchLevel = 1): THREE.CanvasTexture {
  const soft = detectSoftwareGl();
  const w = soft ? 1024 : 1280;
  const h = soft ? 640 : 800;
  const { canvas, ctx } = safeCreateCanvas2d(w, h);
  if (!ctx) return makeFallbackTexture(canvas);

  // Rich broadcast emerald turf palette
  const surround = pitchLevel >= 3 ? '#124c23' : '#10441f';
  const shadeA = pitchLevel >= 3 ? '#176c2f' : pitchLevel === 2 ? '#16632b' : '#145a27';
  const shadeB = pitchLevel >= 3 ? '#239140' : pitchLevel === 2 ? '#20863b' : '#1d7b35';
  ctx.fillStyle = surround;
  ctx.fillRect(0, 0, w, h);

  const marginX = 84;
  const marginY = 72;
  const pw = w - marginX * 2;
  const ph = h - marginY * 2;

  // Trimmed dark perimeter apron around touchlines
  ctx.fillStyle = shadeA;
  ctx.fillRect(marginX - 28, marginY - 22, pw + 56, ph + 44);

  // Subtle alternating mowed apron band
  ctx.fillStyle = 'rgba(255,255,255,0.025)';
  ctx.fillRect(marginX - 14, marginY - 12, pw + 28, ph + 24);

  // Crisp 18 vertical mowed stripes with soft micro-edge realism
  const stripes = 18;
  const stripeW = pw / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? shadeA : shadeB;
    ctx.fillRect(marginX + i * stripeW, marginY, stripeW + 0.8, ph);
  }

  // Subtle European stadium checkerboard cross-cut mowing sheen
  const rows = 10;
  const rowH = ph / rows;
  for (let r = 0; r < rows; r++) {
    ctx.fillStyle = r % 2 === 0 ? 'rgba(255, 255, 255, 0.036)' : 'rgba(0, 0, 0, 0.028)';
    ctx.fillRect(marginX, marginY + r * rowH, pw, rowH);
  }

  // Fine mowing track lines for grazing broadcast realism
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.018)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= stripes; i++) {
    ctx.beginPath();
    ctx.moveTo(marginX + i * stripeW, marginY);
    ctx.lineTo(marginX + i * stripeW, marginY + ph);
    ctx.stroke();
  }

  // Floodlight centerpiece luminance falloff & subtle stadium bowl edge darkening
  const floodGrad = ctx.createRadialGradient(w / 2, h / 2, 100, w / 2, h / 2, w * 0.54);
  floodGrad.addColorStop(0, 'rgba(255, 252, 224, 0.11)');
  floodGrad.addColorStop(0.58, 'rgba(255, 250, 210, 0.02)');
  floodGrad.addColorStop(1, 'rgba(0, 12, 6, 0.30)');
  ctx.fillStyle = floodGrad;
  ctx.fillRect(0, 0, w, h);

  // Authentic goal-mouth, penalty-spot, and center-spot wear patches
  [marginX + 38, w - marginX - 38].forEach((gx) => {
    const wear = ctx.createRadialGradient(gx, h / 2, 12, gx, h / 2, 82);
    wear.addColorStop(0, 'rgba(128, 104, 58, 0.25)');
    wear.addColorStop(0.55, 'rgba(104, 92, 52, 0.1)');
    wear.addColorStop(1, 'rgba(104, 92, 52, 0)');
    ctx.fillStyle = wear;
    ctx.fillRect(gx - 88, h / 2 - 88, 176, 176);
  });
  const centerWear = ctx.createRadialGradient(w / 2, h / 2, 8, w / 2, h / 2, 60);
  centerWear.addColorStop(0, 'rgba(120, 105, 62, 0.11)');
  centerWear.addColorStop(1, 'rgba(120, 105, 62, 0)');
  ctx.fillStyle = centerWear;
  ctx.fillRect(w / 2 - 64, h / 2 - 64, 128, 128);

  // Fine directional turf fibres. Short, slightly varied strokes read as grass
  // from broadcast camera heights without creating thousands of 3D objects.
  const grainCount = soft ? 7000 : 12000;
  for (let i = 0; i < grainCount; i++) {
    const gx = Math.random() * w;
    const gy = Math.random() * h;
    const lightBlade = Math.random() > 0.46;
    const bladeLength = soft ? 2.2 : 2.8 + Math.random() * 1.8;
    ctx.strokeStyle = lightBlade ? 'rgba(222,255,218,0.045)' : 'rgba(0,18,5,0.055)';
    ctx.lineWidth = Math.random() > 0.7 ? 1.35 : 0.8;
    ctx.beginPath();
    ctx.moveTo(gx, gy);
    ctx.lineTo(gx + (Math.random() - 0.5) * 1.2, gy + bladeLength);
    ctx.stroke();
  }

  // Very subtle broad wear variation keeps the turf from looking like a flat
  // repeating checkerboard while preserving clear pitch markings.
  for (let patch = 0; patch < (soft ? 18 : 32); patch++) {
    const px = marginX + Math.random() * pw;
    const py = marginY + Math.random() * ph;
    const radius = 18 + Math.random() * 34;
    const wear = ctx.createRadialGradient(px, py, 1, px, py, radius);
    wear.addColorStop(0, 'rgba(8,35,12,0.055)');
    wear.addColorStop(1, 'rgba(8,35,12,0)');
    ctx.fillStyle = wear;
    ctx.fillRect(px - radius, py - radius, radius * 2, radius * 2);
  }

  // Soft goal-line depth shadows
  const goalShadeL = ctx.createLinearGradient(marginX - 36, 0, marginX, 0);
  goalShadeL.addColorStop(0, 'rgba(0,0,0,0.38)');
  goalShadeL.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = goalShadeL;
  ctx.fillRect(marginX - 36, h / 2 - 135, 36, 270);

  const goalShadeR = ctx.createLinearGradient(w - marginX, 0, w - marginX + 36, 0);
  goalShadeR.addColorStop(0, 'rgba(0,0,0,0)');
  goalShadeR.addColorStop(1, 'rgba(0,0,0,0.38)');
  ctx.fillStyle = goalShadeR;
  ctx.fillRect(w - marginX, h / 2 - 135, 36, 270);

  // Subtle painted technical areas along top touchline
  ctx.save();
  ctx.setLineDash([12, 8]);
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.55)';
  ctx.lineWidth = 3;
  ctx.strokeRect(w / 2 - 260, marginY - 44, 150, 32);
  ctx.strokeRect(w / 2 + 110, marginY - 44, 150, 32);
  ctx.restore();

  // Regulation chalk lines with subtle paint-bleed halo
  const drawLines = (strokeStyle: string, lineWidth: number, fillSpots: boolean) => {
    ctx.strokeStyle = strokeStyle;
    ctx.fillStyle = strokeStyle;
    ctx.lineWidth = lineWidth;

    ctx.strokeRect(marginX, marginY, pw, ph);

    ctx.beginPath();
    ctx.moveTo(w / 2, marginY);
    ctx.lineTo(w / 2, h - marginY);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(w / 2, h / 2, 102, 0, Math.PI * 2);
    ctx.stroke();
    if (fillSpots) {
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, 8, 0, Math.PI * 2);
      ctx.fill();
    }

    const boxW = 222;
    const boxH = 465;
    const sixW = 81;
    const sixH = 228;
    ctx.strokeRect(marginX, h / 2 - boxH / 2, boxW, boxH);
    ctx.strokeRect(marginX, h / 2 - sixH / 2, sixW, sixH);
    if (fillSpots) {
      ctx.beginPath();
      ctx.arc(marginX + 153, h / 2, 7.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(marginX + 153, h / 2, 84, -0.68, 0.68);
    ctx.stroke();

    ctx.strokeRect(w - marginX - boxW, h / 2 - boxH / 2, boxW, boxH);
    ctx.strokeRect(w - marginX - sixW, h / 2 - sixH / 2, sixW, sixH);
    if (fillSpots) {
      ctx.beginPath();
      ctx.arc(w - marginX - 153, h / 2, 7.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(w - marginX - 153, h / 2, 84, Math.PI - 0.68, Math.PI + 0.68);
    ctx.stroke();

    const r = 21;
    [
      [marginX, marginY, 0, Math.PI / 2],
      [w - marginX, marginY, Math.PI / 2, Math.PI],
      [w - marginX, h - marginY, Math.PI, Math.PI * 1.5],
      [marginX, h - marginY, Math.PI * 1.5, Math.PI * 2],
    ].forEach(([cx, cy, a0, a1]) => {
      ctx.beginPath();
      ctx.arc(cx, cy, r, a0, a1);
      ctx.stroke();
    });
  };

  drawLines('rgba(255, 255, 255, 0.22)', 11, false);
  drawLines('rgba(252, 253, 255, 0.96)', 6.6, true);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

/**
 * Linear roughness map so mowed turf bands catch floodlights with authentic evening dew sheen.
 */
export function createPitchRoughnessTexture(maxAniso: number): THREE.CanvasTexture {
  const w = 512;
  const h = 320;
  const { canvas, ctx } = safeCreateCanvas2d(w, h);
  if (!ctx) return makeFallbackTexture(canvas, THREE.NoColorSpace);

  ctx.fillStyle = '#e4e4e4';
  ctx.fillRect(0, 0, w, h);

  const marginX = 28;
  const marginY = 24;
  const pw = w - marginX * 2;
  const ph = h - marginY * 2;
  const stripes = 18;
  const stripeW = pw / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#9c9c9c' : '#cfcfcf';
    ctx.fillRect(marginX + i * stripeW, marginY, stripeW + 0.5, ph);
  }

  const rows = 10;
  const rowH = ph / rows;
  for (let r = 0; r < rows; r++) {
    if (r % 2 === 0) {
      ctx.fillStyle = 'rgba(0,0,0,0.08)';
      ctx.fillRect(marginX, marginY + r * rowH, pw, rowH);
    }
  }

  ctx.strokeStyle = '#f5f5f5';
  ctx.lineWidth = 2.6;
  ctx.strokeRect(marginX, marginY, pw, ph);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

/**
 * Crisp repeating grass-blade micro-bump texture so grazing broadcast angles feel tactile.
 */
export function createPitchBumpTexture(maxAniso: number): THREE.CanvasTexture {
  const s = 256;
  const { canvas, ctx } = safeCreateCanvas2d(s, s);
  if (!ctx) return makeFallbackTexture(canvas, THREE.NoColorSpace);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, s, s);
  for (let i = 0; i < 5500; i++) {
    const x = Math.random() * s;
    const y = Math.random() * s;
    const v = 78 + Math.floor(Math.random() * 116);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(x, y, Math.random() > 0.5 ? 2 : 1.2, 3.2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(20, 12);
  tex.anisotropy = maxAniso;
  return tex;
}

export function createSoccerBallTexture(maxAniso: number): THREE.CanvasTexture {
  const s = 1024;
  const { canvas, ctx } = safeCreateCanvas2d(512, 512);
  if (!ctx) return makeFallbackTexture(canvas);
  ctx.scale(0.5, 0.5);

  // Pearlescent match-ball base with subtle panel seam shading
  const base = ctx.createLinearGradient(0, 0, 0, s);
  base.addColorStop(0, '#ffffff');
  base.addColorStop(0.5, '#f1f5f9');
  base.addColorStop(1, '#e2e8f0');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, s, s);

  // Subtle geometric panel grid lines
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.16)';
  ctx.lineWidth = 4;
  for (let i = 0; i <= 8; i++) {
    const pos = (i / 8) * s;
    ctx.beginPath();
    ctx.moveTo(0, pos);
    ctx.lineTo(s, pos);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(pos, 0);
    ctx.lineTo(pos, s);
    ctx.stroke();
  }

  // Modern European championship embossed star panels with metallic gold bevels
  const patches = [
    [256, 256],
    [768, 256],
    [512, 512],
    [256, 768],
    [768, 768],
    [0, 512],
    [1024, 512],
    [512, 72],
    [512, 952],
  ];
  patches.forEach(([x, y], i) => {
    ctx.beginPath();
    const sides = 5;
    const rad = i === 2 ? 96 : 84;
    for (let k = 0; k < sides; k++) {
      const ang = (k / sides) * Math.PI * 2 - Math.PI / 2;
      const px = x + Math.cos(ang) * rad;
      const py = y + Math.sin(ang) * rad;
      if (k === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();

    const pGrad = ctx.createRadialGradient(x - 14, y - 14, 10, x, y, rad);
    if (i % 2 === 0) {
      pGrad.addColorStop(0, '#1e293b');
      pGrad.addColorStop(1, '#050b18');
    } else {
      pGrad.addColorStop(0, '#2563eb');
      pGrad.addColorStop(1, '#0f2557');
    }
    ctx.fillStyle = pGrad;
    ctx.fill();

    ctx.lineWidth = 10;
    ctx.strokeStyle = '#fbbf24';
    ctx.stroke();
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.stroke();
  });

  // Subtle polyurethane dimple pattern across the ball skin
  ctx.fillStyle = 'rgba(15, 23, 42, 0.06)';
  for (let y = 12; y < s; y += 22) {
    for (let x = y % 44 === 12 ? 12 : 22; x < s; x += 22) {
      ctx.beginPath();
      ctx.arc(x, y, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export function createBallRoughnessTexture(maxAniso: number): THREE.CanvasTexture {
  const s = 512;
  const { canvas, ctx } = safeCreateCanvas2d(256, 256);
  if (!ctx) return makeFallbackTexture(canvas, THREE.NoColorSpace);
  ctx.scale(0.5, 0.5);
  ctx.fillStyle = '#3c3c3c'; // glossy thermal-bonded panels
  ctx.fillRect(0, 0, s, s);
  ctx.strokeStyle = '#cfcfcf'; // matte recessed seams
  ctx.lineWidth = 5;
  for (let i = 0; i <= s; i += 64) {
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(s, i);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, s);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export function createBallBumpTexture(maxAniso: number): THREE.CanvasTexture {
  const s = 512;
  const { canvas, ctx } = safeCreateCanvas2d(256, 256);
  if (!ctx) return makeFallbackTexture(canvas, THREE.NoColorSpace);
  ctx.scale(0.5, 0.5);
  ctx.fillStyle = '#a0a0a0';
  ctx.fillRect(0, 0, s, s);
  // Subtle micro-dimples
  ctx.fillStyle = '#707070';
  for (let y = 8; y < s; y += 16) {
    for (let x = y % 32 === 8 ? 8 : 16; x < s; x += 16) {
      ctx.beginPath();
      ctx.arc(x, y, 2.1, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Recessed thermal panel seams
  ctx.strokeStyle = '#202020';
  ctx.lineWidth = 4;
  for (let i = 0; i <= s; i += 64) {
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(s, i);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, s);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export function createJerseyTexture(
  primary: string,
  secondary: string,
  accent: string,
  stripe: 'solid' | 'vertical' | 'sash' | 'half',
  number: number,
  maxAniso: number,
  playerName?: string
): THREE.CanvasTexture {
  const w = 1024;
  const h = 512;
  const { canvas, ctx } = safeCreateCanvas2d(512, 256);
  if (!ctx) return makeFallbackTexture(canvas);
  ctx.save();
  ctx.scale(0.5, 0.5);

  ctx.fillStyle = primary;
  ctx.fillRect(0, 0, w, h);

  if (stripe === 'vertical') {
    ctx.fillStyle = secondary;
    const stripeCount = 12;
    for (let i = 0; i < stripeCount; i += 2) {
      ctx.fillRect((i * w) / stripeCount, 0, w / stripeCount, h);
    }
  } else if (stripe === 'half') {
    ctx.fillStyle = secondary;
    ctx.fillRect(0, 0, w * 0.18, h);
    ctx.fillRect(w * 0.32, 0, w * 0.18, h);
    ctx.fillRect(w * 0.5, 0, w * 0.18, h);
    ctx.fillRect(w * 0.82, 0, w * 0.18, h);
  } else if (stripe === 'sash') {
    ctx.fillStyle = secondary;
    ctx.fillRect(w * 0.19, 0, w * 0.12, h);
    ctx.fillRect(w * 0.69, 0, w * 0.12, h);
    ctx.fillStyle = accent;
    ctx.fillRect(w * 0.18, 0, w * 0.012, h);
    ctx.fillRect(w * 0.31, 0, w * 0.012, h);
    ctx.fillRect(w * 0.68, 0, w * 0.012, h);
    ctx.fillRect(w * 0.81, 0, w * 0.012, h);
  } else {
    // Modern subtle diagonal tonal jacquard kit pattern
    ctx.save();
    ctx.fillStyle = 'rgba(255,255,255,0.045)';
    for (let i = -h; i < w + h; i += 48) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 22, 0);
      ctx.lineTo(i - h * 0.4 + 22, h);
      ctx.lineTo(i - h * 0.4, h);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, 'rgba(255,255,255,0.11)');
    grad.addColorStop(0.5, 'rgba(0,0,0,0)');
    grad.addColorStop(1, 'rgba(0,0,0,0.2)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Tailored athletic side ventilation stripes
    ctx.fillStyle = accent;
    ctx.globalAlpha = 0.82;
    ctx.fillRect(0, 0, 22, h);
    ctx.fillRect(w * 0.5 - 11, 0, 22, h);
    ctx.fillRect(w - 22, 0, 22, h);
    ctx.globalAlpha = 1;
  }

  // Breathable hexagonal polyester micro-knit weave
  ctx.fillStyle = 'rgba(255,255,255,0.032)';
  for (let y = 0; y < h; y += 8) {
    for (let x = y % 16 === 0 ? 0 : 4; x < w; x += 8) {
      ctx.fillRect(x, y, 2.5, 3);
    }
  }

  // Tailored subtle chest/waist shading for 3D muscle drape depth
  const torsoAO = ctx.createLinearGradient(0, 0, 0, h);
  torsoAO.addColorStop(0, 'rgba(0,0,0,0.18)');
  torsoAO.addColorStop(0.18, 'rgba(0,0,0,0)');
  torsoAO.addColorStop(0.84, 'rgba(0,0,0,0)');
  torsoAO.addColorStop(1, 'rgba(0,0,0,0.22)');
  ctx.fillStyle = torsoAO;
  ctx.fillRect(0, 0, w, h);

  // Fine double-stitched side seams and subtle shoulder construction lines.
  // These details remain deliberately low-contrast so club colours stay dominant.
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 7]);
  [26, w - 26].forEach((x) => {
    ctx.beginPath();
    ctx.moveTo(x, 54);
    ctx.lineTo(x, h - 38);
    ctx.stroke();
  });
  ctx.setLineDash([]);
  ctx.strokeStyle = 'rgba(0,0,0,0.12)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(w * 0.08, 58);
  ctx.quadraticCurveTo(w * 0.25, 84, w * 0.42, 58);
  ctx.moveTo(w * 0.58, 58);
  ctx.quadraticCurveTo(w * 0.75, 84, w * 0.92, 58);
  ctx.stroke();
  ctx.restore();

  // Ribbed collar & waist hem trim
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, w, 34);
  ctx.fillRect(0, h - 24, w, 24);
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.fillRect(0, 34, w, 5);

  const primaryLower = primary.toLowerCase();
  const isLight =
    primaryLower === '#f8fafc' ||
    primaryLower === '#facc15' ||
    primaryLower === '#ffffff' ||
    primaryLower === '#38bdf8' ||
    primaryLower === '#fef08a';
  const ink = isLight ? '#0f172a' : '#f8fafc';
  const outline = isLight ? 'rgba(255,255,255,0.88)' : 'rgba(0,0,0,0.82)';

  // FRONT CENTER (w * 0.25)
  const frontX = w * 0.25;
  ctx.fillStyle = secondary === primary ? accent : secondary;
  ctx.beginPath();
  ctx.moveTo(frontX - 48, 0);
  ctx.lineTo(frontX + 48, 0);
  ctx.lineTo(frontX, 74);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 6;
  ctx.stroke();

  // Embroidered club crest shield on left chest
  ctx.save();
  ctx.translate(frontX + 74, 134);
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.moveTo(-24, -26);
  ctx.lineTo(24, -26);
  ctx.lineTo(24, 4);
  ctx.quadraticCurveTo(24, 24, 0, 34);
  ctx.quadraticCurveTo(-24, 24, -24, 4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = primary;
  ctx.beginPath();
  ctx.moveTo(-17, -19);
  ctx.lineTo(17, -19);
  ctx.lineTo(17, 2);
  ctx.quadraticCurveTo(17, 17, 0, 25);
  ctx.quadraticCurveTo(-17, 17, -17, 2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.arc(0, -34, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Minimal athletic kit-maker emblem on right chest
  ctx.strokeStyle = ink;
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(frontX - 88, 136);
  ctx.lineTo(frontX - 58, 146);
  ctx.lineTo(frontX - 42, 124);
  ctx.stroke();

  // Crisp sponsor chest wordmark
  ctx.fillStyle = ink;
  ctx.globalAlpha = 0.88;
  ctx.font = '800 32px "Barlow Condensed", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('POWER SOCCER', frontX, 248);
  ctx.globalAlpha = 0.55;
  ctx.fillRect(frontX - 58, 274, 116, 5);
  ctx.globalAlpha = 1;

  // Small crisp front squad number
  ctx.font = '700 42px "Barlow Condensed", sans-serif';
  ctx.fillStyle = ink;
  ctx.fillText(String(number), frontX - 54, 176);

  // BACK CENTER (w * 0.75) — Real Surname + High-Res Outlined Number
  const backX = w * 0.75;
  const label = (playerName || '').toUpperCase().slice(0, 12);
  if (label) {
    ctx.font = 'bold 54px "Barlow Condensed", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 8;
    ctx.strokeStyle = outline;
    ctx.strokeText(label, backX, 124);
    ctx.fillStyle = ink;
    ctx.fillText(label, backX, 124);
  }

  ctx.font = '800 228px "Barlow Condensed", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 12;
  ctx.strokeStyle = outline;
  ctx.strokeText(String(number), backX, 294);
  ctx.fillStyle = ink;
  ctx.fillText(String(number), backX, 294);

  ctx.restore();
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

/**
 * Roughness map for match kits so heat-pressed numbers/crests reflect floodlights slightly
 * while breathable polyester fabric remains soft and matte with velvet sheen.
 */
export function createJerseyRoughnessTexture(maxAniso: number): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const { canvas, ctx } = safeCreateCanvas2d(256, 128);
  if (!ctx) return makeFallbackTexture(canvas, THREE.NoColorSpace);
  ctx.scale(0.5, 0.5);
  ctx.fillStyle = '#cfcfcf'; // soft matte athletic polyester
  ctx.fillRect(0, 0, w, h);

  // Subtle glossy heat-pressed crest & sponsor band zones
  ctx.fillStyle = '#626262';
  ctx.fillRect(w * 0.25 - 42, 114, 84, 24);
  ctx.beginPath();
  ctx.arc(w * 0.25 + 37, 67, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(w * 0.75 - 48, 86, 96, 114);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

export function createLedBoardTexture(colorA: string, colorB: string, label: string): THREE.CanvasTexture {
  const w = 2048;
  const h = 128;
  const { canvas, ctx } = safeCreateCanvas2d(1024, 64);
  if (!ctx) return makeFallbackTexture(canvas);
  ctx.scale(0.5, 0.5);

  const grad = ctx.createLinearGradient(0, 0, w, 0);
  grad.addColorStop(0, '#040914');
  grad.addColorStop(0.22, colorA);
  grad.addColorStop(0.45, '#071122');
  grad.addColorStop(0.7, colorB);
  grad.addColorStop(0.92, '#040914');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Diagonal luminous LED broadcast accent slashes
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  for (let x = 0; x < w; x += 256) {
    ctx.beginPath();
    ctx.moveTo(x + 40, 0);
    ctx.lineTo(x + 88, 0);
    ctx.lineTo(x + 36, h);
    ctx.lineTo(x - 12, h);
    ctx.closePath();
    ctx.fill();
  }

  // Crisp LED text panels
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 60px "Barlow Condensed", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, w * 0.25, h / 2);
  ctx.fillText('POWER SOCCER  ·  EMMANUEL TECH', w * 0.75, h / 2);

  // Subtle LED horizontal pixel scanline texture
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  for (let y = 0; y < h; y += 6) {
    ctx.fillRect(0, y, w, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.repeat.x = 3;
  return tex;
}

/**
 * Procedural terraced stadium seating & concrete stair aisle texture so grandstands
 * look richly architectural instead of plain flat colored blocks.
 */
export function createStadiumSeatsTexture(
  primaryHex: string,
  secondaryHex: string,
  maxAniso: number
): THREE.CanvasTexture {
  const w = 512;
  const h = 512;
  const { canvas, ctx } = safeCreateCanvas2d(w, h);
  if (!ctx) return makeFallbackTexture(canvas);

  ctx.fillStyle = '#0c1322';
  ctx.fillRect(0, 0, w, h);

  const rows = 18;
  const rowH = h / rows;
  for (let r = 0; r < rows; r++) {
    const y = r * rowH;
    // Concrete riser shadow
    ctx.fillStyle = '#070c16';
    ctx.fillRect(0, y, w, rowH * 0.36);

    // Individual stadium seat blocks
    const seats = 28;
    const seatW = w / seats;
    for (let c = 0; c < seats; c++) {
      // Concrete vertical stair aisles every 7 seats
      if (c % 7 === 0) {
        ctx.fillStyle = '#334155';
        ctx.fillRect(c * seatW, y, seatW, rowH);
        ctx.fillStyle = '#64748b';
        ctx.fillRect(c * seatW + 2, y + rowH * 0.45, seatW - 4, 2);
        continue;
      }
      const isBand = r >= 6 && r <= 11;
      ctx.fillStyle = isBand ? secondaryHex : primaryHex;
      ctx.globalAlpha = 0.72 + ((r * 7 + c * 13) % 5) * 0.06;
      ctx.fillRect(c * seatW + 2, y + rowH * 0.34, seatW - 4, rowH * 0.56);
    }
    ctx.globalAlpha = 1;
  }

  // Dark vomitory tunnel entrances midway up the tier
  [128, 384].forEach((tx) => {
    ctx.fillStyle = '#03060c';
    ctx.fillRect(tx - 24, h * 0.46, 48, 56);
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 3;
    ctx.strokeRect(tx - 24, h * 0.46, 48, 56);
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  tex.anisotropy = maxAniso;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const s = 128;
  const { canvas, ctx } = safeCreateCanvas2d(s, s);
  if (!ctx) return makeFallbackTexture(canvas);
  const grad = ctx.createRadialGradient(s / 2, s / 2, 4, s / 2, s / 2, s / 2);
  grad.addColorStop(0, 'rgba(0,0,0,0.68)');
  grad.addColorStop(0.45, 'rgba(0,0,0,0.34)');
  grad.addColorStop(0.8, 'rgba(0,0,0,0.08)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, s, s);
  const tex = new THREE.CanvasTexture(canvas);
  return tex;
}

/**
 * Soft radial bokeh glow sprite so particles (fire shot, turf spray, flashes, confetti)
 * render smoothly instead of sharp pixel squares.
 */
export function createSoftParticleTexture(): THREE.CanvasTexture {
  const s = 64;
  const { canvas, ctx } = safeCreateCanvas2d(s, s);
  if (!ctx) return makeFallbackTexture(canvas);
  const grad = ctx.createRadialGradient(s / 2, s / 2, 2, s / 2, s / 2, s / 2);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.35, 'rgba(255,255,255,0.72)');
  grad.addColorStop(0.7, 'rgba(255,255,255,0.18)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, s, s);
  const tex = new THREE.CanvasTexture(canvas);
  return tex;
}

/**
 * Cinematic starburst flare sprite for stadium floodlight gantries.
 */
export function createLightFlareTexture(): THREE.CanvasTexture {
  const s = 128;
  const { canvas, ctx } = safeCreateCanvas2d(s, s);
  if (!ctx) return makeFallbackTexture(canvas);
  const cx = s / 2;
  const cy = s / 2;
  const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, s / 2);
  grad.addColorStop(0, 'rgba(255,253,235,0.95)');
  grad.addColorStop(0.22, 'rgba(255,244,196,0.52)');
  grad.addColorStop(0.55, 'rgba(186,230,253,0.16)');
  grad.addColorStop(1, 'rgba(186,230,253,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, s, s);

  // Subtle horizontal broadcast anamorphic streak
  const streak = ctx.createLinearGradient(0, cy, s, cy);
  streak.addColorStop(0, 'rgba(255,255,255,0)');
  streak.addColorStop(0.5, 'rgba(224,242,254,0.48)');
  streak.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = streak;
  ctx.fillRect(0, cy - 3, s, 6);

  const tex = new THREE.CanvasTexture(canvas);
  return tex;
}

export function createNetTexture(): THREE.CanvasTexture {
  const s = 256;
  const { canvas, ctx } = safeCreateCanvas2d(s, s);
  if (!ctx) return makeFallbackTexture(canvas);
  ctx.clearRect(0, 0, s, s);
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.9)';
  ctx.lineWidth = 3.2;
  const step = 22;
  for (let i = -s; i < s * 2; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + s, s);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(i + s, 0);
    ctx.lineTo(i, s);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3.2, 1.5);
  return tex;
}

export function createFaceTexture(
  skinHex: string,
  hairHex: string,
  facialHair: 'none' | 'stubble' | 'full_beard' | 'goatee',
  maxAniso: number
): THREE.CanvasTexture {
  const w = 1024;
  const h = 512;
  const { canvas, ctx } = safeCreateCanvas2d(512, 256);
  if (!ctx) return makeFallbackTexture(canvas);
  ctx.save();
  ctx.scale(0.5, 0.5);

  ctx.fillStyle = skinHex;
  ctx.fillRect(0, 0, w, h);

  // Subtle subsurface warmth & cranium ambient shading
  const shadeGrad = ctx.createLinearGradient(0, 0, 0, h);
  shadeGrad.addColorStop(0, 'rgba(0,0,0,0.12)');
  shadeGrad.addColorStop(0.45, 'rgba(255,255,255,0.06)');
  shadeGrad.addColorStop(0.8, 'rgba(0,0,0,0.06)');
  shadeGrad.addColorStop(1, 'rgba(0,0,0,0.28)');
  ctx.fillStyle = shadeGrad;
  ctx.fillRect(0, 0, w, h);

  // Face center aligns to Three.js SphereGeometry default UV front (+Z = u 0.25)
  const fx = w * 0.25;
  const fy = h * 0.52;

  // Soft forehead sheen & subtle temple contouring
  const foreSheen = ctx.createRadialGradient(fx, fy - 76, 12, fx, fy - 70, 96);
  foreSheen.addColorStop(0, 'rgba(255,245,235,0.16)');
  foreSheen.addColorStop(1, 'rgba(255,245,235,0)');
  ctx.fillStyle = foreSheen;
  ctx.fillRect(fx - 104, fy - 170, 208, 170);

  // Cheekbone blush & subtle jawline hollowing
  [-78, 78].forEach((ox) => {
    const blush = ctx.createRadialGradient(fx + ox, fy + 22, 8, fx + ox, fy + 22, 54);
    blush.addColorStop(0, 'rgba(215, 92, 82, 0.20)');
    blush.addColorStop(1, 'rgba(215, 92, 82, 0)');
    ctx.fillStyle = blush;
    ctx.fillRect(fx + ox - 58, fy - 34, 116, 116);

    const cheekShade = ctx.createRadialGradient(fx + ox * 1.15, fy + 74, 8, fx + ox * 1.15, fy + 74, 62);
    cheekShade.addColorStop(0, 'rgba(0, 0, 0, 0.14)');
    cheekShade.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = cheekShade;
    ctx.fillRect(fx + ox * 1.15 - 64, fy + 10, 128, 128);
  });

  // Sculpted nose bridge highlight + side contours + nostrils
  const bridge = ctx.createLinearGradient(fx, fy - 24, fx, fy + 32);
  bridge.addColorStop(0, 'rgba(255,245,235,0.22)');
  bridge.addColorStop(1, 'rgba(255,245,235,0.08)');
  ctx.fillStyle = bridge;
  ctx.beginPath();
  ctx.ellipse(fx, fy + 8, 10, 32, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(0,0,0,0.2)';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(fx - 14, fy - 20);
  ctx.quadraticCurveTo(fx - 20, fy + 24, fx - 10, fy + 34);
  ctx.moveTo(fx + 14, fy - 20);
  ctx.quadraticCurveTo(fx + 20, fy + 24, fx + 10, fy + 34);
  ctx.stroke();

  ctx.fillStyle = 'rgba(20,8,6,0.3)';
  ctx.beginPath();
  ctx.ellipse(fx - 12, fy + 36, 9, 5.5, 0.22, 0, Math.PI * 2);
  ctx.ellipse(fx + 12, fy + 36, 9, 5.5, -0.22, 0, Math.PI * 2);
  ctx.fill();

  // Natural detailed almond eyes with iris gradient & limbal ring
  [-56, 56].forEach((ox) => {
    const ex = fx + ox;
    const ey = fy - 24;

    const sock = ctx.createRadialGradient(ex, ey, 8, ex, ey, 44);
    sock.addColorStop(0, 'rgba(0,0,0,0.22)');
    sock.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sock;
    ctx.fillRect(ex - 46, ey - 38, 92, 76);

    // Sclera with soft top lid shadow
    ctx.fillStyle = '#f1f5f9';
    ctx.beginPath();
    ctx.ellipse(ex, ey, 28, 14.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Iris + dark outer ring
    const irisGrad = ctx.createRadialGradient(ex, ey, 3, ex, ey, 13);
    irisGrad.addColorStop(0, '#5c3a21');
    irisGrad.addColorStop(0.75, '#3b2416');
    irisGrad.addColorStop(1, '#0f172a');
    ctx.fillStyle = irisGrad;
    ctx.beginPath();
    ctx.arc(ex, ey, 12.6, 0, Math.PI * 2);
    ctx.fill();

    // Pupil + dual catchlights
    ctx.fillStyle = '#090d16';
    ctx.beginPath();
    ctx.arc(ex, ey, 6.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ex - 4.4, ey - 4.4, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath();
    ctx.arc(ex + 3.6, ey + 3.2, 1.5, 0, Math.PI * 2);
    ctx.fill();

    // Upper & subtle lower eyelid creases
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(ex - 28, ey - 2);
    ctx.quadraticCurveTo(ex, ey - 18, ex + 28, ey - 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(0, 0, 0, 0.22)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(ex - 22, ey + 10);
    ctx.quadraticCurveTo(ex, ey + 18, ex + 22, ey + 10);
    ctx.stroke();

    // Sculpted natural feathered eyebrow
    ctx.strokeStyle = hairHex;
    ctx.lineWidth = 11;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(ex - 34, ey - 30);
    ctx.quadraticCurveTo(ex, ey - 42, ex + 34, ey - 32);
    ctx.stroke();
  });

  // Subtle philtrum groove
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  ctx.beginPath();
  ctx.ellipse(fx, fy + 58, 7, 14, 0, 0, Math.PI * 2);
  ctx.fill();

  // Facial hair rendered with soft layered blending
  if (facialHair === 'full_beard') {
    ctx.fillStyle = hairHex;
    ctx.globalAlpha = 0.84;
    ctx.beginPath();
    ctx.moveTo(fx - 128, fy + 16);
    ctx.quadraticCurveTo(fx - 120, fy + 152, fx, fy + 172);
    ctx.quadraticCurveTo(fx + 120, fy + 152, fx + 128, fy + 16);
    ctx.quadraticCurveTo(fx + 88, fy + 88, fx, fy + 84);
    ctx.quadraticCurveTo(fx - 88, fy + 88, fx - 128, fy + 16);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(fx, fy + 54, 52, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  } else if (facialHair === 'stubble') {
    ctx.fillStyle = hairHex;
    ctx.globalAlpha = 0.22;
    ctx.beginPath();
    ctx.moveTo(fx - 116, fy + 32);
    ctx.quadraticCurveTo(fx - 108, fy + 144, fx, fy + 160);
    ctx.quadraticCurveTo(fx + 108, fy + 144, fx + 116, fy + 32);
    ctx.quadraticCurveTo(fx + 80, fy + 88, fx, fy + 88);
    ctx.quadraticCurveTo(fx - 80, fy + 88, fx - 116, fy + 32);
    ctx.fill();
    ctx.globalAlpha = 1;
  } else if (facialHair === 'goatee') {
    ctx.fillStyle = hairHex;
    ctx.globalAlpha = 0.82;
    ctx.beginPath();
    ctx.ellipse(fx, fy + 116, 36, 28, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(fx, fy + 56, 36, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // Two-tone natural lips with subtle shine
  ctx.fillStyle = 'rgba(130, 56, 48, 0.78)';
  ctx.beginPath();
  ctx.ellipse(fx, fy + 76, 34, 10.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 220, 210, 0.16)';
  ctx.beginPath();
  ctx.ellipse(fx, fy + 80, 20, 3.8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(40, 15, 12, 0.62)';
  ctx.lineWidth = 3.8;
  ctx.beginPath();
  ctx.moveTo(fx - 36, fy + 76);
  ctx.quadraticCurveTo(fx, fy + 80, fx + 36, fy + 76);
  ctx.stroke();

  ctx.restore();
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}
