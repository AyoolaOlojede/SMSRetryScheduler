import request from 'supertest';
import express from 'express';
import cors from 'cors';
import { Scheduler, mockSend } from '../scheduler';
import { PersistenceManager } from '../persistence';
import { createMessagesRouter } from '../api/routes/messages';
import { createControlRouter } from '../api/routes/control';
import * as path from 'path';
import * as fs from 'fs-extra';
import { v4 as uuidv4 } from 'uuid';

describe('Integration Tests', () => {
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
  });

  afterEach(async () => {
    scheduler.stop();
    if (await fs.pathExists(testDataDir)) {
      await fs.remove(testDataDir);
    }
  });

  describe('End-to-end message flow', () => {
    it('should create, process, and track a message through retries', async () => {
      // Create a message
      const createResponse = await request(app)
        .post('/api/messages')
        .send({ content: 'Integration test message' })
        .expect(201);

      const messageId = createResponse.body.message.id;
      expect(messageId).toBeDefined();

      // Check status
      const statusResponse = await request(app)
        .get('/api/control/status')
        .expect(200);

      expect(statusResponse.body.processingCount).toBeGreaterThanOrEqual(0);

      // Wait a bit for processing
      await new Promise((resolve) => setTimeout(resolve, 1000));

      // Get message details
      const messageResponse = await request(app)
        .get(`/api/messages/${messageId}`)
        .expect(200);

      expect(messageResponse.body.message).toBeDefined();
      expect(messageResponse.body.message.messageId).toBe(messageId);
    });

    it('should handle bulk message creation', async () => {
      const bulkResponse = await request(app)
        .post('/api/messages/bulk')
        .send({ content: 'Bulk test', count: 5 })
        .expect(201);

      expect(bulkResponse.body.messages.length).toBe(5);
      expect(bulkResponse.body.count).toBe(5);
    });

    it('should filter messages by status', async () => {
      // Create some messages
      await request(app).post('/api/messages').send({ content: 'Test 1' });
      await request(app).post('/api/messages').send({ content: 'Test 2' });

      // Wait for processing
      await new Promise((resolve) => setTimeout(resolve, 500));

      const response = await request(app)
        .get('/api/messages?status=PROCESSING')
        .expect(200);

      expect(Array.isArray(response.body.messages)).toBe(true);
    });
  });

  describe('System control', () => {
    it('should start and stop the scheduler', async () => {
      // Stop
      await request(app).post('/api/control/stop').expect(200);
      let status = await request(app).get('/api/control/status').expect(200);
      expect(status.body.running).toBe(false);

      // Start
      await request(app).post('/api/control/start').expect(200);
      status = await request(app).get('/api/control/status').expect(200);
      expect(status.body.running).toBe(true);
    });
  });
});



