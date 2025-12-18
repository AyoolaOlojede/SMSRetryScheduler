import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import Dashboard from '../pages/Dashboard';
import { useStore } from '../store/useStore';
import { controlApi, metricsApi } from '../api/client';

vi.mock('../store/useStore');
vi.mock('../api/client');

describe('Dashboard', () => {
  const mockSetSystemStatus = vi.fn();
  const mockSetMetrics = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    (useStore as any).mockReturnValue({
      systemStatus: {
        running: true,
        totalMessages: 10,
        processingCount: 2,
        successCount: 7,
        failedCount: 1,
      },
      metrics: {
        totalProcessed: 8,
        currentlyProcessing: 2,
        successRateLastHour: 0.875,
        successRateLast24h: 0.8,
        averageRetryCount: 2.5,
        throughputMessagesPerMin: 5,
      },
      messages: [],
      setSystemStatus: mockSetSystemStatus,
      setMetrics: mockSetMetrics,
    });

    (controlApi.getStatus as any) = vi.fn().mockResolvedValue({
      running: true,
      totalMessages: 10,
      processingCount: 2,
      successCount: 7,
      failedCount: 1,
    });

    (metricsApi.getMetrics as any) = vi.fn().mockResolvedValue({
      totalProcessed: 8,
      currentlyProcessing: 2,
      successRateLastHour: 0.875,
      successRateLast24h: 0.8,
      averageRetryCount: 2.5,
      throughputMessagesPerMin: 5,
    });
  });

  it('renders dashboard title', () => {
    render(
      <BrowserRouter>
        <Dashboard />
      </BrowserRouter>
    );
    expect(screen.getByText('Dashboard')).toBeInTheDocument();
  });

  it('displays system status', () => {
    render(
      <BrowserRouter>
        <Dashboard />
      </BrowserRouter>
    );
    expect(screen.getByText('System Status')).toBeInTheDocument();
    expect(screen.getByText('Running')).toBeInTheDocument();
  });

  it('displays metrics cards', () => {
    render(
      <BrowserRouter>
        <Dashboard />
      </BrowserRouter>
    );
    expect(screen.getByText('Total Processed')).toBeInTheDocument();
    expect(screen.getByText('Currently Processing')).toBeInTheDocument();
    expect(screen.getByText('Success Rate (24h)')).toBeInTheDocument();
  });

  it('has start and stop buttons', () => {
    render(
      <BrowserRouter>
        <Dashboard />
      </BrowserRouter>
    );
    expect(screen.getByText('Start')).toBeInTheDocument();
    expect(screen.getByText('Stop')).toBeInTheDocument();
  });
});



