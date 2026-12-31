import { createApp } from './app';
import { env } from './config/env';
import { bugHunterService } from './services/bugHunterService';
import { validateFirebaseAdminStartup } from './services/firebaseAdminService';

const app = createApp();
const firebaseStartup = validateFirebaseAdminStartup();

const server = app.listen(env.port, () => {
  console.log(`OBITO AI Auth Backend listening on http://localhost:${env.port}`);
  if (firebaseStartup.configured) {
    console.log(`Firebase Admin SDK configured for project: ${env.firebase.projectId}`);
  } else {
    for (const warning of firebaseStartup.warnings) {
      console.warn(`[Startup Warning] ${warning}`);
    }
  }
});

const shutdown = (signal: string) => {
  console.log(`[Shutdown] Received ${signal}; stopping background scheduler and closing server...`);
  bugHunterService.stopScheduler();
  server.close(() => {
    process.exit(0);
  });
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
