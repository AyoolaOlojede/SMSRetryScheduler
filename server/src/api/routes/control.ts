import { Router, Request, Response } from 'express';
import { Scheduler } from '../../scheduler';
import { SystemStatus } from '../../types';
import { logger, logSchedulerEvent } from '../../utils/logger';

export function createControlRouter(scheduler: Scheduler) {
  const router = Router();

  // POST /control/start - Start the SMS processing stream
  router.post('/start', async (req: Request, res: Response) => {
    try {
      scheduler.start();
      logSchedulerEvent('started_via_api');
      res.json({ status: 'started', message: 'SMS processing started' });
    } catch (error) {
      logger.error('Error starting scheduler', { error });
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  // POST /control/stop - Stop the SMS processing stream
  router.post('/stop', async (req: Request, res: Response) => {
    try {
      scheduler.stop();
      logSchedulerEvent('stopped_via_api');
      res.json({ status: 'stopped', message: 'SMS processing stopped' });
    } catch (error) {
      logger.error('Error stopping scheduler', { error });
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  // GET /control/status - Get system status
  router.get('/status', async (req: Request, res: Response) => {
    try {
      const allStates = await scheduler.getAllStatesFromPersistence();
      const processingStates = scheduler.getAllStates();

      const status: SystemStatus = {
        running: scheduler.isRunning(),
        totalMessages: allStates.length,
        processingCount: processingStates.filter((s) => s.status === 'PROCESSING').length,
        successCount: allStates.filter((s) => s.status === 'SUCCESS').length,
        failedCount: allStates.filter((s) => s.status === 'FAILED_MAX_RETRIES').length,
      };

      res.json(status);
    } catch (error) {
      logger.error('Error fetching status', { error });
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  return router;
}

