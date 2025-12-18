import { Router, Request, Response } from 'express';
import { Scheduler } from '../../scheduler';
import { Metrics } from '../../types';
import { logger } from '../../utils/logger';

export function createMetricsRouter(scheduler: Scheduler) {
  const router = Router();

  // GET /metrics - Get system metrics
  router.get('/', async (req: Request, res: Response) => {
    try {
      const allStates = await scheduler.getAllStatesFromPersistence();
      const processingStates = scheduler.getAllStates();

      const now = Date.now();
      const oneHourAgo = now - 60 * 60 * 1000;
      const oneDayAgo = now - 24 * 60 * 60 * 1000;

      // Filter states by time
      const lastHourStates = allStates.filter(
        (s) => s.lastUpdated >= oneHourAgo && s.status !== 'PROCESSING'
      );
      const last24hStates = allStates.filter(
        (s) => s.lastUpdated >= oneDayAgo && s.status !== 'PROCESSING'
      );

      // Calculate success rates
      const successRateLastHour =
        lastHourStates.length > 0
          ? lastHourStates.filter((s) => s.status === 'SUCCESS').length / lastHourStates.length
          : 0;
      const successRateLast24h =
        last24hStates.length > 0
          ? last24hStates.filter((s) => s.status === 'SUCCESS').length / last24hStates.length
          : 0;

      // Calculate average retry count (only for successful messages)
      const successfulStates = allStates.filter((s) => s.status === 'SUCCESS');
      const averageRetryCount =
        successfulStates.length > 0
          ? successfulStates.reduce((sum, s) => sum + s.attemptCount, 0) / successfulStates.length
          : 0;

      // Calculate throughput (messages processed in last minute)
      const oneMinuteAgo = now - 60 * 1000;
      const recentStates = allStates.filter(
        (s) => s.lastUpdated >= oneMinuteAgo && s.status !== 'PROCESSING'
      );
      const throughputMessagesPerMin = recentStates.length;

      const metrics: Metrics = {
        totalProcessed: allStates.filter((s) => s.status !== 'PROCESSING').length,
        currentlyProcessing: processingStates.filter((s) => s.status === 'PROCESSING').length,
        successRateLastHour: Math.round(successRateLastHour * 100) / 100,
        successRateLast24h: Math.round(successRateLast24h * 100) / 100,
        averageRetryCount: Math.round(averageRetryCount * 100) / 100,
        throughputMessagesPerMin,
      };

      res.json(metrics);
    } catch (error) {
      logger.error('Error fetching metrics', { error });
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  return router;
}

