import * as THREE from 'three';

function setupTexture(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

// Warm oak wood plank flooring (#C68B59 with subtle plank tones and #9C6234 grout seams)
export function woodPlankTexture(
  anisotropy: number,
  repeatX = 2.5,
  repeatY = 2.2
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const plankTones = ['#C68B59', '#BF8452', '#CD9362', '#C38856', '#CA8E5C'];
  const rows = 8;
  const rowH = size / rows;

  for (let r = 0; r < rows; r++) {
    const y = r * rowH;
    const offset = (r % 2) * (size * 0.46);
    const cols = 2;
    const colW = size / cols;

    for (let c = -1; c <= cols; c++) {
      const x = c * colW + offset;
      const tone = plankTones[(r * 3 + c + 4) % plankTones.length];
      ctx.fillStyle = tone;
      ctx.fillRect(x, y, colW, rowH);

      // Subtle wood grain fibers (#9C6234 tint)
      ctx.strokeStyle = 'rgba(156, 98, 52, 0.22)';
      ctx.lineWidth = 1.2;
      for (let g = 0; g < 4; g++) {
        const gy = y + 10 + g * 13;
        ctx.beginPath();
        ctx.moveTo(x + 4, gy);
        ctx.bezierCurveTo(
          x + colW * 0.35,
          gy + (g % 2 === 0 ? 2 : -2),
          x + colW * 0.7,
          gy + (g % 2 === 0 ? -1.5 : 1.5),
          x + colW - 4,
          gy
        );
        ctx.stroke();
      }

      // Vertical plank joint seam (#9C6234)
      ctx.strokeStyle = '#9C6234';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + rowH);
      ctx.stroke();
    }

    // Horizontal plank grout seam (#9C6234) with soft top highlight
    ctx.strokeStyle = '#9C6234';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 228, 194, 0.22)';
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(0, y + 2);
    ctx.lineTo(size, y + 2);
    ctx.stroke();
  }

  return setupTexture(canvas, anisotropy, repeatX, repeatY);
}

export const createFloorTexture = woodPlankTexture;

// Light blonde-oak desktop wood matching the studio desks
export function createOakWoodTexture(anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#efc898';
  ctx.fillRect(0, 0, 512, 256);

  for (let i = 0; i < 48; i++) {
    ctx.strokeStyle =
      i % 2 === 0 ? 'rgba(180, 120, 62, 0.12)' : 'rgba(255, 238, 210, 0.22)';
    ctx.lineWidth = 1 + (i % 2);
    const y = (i / 48) * 256;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(
      170,
      y + ((i % 5) - 2) * 2.5,
      340,
      y - ((i % 4) - 1) * 2.5,
      512,
      y
    );
    ctx.stroke();
  }

  return setupTexture(canvas, anisotropy, 1, 1);
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.08,
    size / 2,
    size / 2,
    size * 0.48
  );
  grad.addColorStop(0, 'rgba(65, 38, 18, 0.42)');
  grad.addColorStop(0.55, 'rgba(65, 38, 18, 0.16)');
  grad.addColorStop(1, 'rgba(65, 38, 18, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createMonitorScreenTexture(
  roleKind: 'pm' | 'bimo' | 'naya' | 'arga' | 'alya' | 'code_badge',
  anisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 320;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#243044';
  ctx.fillRect(0, 0, 512, 320);

  // Clean dark-slate monitor glow
  const grad = ctx.createLinearGradient(0, 0, 512, 320);
  grad.addColorStop(0, '#2a374e');
  grad.addColorStop(1, '#1a2334');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 320);

  if (roleKind === 'code_badge') {
    // Prominent </> emblem + subtle syntax accents matching the studio illustration
    ctx.fillStyle = '#182030';
    ctx.fillRect(0, 0, 512, 34);
    ['#fb7185', '#fbbf24', '#34d399'].forEach((dot, di) => {
      ctx.fillStyle = dot;
      ctx.beginPath();
      ctx.arc(24 + di * 20, 17, 5, 0, Math.PI * 2);
      ctx.fill();
    });

    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 118px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('</>', 256, 158);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';

    // Crisp colored code status bars along bottom
    ['#38bdf8', '#fbbf24', '#34d399'].forEach((barCol, bi) => {
      ctx.fillStyle = barCol;
      ctx.beginPath();
      ctx.roundRect(76 + bi * 124, 268, 108, 10, 5);
      ctx.fill();
    });
    return setupTexture(canvas, anisotropy, 1, 1);
  }

  const accent =
    roleKind === 'pm'
      ? '#f59e0b'
      : roleKind === 'bimo'
        ? '#38bdf8'
        : roleKind === 'naya'
          ? '#34d399'
          : roleKind === 'arga'
            ? '#38bdf8'
            : '#a78bfa';

  ctx.fillStyle = '#182030';
  ctx.fillRect(0, 0, 512, 38);
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.roundRect(16, 11, 96, 16, 6);
  ctx.fill();
  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 20px "JetBrains Mono", monospace';
  ctx.fillText('</>', 458, 26);

  if (roleKind === 'pm') {
    const cols = ['#38bdf8', '#f59e0b', '#10b981'];
    cols.forEach((c, i) => {
      ctx.fillStyle = '#1c2638';
      ctx.beginPath();
      ctx.roundRect(20 + i * 162, 56, 148, 240, 8);
      ctx.fill();
      ctx.fillStyle = c;
      ctx.fillRect(30 + i * 162, 66, 90, 14);
      for (let k = 0; k < 3; k++) {
        ctx.fillStyle = '#334155';
        ctx.fillRect(30 + i * 162, 94 + k * 62, 128, 48);
      }
    });
  } else {
    // Bright syntax-highlighted code lines + mini </> header badge matching reference monitors
    const lineColors = ['#38bdf8', '#fbbf24', '#34d399', '#e2e8f0', '#f472b6'];
    for (let r = 0; r < 10; r++) {
      const indent = (r % 3) * 26;
      ctx.fillStyle = lineColors[r % lineColors.length];
      ctx.beginPath();
      ctx.roundRect(28 + indent, 58 + r * 24, 96 + ((r * 49) % 180), 11, 5);
      ctx.fill();
      if (r % 2 === 0) {
        ctx.fillStyle = '#94a3b8';
        ctx.beginPath();
        ctx.roundRect(138 + indent + ((r * 49) % 140), 58 + r * 24, 68, 11, 5);
        ctx.fill();
      }
    }
  }

  return setupTexture(canvas, anisotropy, 1, 1);
}

export function createPresentationScreenTexture(
  anisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 360;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 640, 360);
  grad.addColorStop(0, '#0f172a');
  grad.addColorStop(1, '#1e293b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 640, 360);

  ctx.fillStyle = '#0b1220';
  ctx.fillRect(0, 0, 640, 54);
  ctx.fillStyle = '#f59e0b';
  ctx.font = 'bold 22px system-ui, -apple-system, sans-serif';
  ctx.fillText('TECH HUB HQ · METRIK PRODUKSI', 26, 35);

  const bars = [
    { label: 'Q1', val: 0.46, col: '#38bdf8' },
    { label: 'Q2', val: 0.64, col: '#818cf8' },
    { label: 'Q3', val: 0.78, col: '#34d399' },
    { label: 'Q4', val: 0.94, col: '#f59e0b' },
  ];
  bars.forEach((b, idx) => {
    const bx = 46 + idx * 92;
    const bh = Math.round(180 * b.val);
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.roundRect(bx, 94, 54, 190, 10);
    ctx.fill();

    ctx.fillStyle = b.col;
    ctx.beginPath();
    ctx.roundRect(bx, 284 - bh, 54, bh, 10);
    ctx.fill();

    ctx.fillStyle = '#cbd5e1';
    ctx.font = 'bold 18px system-ui, -apple-system, sans-serif';
    ctx.fillText(b.label, bx + 14, 316);
  });

  // Right-side KPI cards
  const kpis = [
    { title: 'VELOSITAS TIM', val: '+35%', col: '#38bdf8' },
    { title: 'KUALITAS RILIS', val: '+20%', col: '#34d399' },
    { title: 'KAPASITAS', val: '22 STAF', col: '#fbbf24' },
  ];
  kpis.forEach((k, i) => {
    const ky = 88 + i * 80;
    ctx.fillStyle = '#162235';
    ctx.beginPath();
    ctx.roundRect(420, ky, 194, 66, 12);
    ctx.fill();

    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 13px system-ui, -apple-system, sans-serif';
    ctx.fillText(k.title, 436, ky + 24);

    ctx.fillStyle = k.col;
    ctx.font = 'bold 24px ui-monospace, SFMono-Regular, monospace';
    ctx.fillText(k.val, 436, ky + 52);
  });

  return setupTexture(canvas, anisotropy, 1, 1);
}

export function createWhiteboardTexture(anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 420;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#fcfaf5';
  ctx.fillRect(0, 0, 768, 420);

  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 4;
  ctx.strokeRect(10, 10, 748, 400);

  ctx.fillStyle = '#334155';
  ctx.font = 'bold 24px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('ARSITEKTUR SISTEM & FLOWCHART', 34, 52);

  // Flowchart sticky-note blocks + arrows matching the image
  const boxes = [
    { x: 318, y: 74, w: 132, h: 52, c: '#fecdd3', t: 'PM BRIEF' },
    { x: 100, y: 170, w: 144, h: 64, c: '#fde68a', t: 'UI/UX FLOW' },
    { x: 312, y: 170, w: 144, h: 64, c: '#bae6fd', t: 'API CORE' },
    { x: 524, y: 170, w: 144, h: 64, c: '#bbf7d0', t: 'FRONTEND' },
    { x: 196, y: 288, w: 156, h: 62, c: '#ddd6fe', t: 'INTEGRASI' },
    { x: 422, y: 288, w: 156, h: 62, c: '#fde68a', t: 'QA RELEASE' },
  ];

  // Connector lines
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 4;
  const links: [number, number, number, number][] = [
    [384, 126, 172, 170],
    [384, 126, 384, 170],
    [384, 126, 596, 170],
    [172, 234, 274, 288],
    [384, 234, 274, 288],
    [384, 234, 500, 288],
    [596, 234, 500, 288],
  ];
  links.forEach(([x1, y1, x2, y2]) => {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  });

  boxes.forEach((b) => {
    ctx.fillStyle = b.c;
    ctx.beginPath();
    ctx.roundRect(b.x, b.y, b.w, b.h, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(51, 65, 85, 0.24)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#1e293b';
    ctx.font = 'bold 17px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(b.t, b.x + 14, b.y + 34);
  });

  return setupTexture(canvas, anisotropy, 1, 1);
}

export function createKanbanBoardTexture(anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 420;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#fcfaf5';
  ctx.fillRect(0, 0, 768, 420);

  const cols = [
    { title: 'ToDo', notes: ['#fecdd3', '#fde68a', '#bae6fd'] },
    { title: 'Kanban', notes: ['#bbf7d0', '#fde68a'] },
    { title: 'Progress', notes: ['#bae6fd', '#fecdd3', '#ddd6fe'] },
    { title: 'Done', notes: ['#bbf7d0', '#fde68a'] },
  ];

  const colW = 172;
  cols.forEach((col, i) => {
    const x = 24 + i * 184;
    ctx.fillStyle = '#f1f5f9';
    ctx.beginPath();
    ctx.roundRect(x, 26, colW, 368, 10);
    ctx.fill();
    ctx.fillStyle = '#334155';
    ctx.font = 'bold 22px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(col.title, x + 18, 60);

    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + 12, 74);
    ctx.lineTo(x + colW - 12, 74);
    ctx.stroke();

    col.notes.forEach((c, nIdx) => {
      const ny = 92 + nIdx * 92;
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.roundRect(x + 16, ny, colW - 32, 74, 8);
      ctx.fill();
      ctx.fillStyle = 'rgba(30, 41, 59, 0.25)';
      ctx.fillRect(x + 28, ny + 18, 92, 8);
      ctx.fillRect(x + 28, ny + 36, 68, 8);
    });
  });

  return setupTexture(canvas, anisotropy, 1, 1);
}

export function createCorkboardTexture(anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 320;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#d3a36d';
  ctx.fillRect(0, 0, 512, 320);

  // Subtle cork texture dots
  for (let i = 0; i < 420; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(140,88,40,0.16)' : 'rgba(245,215,175,0.16)';
    ctx.fillRect((i * 79) % 506, (i * 113) % 314, 4, 4);
  }

  const stickyNotes = [
    { x: 40, y: 42, c: '#fde68a', pin: '#ef4444' },
    { x: 162, y: 36, c: '#fecdd3', pin: '#3b82f6' },
    { x: 284, y: 46, c: '#bae6fd', pin: '#f59e0b' },
    { x: 392, y: 38, c: '#bbf7d0', pin: '#ef4444' },
    { x: 64, y: 170, c: '#bbf7d0', pin: '#3b82f6' },
    { x: 186, y: 178, c: '#fde68a', pin: '#10b981' },
    { x: 310, y: 168, c: '#fecdd3', pin: '#f59e0b' },
  ];
  stickyNotes.forEach((n) => {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.14)';
    ctx.beginPath();
    ctx.roundRect(n.x + 4, n.y + 5, 86, 86, 6);
    ctx.fill();
    ctx.fillStyle = n.c;
    ctx.beginPath();
    ctx.roundRect(n.x, n.y, 86, 86, 6);
    ctx.fill();
    ctx.fillStyle = 'rgba(30, 41, 59, 0.35)';
    ctx.fillRect(n.x + 12, n.y + 22, 58, 7);
    ctx.fillRect(n.x + 12, n.y + 38, 44, 7);
    // Pin head
    ctx.fillStyle = n.pin;
    ctx.beginPath();
    ctx.arc(n.x + 43, n.y + 10, 5, 0, Math.PI * 2);
    ctx.fill();
  });

  return setupTexture(canvas, anisotropy, 1, 1);
}

export function createClockFaceTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#fcfaf5';
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  // Hour hand
  ctx.beginPath();
  ctx.moveTo(128, 128);
  ctx.lineTo(94, 78);
  ctx.stroke();
  // Minute hand
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(128, 128);
  ctx.lineTo(172, 68);
  ctx.stroke();

  ctx.fillStyle = '#64748b';
  ctx.beginPath();
  ctx.arc(128, 128, 8, 0, Math.PI * 2);
  ctx.fill();

  return setupTexture(canvas, anisotropy, 1, 1);
}

export function createNameplateTexture(
  name: string,
  role: string,
  accentHex: string,
  anisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 384;
  canvas.height = 112;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 0, 384, 112);

  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 0, 14, 112);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 30px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(name, 30, 50);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '600 21px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(role, 30, 86);

  return setupTexture(canvas, anisotropy, 1, 1);
}

export function createKioskScreenTexture(
  statusText: string,
  subText: string,
  accentHex: string,
  anisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 384;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 384, 256);

  ctx.fillStyle = accentHex;
  ctx.fillRect(20, 20, 344, 12);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 34px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(statusText, 192, 124);

  ctx.fillStyle = accentHex;
  ctx.font = 'bold 22px "JetBrains Mono", monospace';
  ctx.fillText(subText, 192, 174);

  ctx.textAlign = 'left';
  return setupTexture(canvas, anisotropy, 1, 1);
}

export function createGlassFlowchartTexture(
  anisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 384;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, 640, 384);
  ctx.fillStyle = 'rgba(219, 234, 254, 0.22)';
  ctx.fillRect(0, 0, 640, 384);

  // Connector lines drawn cleanly in white/navy
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.lineWidth = 4;
  const links: [number, number, number, number][] = [
    [128, 120, 320, 96],
    [320, 96, 512, 120],
    [128, 120, 210, 255],
    [320, 96, 420, 255],
    [210, 255, 420, 255],
  ];
  links.forEach(([x1, y1, x2, y2]) => {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  });

  const nodes = [
    { x: 64, y: 78, w: 124, h: 66, c: '#fecdd3' },
    { x: 258, y: 54, w: 124, h: 66, c: '#f2c96b' },
    { x: 450, y: 78, w: 124, h: 66, c: '#7ba4db' },
    { x: 148, y: 214, w: 124, h: 66, c: '#bae6fd' },
    { x: 358, y: 214, w: 124, h: 66, c: '#bbf7d0' },
  ];
  nodes.forEach((n) => {
    ctx.fillStyle = n.c;
    ctx.beginPath();
    ctx.roundRect(n.x, n.y, n.w, n.h, 8);
    ctx.fill();
    ctx.fillStyle = 'rgba(30, 41, 59, 0.35)';
    ctx.fillRect(n.x + 16, n.y + 20, n.w - 32, 8);
    ctx.fillRect(n.x + 16, n.y + 38, n.w - 50, 8);
  });

  return setupTexture(canvas, anisotropy, 1, 1);
}

export function createClipboardTexture(anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 192;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#f7f4ef';
  ctx.fillRect(0, 0, 192, 256);

  ctx.fillStyle = '#7ba4db';
  ctx.fillRect(22, 26, 148, 16);

  for (let i = 0; i < 5; i++) {
    const y = 66 + i * 32;
    ctx.fillStyle = i < 3 ? '#10b981' : '#94a3b8';
    ctx.fillRect(24, y, 14, 14);
    ctx.fillStyle = '#475569';
    ctx.fillRect(48, y + 3, 114, 8);
  }

  return setupTexture(canvas, anisotropy, 1, 1);
}

export function createAreaRugTexture(
  anisotropy: number,
  variant: 'lounge' | 'executive' = 'lounge'
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const baseColor = variant === 'executive' ? '#1e293b' : '#cbd5e1';
  const innerColor = variant === 'executive' ? '#334155' : '#e2e8f0';
  const trimColor = variant === 'executive' ? '#d97706' : '#64748b';

  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle woven fabric stripes
  for (let y = 0; y < 512; y += 6) {
    ctx.fillStyle =
      y % 12 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.05)';
    ctx.fillRect(0, y, 512, 3);
  }
  for (let x = 0; x < 512; x += 8) {
    ctx.fillStyle =
      x % 16 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(15,23,42,0.04)';
    ctx.fillRect(x, 0, 4, 512);
  }

  // Geometric border inset
  ctx.strokeStyle = trimColor;
  ctx.lineWidth = 10;
  ctx.strokeRect(26, 26, 460, 460);

  ctx.fillStyle = innerColor;
  ctx.fillRect(46, 46, 420, 420);

  // Subtle weave inside inner rug
  for (let y = 46; y < 466; y += 8) {
    ctx.fillStyle =
      variant === 'executive'
        ? 'rgba(255,255,255,0.035)'
        : 'rgba(100,116,139,0.06)';
    ctx.fillRect(46, y, 420, 3);
  }

  // Center diamond motif
  ctx.strokeStyle =
    variant === 'executive'
      ? 'rgba(245, 158, 11, 0.35)'
      : 'rgba(59, 130, 246, 0.24)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(256, 98);
  ctx.lineTo(414, 256);
  ctx.lineTo(256, 414);
  ctx.lineTo(98, 256);
  ctx.closePath();
  ctx.stroke();

  return setupTexture(canvas, anisotropy, 1, 1);
}

export function createMeetingScreenTexture(
  anisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 360;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 640, 360);
  grad.addColorStop(0, '#0f172a');
  grad.addColorStop(1, '#1e293b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 640, 360);

  ctx.fillStyle = '#0b1220';
  ctx.fillRect(0, 0, 640, 58);

  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 21px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('RUANG MEETING KACA · BRIEFING TIM & KLIEN', 24, 37);

  // Sprint stages visual pipeline
  const stages = [
    { label: 'PM', col: '#f59e0b', pct: '100%' },
    { label: 'UI/UX', col: '#ec4899', pct: '85%' },
    { label: 'DEV', col: '#38bdf8', pct: '64%' },
    { label: 'QA', col: '#10b981', pct: '40%' },
  ];
  stages.forEach((st, idx) => {
    const sx = 28 + idx * 148;
    ctx.fillStyle = '#162235';
    ctx.beginPath();
    ctx.roundRect(sx, 82, 134, 96, 12);
    ctx.fill();

    ctx.fillStyle = st.col;
    ctx.fillRect(sx + 14, 98, 42, 8);

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 20px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(st.label, sx + 14, 134);

    ctx.fillStyle = st.col;
    ctx.font = 'bold 22px "JetBrains Mono", monospace';
    ctx.fillText(st.pct, sx + 14, 164);
  });

  // Bottom briefing perk banner
  ctx.fillStyle = '#0b1a2e';
  ctx.beginPath();
  ctx.roundRect(28, 202, 584, 128, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = '#e0f2fe';
  ctx.font = 'bold 22px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('AGENDA BRIEFING HARIAN STUDIO', 48, 244);

  ctx.fillStyle = '#34d399';
  ctx.font = 'bold 20px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('• Sinkronisasi PMO & Klien · +10% Kecepatan Tim', 48, 282);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 17px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('Klik ruangan ini untuk mengadakan Briefing Tim', 48, 312);

  return setupTexture(canvas, anisotropy, 1, 1);
}


