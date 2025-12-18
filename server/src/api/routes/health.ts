import { Router, Request, Response } from 'express';
import { Scheduler } from '../../scheduler';
import { PersistenceManager } from '../../persistence';
import * as fs from 'fs-extra';
import * as path from 'path';
import { logger } from '../../utils/logger';

export function createHealthRouter(scheduler: Scheduler, persistence: PersistenceManager) {
  const router = Router();

  // GET /health - Basic health check
  router.get('/', async (req: Request, res: Response) => {
    try {
      const health = {
        status: 'healthy',
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
        service: 'sms-retry-scheduler',
      };

      res.status(200).json(health);
    } catch (error) {
      logger.error('Health check failed', { error });
      res.status(503).json({
        status: 'unhealthy',
        timestamp: new Date().toISOString(),
        error: 'Health check failed',
      });
    }
  });

  // GET /health/ready - Readiness probe
  router.get('/ready', async (req: Request, res: Response) => {
    try {
      const checks: Record<string, boolean> = {
        scheduler: scheduler !== null,
        persistence: persistence !== null,
        fileSystem: true,
      };

      // Check file system access
      try {
        const config = persistence.getConfig();
        // Ensure directories exist first
        await fs.ensureDir(config.incomingPath);
        await fs.ensureDir(config.successPath);
        await fs.ensureDir(config.failedPath);
        // Then check write access
        await fs.access(config.incomingPath, fs.constants.W_OK);
        await fs.access(config.successPath, fs.constants.W_OK);
        await fs.access(config.failedPath, fs.constants.W_OK);
      } catch (error) {
        checks.fileSystem = false;
      }

      const allHealthy = Object.values(checks).every((check) => check === true);

      if (allHealthy) {
        res.status(200).json({
          status: 'ready',
          timestamp: new Date().toISOString(),
          checks,
        });
      } else {
        res.status(503).json({
          status: 'not ready',
          timestamp: new Date().toISOString(),
          checks,
        });
      }
    } catch (error) {
      logger.error('Readiness check failed', { error });
      res.status(503).json({
        status: 'not ready',
        timestamp: new Date().toISOString(),
        error: 'Readiness check failed',
      });
    }
  });

  // GET /health/live - Liveness probe
  router.get('/live', async (req: Request, res: Response) => {
    try {
      const memoryUsage = process.memoryUsage();
      const cpuUsage = process.cpuUsage();

      res.status(200).json({
        status: 'alive',
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
        memory: {
          rss: memoryUsage.rss,
          heapTotal: memoryUsage.heapTotal,
          heapUsed: memoryUsage.heapUsed,
          external: memoryUsage.external,
        },
        cpu: {
          user: cpuUsage.user,
          system: cpuUsage.system,
        },
        scheduler: {
          running: scheduler.isRunning(),
        },
      });
    } catch (error) {
      logger.error('Liveness check failed', { error });
      res.status(503).json({
        status: 'not alive',
        timestamp: new Date().toISOString(),
        error: 'Liveness check failed',
      });
    }
  });

  // GET /health/metrics - Detailed metrics
  router.get('/metrics', async (req: Request, res: Response) => {
    try {
      const allStates = await scheduler.getAllStatesFromPersistence();
      const processingStates = scheduler.getAllStates();

      const metrics = {
        timestamp: new Date().toISOString(),
        system: {
          uptime: process.uptime(),
          memory: process.memoryUsage(),
          cpu: process.cpuUsage(),
        },
        scheduler: {
          running: scheduler.isRunning(),
          totalMessages: allStates.length,
          processing: processingStates.filter((s) => s.status === 'PROCESSING').length,
          success: allStates.filter((s) => s.status === 'SUCCESS').length,
          failed: allStates.filter((s) => s.status === 'FAILED_MAX_RETRIES').length,
        },
        persistence: {
          config: persistence.getConfig(),
        },
      };

      res.status(200).json(metrics);
    } catch (error) {
      logger.error('Metrics check failed', { error });
      res.status(500).json({
        error: 'Failed to retrieve metrics',
        timestamp: new Date().toISOString(),
      });
    }
  });

  return router;
}


