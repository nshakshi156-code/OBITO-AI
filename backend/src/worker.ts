import { autonomousMonitoringWorker } from './services/autonomousMonitoringWorker';

/**
 * Dedicated standalone entrypoint for future hosted 24/7 monitoring worker.
 * Do NOT assume 24/7 monitoring is active unless this process is deployed on an always-on host.
 */
const status = autonomousMonitoringWorker.start();
console.log(`[SHINOBI Worker] Started ${status.workerId} (interval=${status.intervalMs}ms)`);
void autonomousMonitoringWorker.runCycle();

const shutdown = (signal: string) => {
  console.log(`[SHINOBI Worker] Received ${signal}; stopping gracefully...`);
  autonomousMonitoringWorker.stop();
  process.exit(0);
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
