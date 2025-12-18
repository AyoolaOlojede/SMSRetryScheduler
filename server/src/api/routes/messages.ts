import { Router, Request, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { Scheduler } from '../../scheduler';
import { Message } from '../../types';
import { logger, logMessageEvent } from '../../utils/logger';

export function createMessagesRouter(scheduler: Scheduler) {
  const router = Router();

  // POST /messages - Submit a single message
  router.post('/', async (req: Request, res: Response) => {
    let messageId: string | undefined;
    try {
      const { content } = req.body;
      if (!content || typeof content !== 'string') {
        return res.status(400).json({ error: 'Content is required and must be a string' });
      }

      const message: Message = {
        id: uuidv4(),
        content,
        createdAt: Date.now(),
      };
      messageId = message.id;

      await scheduler.newMessage(message);
      logger.info('Message created via API', { messageId: message.id });
      res.status(201).json({ message });
    } catch (error) {
      logger.error('Error creating message', { error, messageId });
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  // POST /messages/bulk - Submit N copies of the same message
  router.post('/bulk', async (req: Request, res: Response) => {
    let messageCount = 0;
    try {
      const { content, count } = req.body;
      if (!content || typeof content !== 'string') {
        return res.status(400).json({ error: 'Content is required and must be a string' });
      }
      const numCount = parseInt(count, 10);
      if (!numCount || numCount < 1 || numCount > 1000) {
        return res.status(400).json({ error: 'Count must be between 1 and 1000' });
      }

      const messages: Message[] = [];
      for (let i = 0; i < numCount; i++) {
        const message: Message = {
          id: uuidv4(),
          content,
          createdAt: Date.now(),
        };
        messages.push(message);
        await scheduler.newMessage(message);
      }
      messageCount = messages.length;

      logger.info('Bulk messages created via API', { count: messages.length });
      res.status(201).json({ messages, count: messages.length });
    } catch (error) {
      logger.error('Error creating bulk messages', { error, count: messageCount });
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  // GET /messages - List messages with filters
  router.get('/', async (req: Request, res: Response) => {
    try {
      const { status, startTime, endTime, search } = req.query;
      let allStates = await scheduler.getAllStatesFromPersistence();

      // Filter by status
      if (status && status !== 'all') {
        const statusStr = Array.isArray(status) ? status[0] : status;
        if (typeof statusStr === 'string') {
          allStates = allStates.filter((s) => s.status === statusStr.toUpperCase());
        }
      }

      // Filter by time range
      if (startTime) {
        const start = parseInt(startTime as string, 10);
        allStates = allStates.filter((s) => s.message.createdAt >= start);
      }
      if (endTime) {
        const end = parseInt(endTime as string, 10);
        allStates = allStates.filter((s) => s.message.createdAt <= end);
      }

      // Search by message ID or content
      if (search) {
        const searchLower = (search as string).toLowerCase();
        allStates = allStates.filter(
          (s) =>
            s.messageId.toLowerCase().includes(searchLower) ||
            s.message.content.toLowerCase().includes(searchLower)
        );
      }

      // Sort by timestamp (newest first)
      allStates.sort((a, b) => b.message.createdAt - a.message.createdAt);

      logger.debug('Messages fetched via API', { count: allStates.length, filters: { status, search } });
      res.json({ messages: allStates, count: allStates.length });
    } catch (error) {
      logger.error('Error fetching messages', { error });
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  // GET /messages/:id - Get detailed message status
  router.get('/:id', async (req: Request, res: Response) => {
    const { id } = req.params;
    try {
      let state = scheduler.getMessageState(id);
      
      if (!state) {
        const persistedState = await scheduler.getStateFromPersistence(id);
        state = persistedState || undefined;
      }

      if (!state) {
        return res.status(404).json({ error: 'Message not found' });
      }

      res.json({ message: state });
    } catch (error) {
      logger.error('Error fetching message', { error, messageId: id });
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  return router;
}

