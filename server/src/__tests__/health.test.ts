import request from 'supertest';
import express from 'express';
import cors from 'cors';
import { Scheduler, mockSend } from '../scheduler';
import { PersistenceManager } from '../persistence';
import { createHealthRouter } from '../api/routes/health';
import * as path from 'path';
import * as fs from 'fs-extra';
import { v4 as uuidv4 } from 'uuid';

describe('Health Routes', () => {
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
    app.use('/health', createHealthRouter(scheduler, persistence));
  });

  afterEach(async () => {
    scheduler.stop();
    if (await fs.pathExists(testDataDir)) {
      await fs.remove(testDataDir);
    }
  });

  describe('GET /health', () => {
    it('should return healthy status', async () => {
      const response = await request(app).get('/health').expect(200);

      expect(response.body.status).toBe('healthy');
      expect(response.body.service).toBe('sms-retry-scheduler');
      expect(response.body.uptime).toBeDefined();
      expect(response.body.timestamp).toBeDefined();
    });
  });

  describe('GET /health/live', () => {
    it('should return liveness information', async () => {
      const response = await request(app).get('/health/live').expect(200);

      expect(response.body.status).toBe('alive');
      expect(response.body.uptime).toBeDefined();
      expect(response.body.memory).toBeDefined();
      expect(response.body.cpu).toBeDefined();
      expect(response.body.scheduler).toBeDefined();
      expect(response.body.scheduler.running).toBe(true);
    });
  });

  describe('GET /health/ready', () => {
    it('should return readiness information', async () => {
      const response = await request(app).get('/health/ready').expect(200);

      expect(response.body.status).toBe('ready');
      expect(response.body.checks).toBeDefined();
      expect(response.body.checks.scheduler).toBe(true);
      expect(response.body.checks.persistence).toBe(true);
      expect(response.body.checks.fileSystem).toBe(true);
    });
  });

  describe('GET /health/metrics', () => {
    it('should return detailed metrics', async () => {
      const response = await request(app).get('/health/metrics').expect(200);

      expect(response.body.timestamp).toBeDefined();
      expect(response.body.system).toBeDefined();
      expect(response.body.system.uptime).toBeDefined();
      expect(response.body.system.memory).toBeDefined();
      expect(response.body.scheduler).toBeDefined();
      expect(response.body.scheduler.running).toBe(true);
      expect(response.body.persistence).toBeDefined();
    });
  });
});



