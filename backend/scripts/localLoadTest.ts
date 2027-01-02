import { createApp } from '../src/app';

const app = createApp();
const server = app.listen(0, async () => {
  const addr = server.address();
  const port = typeof addr === 'object' && addr ? addr.port : 0;
  const url = `http://127.0.0.1:${port}/api/health`;
  for (const n of [10, 50, 100]) {
    const start = performance.now();
    const lats: number[] = [];
    let errors = 0;
    await Promise.all(Array.from({ length: n }, async () => {
      const t0 = performance.now();
      try {
        const res = await fetch(url);
        await res.text();
        if (res.status >= 400) errors += 1;
      } catch {
        errors += 1;
      }
      lats.push(performance.now() - t0);
    }));
    const totalMs = performance.now() - start;
    lats.sort((a, b) => a - b);
    const p = (q: number) => lats[Math.min(lats.length - 1, Math.floor(lats.length * q))].toFixed(1);
    const mem = process.memoryUsage();
    console.log(
      `LOAD n=${n} rps=${((n / totalMs) * 1000).toFixed(1)} p50=${p(0.5)}ms p95=${p(0.95)}ms p99=${p(0.99)}ms errors=${errors} rss=${(mem.rss / 1048576).toFixed(1)}MB heap=${(mem.heapUsed / 1048576).toFixed(1)}MB`
    );
  }
  server.close();
  process.exit(0);
});
