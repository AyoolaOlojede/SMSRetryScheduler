import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import Messages from '../pages/Messages';
import { useStore } from '../store/useStore';
import { messageApi } from '../api/client';

vi.mock('../store/useStore');
vi.mock('../api/client');

describe('Messages', () => {
  const mockSetMessages = vi.fn();
  const mockSetLoading = vi.fn();
  const mockSetError = vi.fn();
  const mockSetSelectedMessage = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    (useStore as any).mockReturnValue({
      messages: [],
      setMessages: mockSetMessages,
      setLoading: mockSetLoading,
      setError: mockSetError,
      selectedMessage: null,
      setSelectedMessage: mockSetSelectedMessage,
    });

    (messageApi.getAll as any) = vi.fn().mockResolvedValue({
      messages: [],
      count: 0,
    });

    (messageApi.create as any) = vi.fn().mockResolvedValue({
      message: { id: 'test-id', content: 'Test', createdAt: Date.now() },
    });
  });

  it('renders message management page', () => {
    render(
      <BrowserRouter>
        <Messages />
      </BrowserRouter>
    );
    expect(screen.getByText('Message Management')).toBeInTheDocument();
  });

  it('renders send message form', () => {
    render(
      <BrowserRouter>
        <Messages />
      </BrowserRouter>
    );
    expect(screen.getByLabelText('Message Content')).toBeInTheDocument();
    // Button text is "Send Message" (when count is 1) or "Send {count} Messages"
    // Use getByRole with a flexible name matcher
    const submitButton = screen.getByRole('button', { name: /send/i });
    expect(submitButton).toBeInTheDocument();
  });

  it('allows submitting a message', async () => {
    render(
      <BrowserRouter>
        <Messages />
      </BrowserRouter>
    );

    const textarea = screen.getByLabelText('Message Content');
    // Use getByRole to find the submit button - text is "Send Message" or "Send {count} Messages"
    const submitButton = screen.getByRole('button', { name: /send/i });

    fireEvent.change(textarea, { target: { value: 'Test message' } });
    fireEvent.click(submitButton);

    await waitFor(() => {
      expect(messageApi.create).toHaveBeenCalledWith('Test message');
    });
  });

  it('renders export buttons', () => {
    render(
      <BrowserRouter>
        <Messages />
      </BrowserRouter>
    );
    expect(screen.getByText('Export CSV')).toBeInTheDocument();
    expect(screen.getByText('Export JSON')).toBeInTheDocument();
  });
});


