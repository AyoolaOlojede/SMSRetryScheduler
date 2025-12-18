# API Documentation

## Base URL

- Development: `http://localhost:3000/api`
- Production: Configure via environment variables

## Authentication

Currently, no authentication is required. For production, implement JWT or OAuth.

## Endpoints

### Messages

#### Create Message
```http
POST /api/messages
Content-Type: application/json

{
  "content": "Your message content here"
}
```

**Response (201 Created):**
```json
{
  "message": {
    "id": "uuid-here",
    "content": "Your message content here",
    "createdAt": 1234567890
  }
}
```

**Error (400 Bad Request):**
```json
{
  "error": "Content is required and must be a string"
}
```

#### Create Bulk Messages
```http
POST /api/messages/bulk
Content-Type: application/json

{
  "content": "Your message content here",
  "count": 10
}
```

**Response (201 Created):**
```json
{
  "messages": [
    { "id": "uuid-1", "content": "...", "createdAt": 1234567890 },
    { "id": "uuid-2", "content": "...", "createdAt": 1234567891 }
  ],
  "count": 10
}
```

**Error (400 Bad Request):**
```json
{
  "error": "Count must be between 1 and 1000"
}
```

#### List Messages
```http
GET /api/messages?status=PROCESSING&search=test&startTime=1234567890&endTime=1234567899
```

**Query Parameters:**
- `status` (optional): Filter by status (`PROCESSING`, `SUCCESS`, `FAILED_MAX_RETRIES`)
- `search` (optional): Search by message ID or content
- `startTime` (optional): Filter messages created after this timestamp
- `endTime` (optional): Filter messages created before this timestamp

**Response (200 OK):**
```json
{
  "messages": [
    {
      "messageId": "uuid-here",
      "message": {
        "id": "uuid-here",
        "content": "Message content",
        "createdAt": 1234567890
      },
      "attemptCount": 3,
      "nextScheduledRetryAt": 1234567895,
      "status": "PROCESSING",
      "retryHistory": [
        {
          "attemptNumber": 1,
          "timestamp": 1234567890,
          "success": false,
          "scheduledAt": 1234567890
        }
      ],
      "lastUpdated": 1234567892
    }
  ],
  "count": 1
}
```

#### Get Message by ID
```http
GET /api/messages/:id
```

**Response (200 OK):**
```json
{
  "message": {
    "messageId": "uuid-here",
    "message": { ... },
    "attemptCount": 3,
    "status": "PROCESSING",
    "retryHistory": [ ... ],
    "lastUpdated": 1234567892
  }
}
```

**Error (404 Not Found):**
```json
{
  "error": "Message not found"
}
```

### Control

#### Start Scheduler
```http
POST /api/control/start
```

**Response (200 OK):**
```json
{
  "status": "started",
  "message": "SMS processing started"
}
```

#### Stop Scheduler
```http
POST /api/control/stop
```

**Response (200 OK):**
```json
{
  "status": "stopped",
  "message": "SMS processing stopped"
}
```

#### Get System Status
```http
GET /api/control/status
```

**Response (200 OK):**
```json
{
  "running": true,
  "totalMessages": 100,
  "processingCount": 5,
  "successCount": 90,
  "failedCount": 5
}
```

### Configuration

#### Get Configuration
```http
GET /api/config
```

**Response (200 OK):**
```json
{
  "incomingPath": "/path/to/incoming",
  "successPath": "/path/to/success",
  "failedPath": "/path/to/failed"
}
```

#### Update Configuration
```http
PUT /api/config
Content-Type: application/json

{
  "incomingPath": "/new/incoming/path",
  "successPath": "/new/success/path",
  "failedPath": "/new/failed/path"
}
```

**Response (200 OK):**
```json
{
  "config": {
    "incomingPath": "/new/incoming/path",
    "successPath": "/new/success/path",
    "failedPath": "/new/failed/path"
  },
  "message": "Configuration updated"
}
```

**Error (400 Bad Request):**
```json
{
  "error": "incomingPath, successPath, and failedPath are required"
}
```

### Metrics

#### Get Metrics
```http
GET /api/metrics
```

**Response (200 OK):**
```json
{
  "totalProcessed": 100,
  "currentlyProcessing": 5,
  "successRateLastHour": 0.85,
  "successRateLast24h": 0.82,
  "averageRetryCount": 2.5,
  "throughputMessagesPerMin": 10
}
```

### Health Checks

#### Basic Health
```http
GET /health
```

**Response (200 OK):**
```json
{
  "status": "healthy",
  "timestamp": "2024-01-01T12:00:00.000Z",
  "uptime": 3600,
  "service": "sms-retry-scheduler"
}
```

#### Liveness Probe
```http
GET /health/live
```

**Response (200 OK):**
```json
{
  "status": "alive",
  "timestamp": "2024-01-01T12:00:00.000Z",
  "uptime": 3600,
  "memory": {
    "rss": 52428800,
    "heapTotal": 41943040,
    "heapUsed": 31457280,
    "external": 1048576
  },
  "cpu": {
    "user": 1000000,
    "system": 500000
  },
  "scheduler": {
    "running": true
  }
}
```

#### Readiness Probe
```http
GET /health/ready
```

**Response (200 OK):**
```json
{
  "status": "ready",
  "timestamp": "2024-01-01T12:00:00.000Z",
  "checks": {
    "scheduler": true,
    "persistence": true,
    "fileSystem": true
  }
}
```

**Response (503 Service Unavailable):**
```json
{
  "status": "not ready",
  "timestamp": "2024-01-01T12:00:00.000Z",
  "checks": {
    "scheduler": true,
    "persistence": true,
    "fileSystem": false
  }
}
```

#### Detailed Metrics
```http
GET /health/metrics
```

**Response (200 OK):**
```json
{
  "timestamp": "2024-01-01T12:00:00.000Z",
  "system": {
    "uptime": 3600,
    "memory": { ... },
    "cpu": { ... }
  },
  "scheduler": {
    "running": true,
    "totalMessages": 100,
    "processing": 5,
    "success": 90,
    "failed": 5
  },
  "persistence": {
    "config": { ... }
  }
}
```

## WebSocket Events

### Connection
Connect to `ws://localhost:3000` (or `wss://` in production)

### Events

#### messageStateChange
Emitted when a message state changes.

**Payload:**
```json
{
  "messageId": "uuid-here",
  "message": { ... },
  "attemptCount": 3,
  "status": "PROCESSING",
  "retryHistory": [ ... ],
  "lastUpdated": 1234567892
}
```

## Error Responses

All errors follow this format:

```json
{
  "error": "Error message description"
}
```

**Status Codes:**
- `400` - Bad Request (validation errors)
- `404` - Not Found (resource not found)
- `500` - Internal Server Error (server errors)
- `503` - Service Unavailable (health check failures)

## Rate Limiting

Currently, no rate limiting is implemented. For production, implement rate limiting to prevent abuse.

## Examples

### cURL Examples

```bash
# Create a message
curl -X POST http://localhost:3000/api/messages \
  -H "Content-Type: application/json" \
  -d '{"content": "Hello, world!"}'

# Get all messages
curl http://localhost:3000/api/messages

# Get message by ID
curl http://localhost:3000/api/messages/uuid-here

# Start scheduler
curl -X POST http://localhost:3000/api/control/start

# Get metrics
curl http://localhost:3000/api/metrics

# Health check
curl http://localhost:3000/health
```

### JavaScript/TypeScript Examples

```typescript
// Create message
const response = await fetch('http://localhost:3000/api/messages', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ content: 'Hello, world!' })
});
const data = await response.json();

// WebSocket connection
import io from 'socket.io-client';
const socket = io('http://localhost:3000');
socket.on('messageStateChange', (message) => {
  console.log('Message updated:', message);
});
```

## Versioning

Currently, no API versioning is implemented. Future versions may use `/api/v1/` prefix.

## Changelog

### v1.0.0
- Initial API release
- All endpoints implemented
- WebSocket support
- Health checks
- Metrics endpoint



