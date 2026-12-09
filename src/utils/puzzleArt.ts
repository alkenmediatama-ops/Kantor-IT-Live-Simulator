import { PuzzleTheme } from '../types/game';

const cachedArtDataUrls = new Map<PuzzleTheme, string>();

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawGridOverlay(
  ctx: CanvasRenderingContext2D,
  size: number,
  lineColor: string
) {
  ctx.save();
  ctx.strokeStyle = lineColor;
  ctx.lineWidth = 1;
  const step = size / 12;
  for (let i = 1; i < 12; i++) {
    ctx.beginPath();
    ctx.moveTo(i * step, 0);
    ctx.lineTo(i * step, size);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, i * step);
    ctx.lineTo(size, i * step);
    ctx.stroke();
  }
  ctx.restore();
}

export function getPuzzleArtworkUrl(theme: PuzzleTheme): string {
  const existing = cachedArtDataUrls.get(theme);
  if (existing) return existing;

  const size = 720;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  if (theme === 'prd_blueprint') {
    const grad = ctx.createLinearGradient(0, 0, size, size);
    grad.addColorStop(0, '#0f172a');
    grad.addColorStop(1, '#1e293b');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
    drawGridOverlay(ctx, size, 'rgba(148, 163, 184, 0.12)');

    // Header bar
    ctx.fillStyle = '#f59e0b';
    roundRect(ctx, 48, 44, size - 96, 86, 16);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 34px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('PRD · BLUEPRINT PRODUK', 78, 99);

    // 3 distinct colorful flow modules across the 3x3 quadrants so puzzle pieces are unmistakable
    // Top-left / mid-left user card
    ctx.fillStyle = '#38bdf8';
    roundRect(ctx, 56, 168, 280, 175, 18);
    ctx.fill();
    ctx.fillStyle = '#0c4a6e';
    ctx.font = 'bold 26px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('01. USER FLOW', 82, 222);
    ctx.fillStyle = '#e0f2fe';
    ctx.fillRect(82, 248, 210, 18);
    ctx.fillRect(82, 282, 160, 18);

    // Top-right / mid-right spec card
    ctx.fillStyle = '#fb7185';
    roundRect(ctx, 384, 168, 280, 175, 18);
    ctx.fill();
    ctx.fillStyle = '#4c0519';
    ctx.font = 'bold 26px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('02. FITUR INTI', 410, 222);
    ctx.fillStyle = '#ffe4e6';
    ctx.beginPath();
    ctx.arc(442, 284, 28, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(488, 266, 140, 16);
    ctx.fillRect(488, 294, 105, 16);

    // Connector arrows
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(342, 255);
    ctx.lineTo(378, 255);
    ctx.moveTo(196, 350);
    ctx.lineTo(196, 404);
    ctx.moveTo(524, 350);
    ctx.lineTo(524, 404);
    ctx.stroke();

    // Bottom wide milestone bar
    ctx.fillStyle = '#10b981';
    roundRect(ctx, 56, 412, 608, 252, 22);
    ctx.fill();
    ctx.fillStyle = '#022c22';
    ctx.font = 'bold 30px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('03. TARGET RILIS & KPI', 90, 468);

    // Bars inside bottom card
    const barHeights = [72, 118, 92, 138];
    barHeights.forEach((h, idx) => {
      ctx.fillStyle = idx % 2 === 0 ? '#d1fae5' : '#fef3c7';
      roundRect(ctx, 105 + idx * 135, 622 - h, 86, h, 10);
      ctx.fill();
    });
  } else if (theme === 'api_architecture') {
    const grad = ctx.createLinearGradient(0, 0, size, size);
    grad.addColorStop(0, '#062c24');
    grad.addColorStop(1, '#0f172a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
    drawGridOverlay(ctx, size, 'rgba(52, 211, 153, 0.12)');

    // Header
    ctx.fillStyle = '#10b981';
    roundRect(ctx, 48, 42, size - 96, 82, 16);
    ctx.fill();
    ctx.fillStyle = '#022c22';
    ctx.font = 'bold 32px "JetBrains Mono", monospace';
    ctx.fillText('API // KONTRAK LAYANAN', 78, 95);

    // Gateway circle in center
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.arc(360, 385, 118, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 30px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('GATEWAY', 360, 380);
    ctx.font = 'bold 22px "JetBrains Mono", monospace';
    ctx.fillText('REST / JSON', 360, 416);
    ctx.textAlign = 'left';

    // Four corner nodes with distinct colors
    const nodes = [
      { x: 54, y: 162, color: '#38bdf8', label: 'AUTH' },
      { x: 466, y: 162, color: '#f472b6', label: 'BILLING' },
      { x: 54, y: 500, color: '#a78bfa', label: 'TASK DB' },
      { x: 466, y: 500, color: '#fb923c', label: 'WEBHOOK' },
    ];
    ctx.strokeStyle = '#6ee7b7';
    ctx.lineWidth = 8;
    nodes.forEach((n) => {
      ctx.beginPath();
      ctx.moveTo(n.x + 100, n.y + 72);
      ctx.lineTo(360, 385);
      ctx.stroke();
    });
    nodes.forEach((n) => {
      ctx.fillStyle = n.color;
      roundRect(ctx, n.x, n.y, 200, 144, 18);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 28px "JetBrains Mono", monospace';
      ctx.fillText(n.label, n.x + 28, n.y + 82);
    });
  } else if (theme === 'ui_wireframe') {
    ctx.fillStyle = '#1e1b4b';
    ctx.fillRect(0, 0, size, size);
    drawGridOverlay(ctx, size, 'rgba(165, 180, 252, 0.1)');

    // Browser frame
    ctx.fillStyle = '#f8fafc';
    roundRect(ctx, 44, 44, size - 88, size - 88, 24);
    ctx.fill();

    // Top navbar
    ctx.fillStyle = '#0284c7';
    roundRect(ctx, 44, 44, size - 88, 96, 20);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 30px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('UI WIREFRAME · DASHBOARD', 84, 104);

    // Sidebar
    ctx.fillStyle = '#0f172a';
    roundRect(ctx, 68, 168, 175, 480, 16);
    ctx.fill();
    ['#38bdf8', '#f59e0b', '#10b981', '#ec4899'].forEach((c, idx) => {
      ctx.fillStyle = c;
      roundRect(ctx, 90, 200 + idx * 72, 130, 42, 10);
      ctx.fill();
    });

    // Hero widget
    ctx.fillStyle = '#f59e0b';
    roundRect(ctx, 268, 168, 384, 210, 18);
    ctx.fill();
    ctx.fillStyle = '#fffbeb';
    ctx.beginPath();
    ctx.arc(348, 274, 54, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 28px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('HERO METRIC', 425, 264);
    ctx.fillRect(425, 286, 185, 22);

    // Two bottom cards
    ctx.fillStyle = '#10b981';
    roundRect(ctx, 268, 404, 182, 244, 18);
    ctx.fill();
    ctx.fillStyle = '#ec4899';
    roundRect(ctx, 470, 404, 182, 244, 18);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 24px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('CHART A', 302, 464);
    ctx.fillText('CARD B', 512, 464);
  } else if (theme === 'qa_checklist') {
    const grad = ctx.createLinearGradient(0, 0, size, size);
    grad.addColorStop(0, '#2e1065');
    grad.addColorStop(1, '#0f172a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
    drawGridOverlay(ctx, size, 'rgba(196, 181, 253, 0.12)');

    ctx.fillStyle = '#a78bfa';
    roundRect(ctx, 48, 44, size - 96, 84, 16);
    ctx.fill();
    ctx.fillStyle = '#1e1b4b';
    ctx.font = 'bold 32px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('QA · GERBANG UAT & RILIS', 80, 98);

    const rows = [
      { y: 168, color: '#10b981', badge: 'PASS', title: 'UNIT & API TEST' },
      { y: 332, color: '#38bdf8', badge: 'OK', title: 'UAT STAKEHOLDER' },
      { y: 496, color: '#f59e0b', badge: 'SHIP', title: 'DEPLOY PRODUKSI' },
    ];
    rows.forEach((r) => {
      ctx.fillStyle = '#1e293b';
      roundRect(ctx, 54, r.y, size - 108, 134, 20);
      ctx.fill();

      ctx.fillStyle = r.color;
      roundRect(ctx, 76, r.y + 24, 150, 86, 14);
      ctx.fill();

      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 34px "JetBrains Mono", monospace';
      ctx.fillText(r.badge, 102, r.y + 79);

      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 30px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(r.title, 258, r.y + 78);
    });
  } else if (theme === 'sprint_roadmap') {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, size, size);
    drawGridOverlay(ctx, size, 'rgba(251, 191, 36, 0.1)');

    ctx.fillStyle = '#f59e0b';
    roundRect(ctx, 44, 44, size - 88, 86, 16);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 32px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('SPRINT ROADMAP · Q1-Q3', 82, 98);

    const cols = [
      { x: 52, color: '#38bdf8', label: 'SPRINT 1' },
      { x: 266, color: '#fb7185', label: 'SPRINT 2' },
      { x: 480, color: '#10b981', label: 'SPRINT 3' },
    ];
    cols.forEach((c, idx) => {
      ctx.fillStyle = '#1e293b';
      roundRect(ctx, c.x, 164, 190, 496, 18);
      ctx.fill();
      ctx.fillStyle = c.color;
      roundRect(ctx, c.x + 14, 182, 162, 64, 12);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 24px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(c.label, c.x + 36, 223);

      for (let b = 0; b < 3; b++) {
        ctx.fillStyle = b === idx ? '#fbbf24' : '#334155';
        roundRect(ctx, c.x + 18, 276 + b * 120, 154, 92, 12);
        ctx.fill();
      }
    });
  } else {
    // data_pipeline
    ctx.fillStyle = '#091526';
    ctx.fillRect(0, 0, size, size);
    drawGridOverlay(ctx, size, 'rgba(56, 189, 248, 0.12)');

    ctx.fillStyle = '#38bdf8';
    roundRect(ctx, 44, 44, size - 88, 84, 16);
    ctx.fill();
    ctx.fillStyle = '#082f49';
    ctx.font = 'bold 30px "JetBrains Mono", monospace';
    ctx.fillText('PIPELINE DATA REAL-TIME', 82, 98);

    // Big diagonal river flow
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 22;
    ctx.beginPath();
    ctx.moveTo(110, 240);
    ctx.bezierCurveTo(360, 240, 360, 560, 610, 560);
    ctx.stroke();

    const stages = [
      { x: 64, y: 176, color: '#10b981', text: 'INGEST' },
      { x: 265, y: 335, color: '#ec4899', text: 'STREAM' },
      { x: 466, y: 494, color: '#a78bfa', text: 'WAREHOUSE' },
    ];
    stages.forEach((s) => {
      ctx.fillStyle = s.color;
      roundRect(ctx, s.x, s.y, 190, 130, 20);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 26px "JetBrains Mono", monospace';
      ctx.fillText(s.text, s.x + 22, s.y + 74);
    });
  }

  // Subtle corner frame border
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, size - 8, size - 8);

  const url = canvas.toDataURL('image/png');
  cachedArtDataUrls.set(theme, url);
  return url;
}
