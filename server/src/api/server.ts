import express from 'express';
import cors from 'cors';
import { createServer } from 'http';
import { Server as SocketIOServer } from 'socket.io';
import * as path from 'path';
import * as fs from 'fs';
import { Scheduler, mockSend } from '../scheduler';
import { PersistenceManager } from '../persistence';
import { createMessagesRouter } from './routes/messages';
import { createControlRouter } from './routes/control';
import { createConfigRouter } from './routes/config';
import { createMetricsRouter } from './routes/metrics';
import { createHealthRouter } from './routes/health';
import { MessageState } from '../types';
import { logger, logSchedulerEvent, logMessageEvent } from '../utils/logger';
import { requestLogger } from '../middleware/requestLogger';
import { initializeTracing, shutdownTracing } from '../utils/tracing';
import { loadConfig } from '../config';

const app = express();
const httpServer = createServer(app);

// Initialize configuration and start server
(async () => {
  const serverConfig = await loadConfig();

  const io = new SocketIOServer(httpServer, {
    cors: {
      origin: serverConfig.websocket.corsOrigin,
      methods: ['GET', 'POST'],
    },
  });

  // Initialize OpenTelemetry tracing
  initializeTracing();

  // Initialize persistence and scheduler with config
  const persistence = new PersistenceManager(serverConfig.storage);
  const scheduler = new Scheduler(persistence, mockSend);

  // Set up state change callback for real-time updates
  scheduler.setStateChangeCallback((state: MessageState) => {
    logMessageEvent('stateChange', state.messageId, {
      status: state.status,
      attemptCount: state.attemptCount,
    });
    io.emit('messageStateChange', state);
  });

  // Middleware
  app.use(cors());
  app.use(express.json());
  app.use(requestLogger);

  // API Routes
  app.use('/api/messages', createMessagesRouter(scheduler));
  app.use('/api/control', createControlRouter(scheduler));
  app.use('/api/config', createConfigRouter(persistence));
  app.use('/api/metrics', createMetricsRouter(scheduler));
  app.use('/health', createHealthRouter(scheduler, persistence));

  // Serve frontend static files (in production)
  // Path calculation:
  // - When compiled: __dirname = server/dist/api -> need ../../../client/dist
  // - When running with ts-node-dev: __dirname = server/src/api -> need ../../../client/dist
  // - Use process.cwd() as fallback to get project root
  let clientPath: string;
  const possiblePaths = [
    path.resolve(__dirname, '../../../client/dist'), // From dist/api or src/api
    path.resolve(process.cwd(), 'client/dist'), // From project root
  ];
  
  // Find the first path that exists, or use the first one as default
  clientPath = possiblePaths.find(p => fs.existsSync(p)) || possiblePaths[0];
  
  // Check if client dist exists, if not, skip static serving (dev mode)
  if (fs.existsSync(clientPath)) {
    logger.info('Serving frontend static files', { clientPath });
    app.use(express.static(clientPath));

    // Fallback to frontend index.html for client-side routing
    app.get('*', (req, res, next) => {
      // Don't serve static files for API routes
      if (req.path.startsWith('/api') || req.path.startsWith('/health')) {
        return next(); // Let API routes handle it
      }
      
      const indexPath = path.join(clientPath, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).json({ error: 'Frontend index.html not found' });
      }
    });
  } else {
    // In development, just serve API routes
    logger.info('Client dist not found - running in development mode. Frontend should run separately.', {
      clientPath,
      __dirname,
      cwd: process.cwd(),
      hint: 'In production, build client with "cd client && npm run build"',
    });
  }

  // Initialize scheduler
  scheduler.initialize().then(() => {
    logSchedulerEvent('initialized');
    scheduler.start();
    logSchedulerEvent('started');
  }).catch((error) => {
    logger.error('Failed to initialize scheduler', { error });
    process.exit(1);
  });

  // Wakeup loop - call wakeup every 500ms (fixed as per requirements)
  const wakeupInterval = serverConfig.scheduler.wakeupInterval;
  setInterval(async () => {
    try {
      await scheduler.wakeup();
    } catch (error) {
      logger.error('Error in wakeup loop', { error });
    }
  }, wakeupInterval);

  const PORT = serverConfig.port;

  httpServer.listen(PORT, () => {
    logger.info(`Server running on port ${PORT}`, {
      port: PORT,
      environment: process.env.NODE_ENV || 'development',
      config: {
        storage: serverConfig.storage,
        websocket: serverConfig.websocket,
        scheduler: serverConfig.scheduler,
      },
    });
  });

  // Socket.io connection handling
  io.on('connection', (socket) => {
    logger.info('Client connected', { socketId: socket.id });

    socket.on('disconnect', () => {
      logger.info('Client disconnected', { socketId: socket.id });
    });
  });

  // Graceful shutdown
  process.on('SIGTERM', async () => {
    logger.info('SIGTERM received, shutting down gracefully');
    scheduler.stop();
    await shutdownTracing();
    httpServer.close(() => {
      logger.info('HTTP server closed');
      process.exit(0);
    });
  });

  process.on('SIGINT', async () => {
    logger.info('SIGINT received, shutting down gracefully');
    scheduler.stop();
    await shutdownTracing();
    httpServer.close(() => {
      logger.info('HTTP server closed');
      process.exit(0);
    });
  });
})();

// Export for testing (will be undefined until async init completes)
export { app, httpServer };
