export function formatSparkCount(count: number): string {
  return count.toLocaleString('en-US');
}

export function formatCompactCount(count: number): string {
  if (count < 1000) return String(count);
  const k = count / 1000;
  return `${k >= 100 ? Math.round(k) : k.toFixed(1).replace(/\.0$/, '')}k`;
}

export function formatDurationMMSS(totalSec: number): string {
  const clamped = Math.max(0, Math.floor(totalSec));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}
