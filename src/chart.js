export function drawProjectionChart(canvas, series, formatMoney) {
  if (!canvas || !series || !series.length) return;
  const rect = canvas.getBoundingClientRect();
  if (!rect.width) return;

  const ratio = window.devicePixelRatio || 1;
  canvas.width = rect.width * ratio;
  canvas.height = 230 * ratio;

  const ctx = canvas.getContext('2d');
  ctx.scale(ratio, ratio);

  const w = rect.width;
  const h = 230;
  const p = { l: 12, r: 12, t: 16, b: 28 };
  const max = Math.max(1, ...series.map(x => x.value)) * 1.12;
  const x = i => p.l + (w - p.l - p.r) * i / (series.length - 1 || 1);
  const y = v => h - p.b - (h - p.t - p.b) * v / max;

  const style = getComputedStyle(document.documentElement);
  const grid = style.getPropertyValue('--chart-grid').trim();
  const label = style.getPropertyValue('--chart-label').trim();

  ctx.font = '10px DM Sans';
  ctx.strokeStyle = grid;
  ctx.fillStyle = label;
  ctx.lineWidth = 1;

  for (let i = 0; i < 5; i++) {
    const yy = p.t + (h - p.t - p.b) * i / 4;
    ctx.beginPath();
    ctx.moveTo(p.l, yy);
    ctx.lineTo(w - p.r, yy);
    ctx.stroke();
    ctx.fillText(formatMoney(max * (1 - i / 4)), p.l + 3, yy - 4);
  }

  ctx.beginPath();
  series.forEach((d, i) => (i ? ctx.lineTo(x(i), y(d.value)) : ctx.moveTo(x(i), y(d.value))));
  ctx.lineTo(x(series.length - 1), h - p.b);
  ctx.lineTo(x(0), h - p.b);
  ctx.closePath();
  ctx.fillStyle = style.getPropertyValue('--blue-bg').trim() || 'rgba(120,153,188,.12)';
  ctx.globalAlpha = 0.65;
  ctx.fill();
  ctx.globalAlpha = 1;

  ctx.beginPath();
  series.forEach((d, i) => (i ? ctx.lineTo(x(i), y(d.value)) : ctx.moveTo(x(i), y(d.value))));
  ctx.strokeStyle = style.getPropertyValue('--blue').trim() || '#7899bc';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.beginPath();
  series.forEach((d, i) => (i ? ctx.lineTo(x(i), y(d.contributions)) : ctx.moveTo(x(i), y(d.contributions))));
  ctx.strokeStyle = '#b9c6d4';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([4, 4]);
  ctx.stroke();
  ctx.setLineDash([]);

  series.forEach((d, i) => {
    if (i === 0 || i === series.length - 1 || i % Math.ceil(series.length / 5) === 0) {
      ctx.fillStyle = label;
      ctx.fillText(d.year + 'y', x(i) - 7, h - 8);
    }
  });
}
