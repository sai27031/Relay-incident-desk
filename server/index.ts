import { createServer } from 'node:http';
import { existsSync } from 'node:fs';
import express from 'express';
import { MongoClient } from 'mongodb';
import { createApp } from './api.ts';
import { WorkspaceStore } from './workspaces.ts';

if (existsSync('.env')) process.loadEnvFile();
const dev = process.argv.includes('--dev');
const client = new MongoClient(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/relay', {
  serverSelectionTimeoutMS: 4000,
});
try {
  await client.connect();
  const store = new WorkspaceStore(client.db());
  await store.prepare();
  const app = createApp(store, dev);
  const server = createServer(app);
  if (dev) {
    const { createServer: createVite } = await import('vite');
    const vite = await createVite({
      server: { middlewareMode: true, hmr: { server } },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    if (!existsSync('dist/index.html')) throw new Error('Run npm run build first');
    app.use(express.static('dist'));
  }
  const port = Number(process.env.PORT || 4310);
  const host = process.env.HOST || '127.0.0.1';
  server.listen(port, host, () => console.log('Relay listening on http://' + host + ':' + port));
  for (const signal of ['SIGINT', 'SIGTERM'])
    process.once(signal, () => {
      server.close(async () => {
        await client.close();
        process.exit(0);
      });
    });
} catch (error) {
  console.error(
    'Startup failed. Check MongoDB and the production build.',
    error instanceof Error ? error.name : '',
  );
  await client.close();
  process.exitCode = 1;
}
