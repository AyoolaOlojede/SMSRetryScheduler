import request from 'supertest';
import express from 'express';
import cors from 'cors';
import { Scheduler, mockSend } from '../scheduler';
import { PersistenceManager } from '../persistence';
import { createMessagesRouter } from '../api/routes/messages';
import { createControlRouter } from '../api/routes/control';
import { createConfigRouter } from '../api/routes/config';
import { createMetricsRouter } from '../api/routes/metrics';
import * as path from 'path';
import * as fs from 'fs-extra';
import { v4 as uuidv4 } from 'uuid';

describe('API Routes', () => {
  let app: express.Application;
  let scheduler: Scheduler;
  let persistence: PersistenceManager;
  let testDataDir: string;

  beforeEach(async () => {
    testDataDir = path.join(__dirname, '../../test-data', uuidv4());
    const config = {
      incomingPath: path.join(testDataDir, 'incoming'),
      successPath: path.join(testDataDir, 'success'),
      failedPath: path.join(testDataDir, 'failed'),
    };
    persistence = new PersistenceManager(config);
    scheduler = new Scheduler(persistence, mockSend);
    await scheduler.initialize();
    scheduler.start();

    app = express();
    app.use(cors());
    app.use(express.json());
    app.use('/api/messages', createMessagesRouter(scheduler));
    app.use('/api/control', createControlRouter(scheduler));
    app.use('/api/config', createConfigRouter(persistence));
    app.use('/api/metrics', createMetricsRouter(scheduler));
  });

  afterEach(async () => {
    scheduler.stop();
    if (await fs.pathExists(testDataDir)) {
      await fs.remove(testDataDir);
    }
  });

  describe('POST /api/messages', () => {
    it('should create a message', async () => {
      const response = await request(app)
        .post('/api/messages')
        .send({ content: 'Test message' })
        .expect(201);

      expect(response.body.message).toBeDefined();
      expect(response.body.message.content).toBe('Test message');
    });

    it('should reject message without content', async () => {
      await request(app)
        .post('/api/messages')
        .send({})
        .expect(400);
    });
  });

  describe('POST /api/messages/bulk', () => {
    it('should create multiple messages', async () => {
      const response = await request(app)
        .post('/api/messages/bulk')
        .send({ content: 'Bulk message', count: 3 })
        .expect(201);

      expect(response.body.messages.length).toBe(3);
      expect(response.body.count).toBe(3);
    });

    it('should reject invalid count', async () => {
      await request(app)
        .post('/api/messages/bulk')
        .send({ content: 'Test', count: 0 })
        .expect(400);
    });
  });

  describe('GET /api/messages', () => {
    it('should return messages', async () => {
      // Create a message first
      await request(app)
        .post('/api/messages')
        .send({ content: 'Test message' });

      const response = await request(app)
        .get('/api/messages')
        .expect(200);

      expect(response.body.messages).toBeDefined();
      expect(Array.isArray(response.body.messages)).toBe(true);
    });
  });

  describe('POST /api/control/start', () => {
    it('should start the scheduler', async () => {
      scheduler.stop();
      const response = await request(app)
        .post('/api/control/start')
        .expect(200);

      expect(response.body.status).toBe('started');
      expect(scheduler.isRunning()).toBe(true);
    });
  });

  describe('POST /api/control/stop', () => {
    it('should stop the scheduler', async () => {
      const response = await request(app)
        .post('/api/control/stop')
        .expect(200);

      expect(response.body.status).toBe('stopped');
      expect(scheduler.isRunning()).toBe(false);
    });
  });

  describe('GET /api/control/status', () => {
    it('should return system status', async () => {
      const response = await request(app)
        .get('/api/control/status')
        .expect(200);

      expect(response.body.running).toBeDefined();
      expect(typeof response.body.totalMessages).toBe('number');
    });
  });

  describe('GET /api/config', () => {
    it('should return current configuration', async () => {
      const response = await request(app)
        .get('/api/config')
        .expect(200);

      expect(response.body.incomingPath).toBeDefined();
      expect(response.body.successPath).toBeDefined();
      expect(response.body.failedPath).toBeDefined();
    });
  });

  describe('PUT /api/config', () => {
    it('should update configuration', async () => {
      const newConfig = {
        incomingPath: '/new/incoming',
        successPath: '/new/success',
        failedPath: '/new/failed',
      };

      const response = await request(app)
        .put('/api/config')
        .send(newConfig)
        .expect(200);

      expect(response.body.config.incomingPath).toBe('/new/incoming');
    });
  });

  describe('GET /api/metrics', () => {
    it('should return metrics', async () => {
      const response = await request(app)
        .get('/api/metrics')
        .expect(200);

      expect(response.body.totalProcessed).toBeDefined();
      expect(response.body.currentlyProcessing).toBeDefined();
      expect(typeof response.body.successRateLast24h).toBe('number');
    });
  });
});



