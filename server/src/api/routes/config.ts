import { Router, Request, Response } from 'express';
import { PersistenceManager } from '../../persistence';
import { Config } from '../../types';
import { logger } from '../../utils/logger';

export function createConfigRouter(persistence: PersistenceManager) {
  const router = Router();

  // GET /config - Get current configuration
  router.get('/', (req: Request, res: Response) => {
    try {
      const config = persistence.getConfig();
      res.json(config);
    } catch (error) {
      logger.error('Error fetching config', { error });
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  // PUT /config - Update storage paths configuration
  router.put('/', async (req: Request, res: Response) => {
    try {
      const { incomingPath, successPath, failedPath } = req.body;

      if (!incomingPath || !successPath || !failedPath) {
        return res.status(400).json({
          error: 'incomingPath, successPath, and failedPath are required',
        });
      }

      if (
        typeof incomingPath !== 'string' ||
        typeof successPath !== 'string' ||
        typeof failedPath !== 'string'
      ) {
        return res.status(400).json({
          error: 'All paths must be strings',
        });
      }

      const newConfig: Config = {
        incomingPath,
        successPath,
        failedPath,
      };

      persistence.updateConfig(newConfig);
      logger.info('Configuration updated via API', { config: newConfig });
      res.json({ config: newConfig, message: 'Configuration updated' });
    } catch (error) {
      logger.error('Error updating config', { error });
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  return router;
}

