import { Request, Response, NextFunction } from 'express';
import { logApiRequest } from '../utils/logger';

export function requestLogger(req: Request, res: Response, next: NextFunction) {
  const startTime = Date.now();

  // Log request start
  const originalSend = res.send;
  res.send = function (body) {
    const duration = Date.now() - startTime;
    
    logApiRequest(
      req.method,
      req.path,
      res.statusCode,
      duration,
      {
        ip: req.ip,
        userAgent: req.get('user-agent'),
        contentLength: res.get('content-length'),
      }
    );

    return originalSend.call(this, body);
  };

  next();
}



