import { Router, Request, Response } from 'express';
import { logger } from '../../utils/logger';

export function createPrometheusRouter() {
  const router = Router();

  // This endpoint is handled by PrometheusExporter, but we add a route for documentation
  router.get('/', (req: Request, res: Response) => {
    res.json({
      message: 'Prometheus metrics are available at /metrics',
      endpoint: '/metrics',
      port: 9464,
    });
  });

  return router;
}



