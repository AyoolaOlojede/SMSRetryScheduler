import { MessageState } from '../types';

export function exportToCSV(messages: MessageState[]): void {
  const headers = ['ID', 'Content', 'Status', 'Attempts', 'Created', 'Last Updated'];
  const rows = messages.map((m) => [
    m.messageId,
    `"${m.message.content.replace(/"/g, '""')}"`,
    m.status,
    m.attemptCount.toString(),
    new Date(m.message.createdAt).toISOString(),
    new Date(m.lastUpdated).toISOString(),
  ]);

  const csvContent = [
    headers.join(','),
    ...rows.map((row) => row.join(',')),
  ].join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);
  link.setAttribute('href', url);
  link.setAttribute('download', `messages-${new Date().toISOString().split('T')[0]}.csv`);
  link.style.visibility = 'hidden';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export function exportToJSON(messages: MessageState[]): void {
  const jsonContent = JSON.stringify(messages, null, 2);
  const blob = new Blob([jsonContent], { type: 'application/json;charset=utf-8;' });
  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);
  link.setAttribute('href', url);
  link.setAttribute('download', `messages-${new Date().toISOString().split('T')[0]}.json`);
  link.style.visibility = 'hidden';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}



