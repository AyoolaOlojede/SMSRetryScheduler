import axios from 'axios';
import { Message, MessageState, SystemStatus, Metrics, Config } from '../types';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

export const messageApi = {
  create: async (content: string): Promise<{ message: Message }> => {
    const response = await api.post('/messages', { content });
    return response.data;
  },

  createBulk: async (content: string, count: number): Promise<{ messages: Message[]; count: number }> => {
    const response = await api.post('/messages/bulk', { content, count });
    return response.data;
  },

  getAll: async (params?: { status?: string; search?: string }): Promise<{ messages: MessageState[]; count: number }> => {
    const response = await api.get('/messages', { params });
    return response.data;
  },

  getById: async (id: string): Promise<{ message: MessageState }> => {
    const response = await api.get(`/messages/${id}`);
    return response.data;
  },
};

export const controlApi = {
  start: async (): Promise<{ status: string; message: string }> => {
    const response = await api.post('/control/start');
    return response.data;
  },

  stop: async (): Promise<{ status: string; message: string }> => {
    const response = await api.post('/control/stop');
    return response.data;
  },

  getStatus: async (): Promise<SystemStatus> => {
    const response = await api.get('/control/status');
    return response.data;
  },
};

export const metricsApi = {
  getMetrics: async (): Promise<Metrics> => {
    const response = await api.get('/metrics');
    return response.data;
  },
};

export const configApi = {
  get: async (): Promise<Config> => {
    const response = await api.get('/config');
    return response.data;
  },

  update: async (config: Config): Promise<{ config: Config; message: string }> => {
    const response = await api.put('/config', config);
    return response.data;
  },
};



