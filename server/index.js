import { createServer } from 'node:http';
import { networkInterfaces } from 'node:os';
import { fileURLToPath } from 'node:url';
import { loadGameData } from './data.js';
import { createRooms } from './rooms.js';
import { createStaticHandler } from './static.js';
import { attachWebSockets } from './ws.js';

const SHUTDOWN_GRACE_MS = 3000;

/** Creates the HTTP and WebSocket server without listening. */
export function createGameServer({ data = loadGameData(), root, ...roomOptions } = {}) {
  const http = createServer(createStaticHandler(root));
  const rooms = createRooms({ data, ...roomOptions });
  const sockets = attachWebSockets(http, { path: '/ws', onConnection: rooms.handleConnection });
  return {
    http,
    rooms,
    async close() {
      rooms.close();
      sockets.close();
      const closed = new Promise((resolve) => http.close(resolve));
      http.closeIdleConnections();
      await closed;
    },
  };
}

function main() {
  const port = Number(process.env.PORT) || 3000;
  const server = createGameServer();
  server.http.on('error', (error) => {
    console.error(error.code === 'EADDRINUSE' ? `Port ${port} is taken. Try PORT=3001 npm start` : error);
    process.exit(1);
  });
  server.http.listen(port, '0.0.0.0', () => {
    console.log(`Wintermaul on http://localhost:${port}`);
    for (const { address, family, internal } of Object.values(networkInterfaces()).flat()) {
      if (family === 'IPv4' && !internal) console.log(`On your phone (same network): http://${address}:${port}`);
    }
  });
  const stop = () => {
    setTimeout(() => process.exit(0), SHUTDOWN_GRACE_MS).unref();
    server.close().then(() => process.exit(0));
  };
  process.once('SIGTERM', stop);
  process.once('SIGINT', stop);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
