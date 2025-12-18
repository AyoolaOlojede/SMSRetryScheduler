import { useEffect, useState } from 'react';
import { useStore } from '../store/useStore';
import { messageApi } from '../api/client';
import MessageDetail from '../components/MessageDetail';
import DatePicker from 'react-datepicker';
import { format } from 'date-fns';
import { exportToCSV, exportToJSON } from '../utils/export';
import 'react-datepicker/dist/react-datepicker.css';

export default function Messages() {
  const { messages, setMessages, setLoading, setError, selectedMessage, setSelectedMessage } = useStore();
  const [content, setContent] = useState('');
  const [bulkCount, setBulkCount] = useState('1');
  const [statusFilters, setStatusFilters] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [startDate, setStartDate] = useState<Date | null>(null);
  const [endDate, setEndDate] = useState<Date | null>(null);
  const [selectedMessages, setSelectedMessages] = useState<Set<string>>(new Set());
  const [showBatchActions, setShowBatchActions] = useState(false);

  useEffect(() => {
    loadMessages();
  }, [statusFilters, searchQuery, startDate, endDate]);

  const loadMessages = async () => {
    setLoading(true);
    setError(null);
    try {
      const params: { status?: string; search?: string; startTime?: string; endTime?: string } = {};
      
      if (statusFilters.length > 0 && !statusFilters.includes('all')) {
        // For multiple status filters, we'll filter client-side
        params.status = statusFilters[0]; // Backend only supports single status
      }
      
      if (searchQuery) {
        params.search = searchQuery;
      }
      
      if (startDate) {
        params.startTime = startDate.getTime().toString();
      }
      
      if (endDate) {
        params.endTime = endDate.getTime().toString();
      }
      
      const data = await messageApi.getAll(params);
      let filtered = data.messages;
      
      // Apply multiple status filters client-side
      if (statusFilters.length > 0 && !statusFilters.includes('all')) {
        filtered = filtered.filter((m) => statusFilters.includes(m.status));
      }
      
      setMessages(filtered);
    } catch (error: any) {
      setError(error.message || 'Failed to load messages');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim()) return;

    setLoading(true);
    setError(null);
    try {
      const count = parseInt(bulkCount, 10);
      if (count > 1) {
        await messageApi.createBulk(content, count);
      } else {
        await messageApi.create(content);
      }
      setContent('');
      setBulkCount('1');
      await loadMessages();
    } catch (error: any) {
      setError(error.message || 'Failed to send message');
    } finally {
      setLoading(false);
    }
  };

  const handleMessageClick = async (messageId: string) => {
    try {
      const data = await messageApi.getById(messageId);
      setSelectedMessage(data.message);
    } catch (error: any) {
      setError(error.message || 'Failed to load message details');
    }
  };

  const handleSelectAll = () => {
    if (selectedMessages.size === messages.length) {
      setSelectedMessages(new Set());
    } else {
      setSelectedMessages(new Set(messages.map((m) => m.messageId)));
    }
  };

  const handleSelectMessage = (messageId: string) => {
    const newSelected = new Set(selectedMessages);
    if (newSelected.has(messageId)) {
      newSelected.delete(messageId);
    } else {
      newSelected.add(messageId);
    }
    setSelectedMessages(newSelected);
    setShowBatchActions(newSelected.size > 0);
  };

  const handleBulkDelete = async () => {
    if (!confirm(`Delete ${selectedMessages.size} selected messages?`)) return;
    
    setLoading(true);
    try {
      // Note: This would require a DELETE endpoint on the backend
      // For now, we'll just clear the selection
      setSelectedMessages(new Set());
      setShowBatchActions(false);
      await loadMessages();
    } catch (error: any) {
      setError(error.message || 'Failed to delete messages');
    } finally {
      setLoading(false);
    }
  };

  const handleRetryFailed = async () => {
    const failedMessages = messages.filter(
      (m) => m.status === 'FAILED_MAX_RETRIES' && selectedMessages.has(m.messageId)
    );
    
    if (failedMessages.length === 0) {
      alert('No failed messages selected');
      return;
    }
    
    setLoading(true);
    try {
      // Resubmit failed messages
      for (const msg of failedMessages) {
        await messageApi.create(msg.message.content);
      }
      setSelectedMessages(new Set());
      setShowBatchActions(false);
      await loadMessages();
    } catch (error: any) {
      setError(error.message || 'Failed to retry messages');
    } finally {
      setLoading(false);
    }
  };

  const handleExportCSV = () => {
    const toExport = selectedMessages.size > 0
      ? messages.filter((m) => selectedMessages.has(m.messageId))
      : messages;
    exportToCSV(toExport);
  };

  const handleExportJSON = () => {
    const toExport = selectedMessages.size > 0
      ? messages.filter((m) => selectedMessages.has(m.messageId))
      : messages;
    exportToJSON(toExport);
  };

  const formatDate = (timestamp: number) => {
    return new Date(timestamp).toLocaleString();
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'SUCCESS':
        return 'text-green-600 bg-green-100 dark:bg-green-900 dark:text-green-200';
      case 'FAILED_MAX_RETRIES':
        return 'text-red-600 bg-red-100 dark:bg-red-900 dark:text-red-200';
      case 'PROCESSING':
        return 'text-blue-600 bg-blue-100 dark:bg-blue-900 dark:text-blue-200';
      default:
        return 'text-gray-600 bg-gray-100 dark:bg-gray-700 dark:text-gray-200';
    }
  };

  const truncateContent = (text: string, maxLength: number = 50) => {
    if (text.length <= maxLength) return text;
    return text.substring(0, maxLength) + '...';
  };

  const statusOptions = ['all', 'PROCESSING', 'SUCCESS', 'FAILED_MAX_RETRIES'];

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Message Management</h2>
        <div className="flex space-x-2">
          <button
            onClick={handleExportCSV}
            className="px-4 py-2 bg-gray-600 text-white rounded-md hover:bg-gray-700 dark:bg-gray-700 dark:hover:bg-gray-600"
          >
            Export CSV
          </button>
          <button
            onClick={handleExportJSON}
            className="px-4 py-2 bg-gray-600 text-white rounded-md hover:bg-gray-700 dark:bg-gray-700 dark:hover:bg-gray-600"
          >
            Export JSON
          </button>
        </div>
      </div>

      {/* Send Message Form */}
      <div className="bg-white dark:bg-gray-800 shadow rounded-lg p-6">
        <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-4">Send Message</h3>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="content" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
              Message Content
            </label>
            <textarea
              id="content"
              value={content}
              onChange={(e) => setContent(e.target.value)}
              rows={3}
              className="mt-1 block w-full border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-white rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
              placeholder="Enter message content..."
              required
            />
          </div>
          <div className="flex items-center space-x-4">
            <div>
              <label htmlFor="count" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                Count
              </label>
              <input
                type="number"
                id="count"
                value={bulkCount}
                onChange={(e) => setBulkCount(e.target.value)}
                min="1"
                max="1000"
                className="mt-1 block w-24 border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-white rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={!content.trim()}
              className="mt-6 px-4 py-2 bg-indigo-600 text-white rounded-md hover:bg-indigo-700 disabled:bg-gray-300 disabled:cursor-not-allowed"
            >
              Send {bulkCount !== '1' ? `${bulkCount} Messages` : 'Message'}
            </button>
          </div>
        </form>
      </div>

      {/* Advanced Filters */}
      <div className="bg-white dark:bg-gray-800 shadow rounded-lg p-4">
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between space-y-3 sm:space-y-0 sm:space-x-4">
            <div className="flex flex-wrap items-center gap-3">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Status Filters
                </label>
                <div className="flex flex-wrap gap-2">
                  {statusOptions.map((status) => (
                    <label key={status} className="flex items-center">
                      <input
                        type="checkbox"
                        checked={statusFilters.includes(status) || (status === 'all' && statusFilters.length === 0)}
                        onChange={(e) => {
                          if (status === 'all') {
                            setStatusFilters([]);
                          } else {
                            if (e.target.checked) {
                              setStatusFilters([...statusFilters.filter((s) => s !== 'all'), status]);
                            } else {
                              setStatusFilters(statusFilters.filter((s) => s !== status));
                            }
                          }
                        }}
                        className="mr-2"
                      />
                      <span className="text-sm text-gray-700 dark:text-gray-300 capitalize">
                        {status === 'all' ? 'All' : status.toLowerCase().replace('_', ' ')}
                      </span>
                    </label>
                  ))}
                </div>
              </div>
            </div>
            
            <div className="flex flex-wrap items-center gap-3">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Start Date
                </label>
                <DatePicker
                  selected={startDate}
                  onChange={(date) => setStartDate(date)}
                  selectsStart
                  startDate={startDate}
                  endDate={endDate}
                  className="border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-white rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  End Date
                </label>
                <DatePicker
                  selected={endDate}
                  onChange={(date) => setEndDate(date)}
                  selectsEnd
                  startDate={startDate}
                  endDate={endDate}
                  minDate={startDate}
                  className="border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-white rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                />
              </div>
              
              <button
                onClick={() => {
                  setStartDate(null);
                  setEndDate(null);
                }}
                className="px-3 py-2 text-sm text-gray-600 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200"
              >
                Clear Dates
              </button>
            </div>
          </div>
          
          <div className="flex items-center space-x-4">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by ID or content..."
              className="flex-1 border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-white rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
            />
            <button
              onClick={loadMessages}
              className="px-4 py-2 bg-gray-600 text-white rounded-md hover:bg-gray-700 dark:bg-gray-700 dark:hover:bg-gray-600"
            >
              Refresh
            </button>
          </div>
        </div>
      </div>

      {/* Batch Actions */}
      {showBatchActions && (
        <div className="bg-blue-50 dark:bg-blue-900 border border-blue-200 dark:border-blue-700 rounded-lg p-4">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-blue-900 dark:text-blue-100">
              {selectedMessages.size} message(s) selected
            </span>
            <div className="flex space-x-2">
              <button
                onClick={handleRetryFailed}
                className="px-4 py-2 bg-yellow-600 text-white rounded-md hover:bg-yellow-700 text-sm"
              >
                Retry Failed
              </button>
              <button
                onClick={handleBulkDelete}
                className="px-4 py-2 bg-red-600 text-white rounded-md hover:bg-red-700 text-sm"
              >
                Delete Selected
              </button>
              <button
                onClick={() => {
                  setSelectedMessages(new Set());
                  setShowBatchActions(false);
                }}
                className="px-4 py-2 bg-gray-600 text-white rounded-md hover:bg-gray-700 text-sm"
              >
                Clear Selection
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Message History Table */}
      <div className="bg-white dark:bg-gray-800 shadow rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
            <thead className="bg-gray-50 dark:bg-gray-700">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                  <input
                    type="checkbox"
                    checked={selectedMessages.size === messages.length && messages.length > 0}
                    onChange={handleSelectAll}
                    className="rounded"
                  />
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                  ID
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                  Content
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                  Status
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                  Attempts
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                  Created
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                  Last Updated
                </th>
              </tr>
            </thead>
            <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
              {messages.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-4 text-center text-gray-500 dark:text-gray-400">
                    No messages found
                  </td>
                </tr>
              ) : (
                messages.map((message) => (
                  <tr
                    key={message.messageId}
                    onClick={() => handleMessageClick(message.messageId)}
                    className="hover:bg-gray-50 dark:hover:bg-gray-700 cursor-pointer"
                  >
                    <td className="px-6 py-4 whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        checked={selectedMessages.has(message.messageId)}
                        onChange={() => handleSelectMessage(message.messageId)}
                        className="rounded"
                      />
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-mono text-gray-900 dark:text-gray-100">
                      {message.messageId.substring(0, 8)}...
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-900 dark:text-gray-100">
                      {truncateContent(message.message.content)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`px-2 py-1 text-xs font-medium rounded-full ${getStatusColor(message.status)}`}>
                        {message.status}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400">
                      {message.attemptCount}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400">
                      {formatDate(message.message.createdAt)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400">
                      {formatDate(message.lastUpdated)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Message Detail Modal */}
      {selectedMessage && (
        <MessageDetail
          message={selectedMessage}
          onClose={() => setSelectedMessage(null)}
        />
      )}
    </div>
  );
}
