# Architecture Documentation

## System Overview

The SMS Retry Scheduler is a resilient message processing system with a modern web interface. It implements a retry mechanism with exact timing schedules, file system persistence, and real-time updates.

## Architecture Diagram

```
┌─────────────────────────────────────────────────────────────┐
│                        Client (React)                       │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐   │
│  │Dashboard │  │ Messages │  │  Config │  │  Theme  │   │
│  └────┬─────┘  └────┬─────┘  └────┬─────┘  └────┬─────┘   │
│       │             │             │             │          │
│       └─────────────┴─────────────┴─────────────┘          │
│                          │                                 │
│                    ┌─────▼─────┐                          │
│                    │ Zustand   │                          │
│                    │   Store   │                          │
│                    └─────┬─────┘                          │
│                          │                                 │
│                    ┌─────▼─────┐                          │
│                    │ Socket.io │                          │
│                    │  Context  │                          │
│                    └─────┬─────┘                          │
└──────────────────────────┼────────────────────────────────┘
                            │
                    ┌───────▼────────┐
                    │   HTTP/WS      │
                    │   (Port 3000)  │
                    └───────┬────────┘
                            │
┌───────────────────────────▼────────────────────────────────┐
│                    Server (Express)                        │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐    │
│  │ API Routes   │  │  Middleware  │  │  Socket.io   │    │
│  │              │  │              │  │   Server    │    │
│  │ - Messages   │  │ - CORS        │  │             │    │
│  │ - Control    │  │ - JSON        │  │             │    │
│  │ - Config     │  │ - Logger      │  │             │    │
│  │ - Metrics    │  │              │  │             │    │
│  │ - Health     │  │              │  │             │    │
│  └──────┬───────┘  └──────┬───────┘  └──────┬──────┘    │
│         │                  │                  │           │
│         └──────────────────┴──────────────────┘           │
│                            │                               │
│                    ┌───────▼────────┐                      │
│                    │   Scheduler   │                      │
│                    │               │                      │
│                    │ - newMessage  │                      │
│                    │ - wakeup      │                      │
│                    │ - LockManager │                      │
│                    └───────┬───────┘                      │
│                            │                               │
│                    ┌───────▼────────┐                      │
│                    │  Persistence  │                      │
│                    │   Manager     │                      │
│                    │               │                      │
│                    │ - loadState   │                      │
│                    │ - saveState   │                      │
│                    └───────┬───────┘                      │
└────────────────────────────┼───────────────────────────────┘
                             │
                    ┌────────▼────────┐
                    │  File System   │
                    │                │
                    │ - state.json   │
                    │ - success/     │
                    │ - failed/     │
                    └────────────────┘
```

## Component Details

### Backend Components

#### Scheduler (`server/src/scheduler.ts`)
- **Responsibility:** Core retry logic
- **Key Methods:**
  - `newMessage()`: Process new message, immediate first attempt
  - `wakeup()`: Process due retries (called every 500ms)
  - `attemptSend()`: Execute send attempt with retry logic
- **Concurrency:** Uses `LockManager` to prevent race conditions
- **State Management:** In-memory `Map` for fast access

#### PersistenceManager (`server/src/persistence.ts`)
- **Responsibility:** File system persistence
- **Key Methods:**
  - `loadState()`: Load all message states from disk
  - `saveMessageState()`: Save individual message state
  - `markAsSuccess()`: Archive successful message
  - `markAsFailed()`: Archive failed message
- **Storage:** JSON files in configurable directories

#### LockManager (`server/src/utils/lock.ts`)
- **Responsibility:** Prevent concurrent processing
- **Mechanism:** Per-message locks
- **Usage:** Acquired before `attemptSend()`, released after

#### API Routes
- **Messages:** CRUD operations for messages
- **Control:** Start/stop scheduler, get status
- **Config:** Get/update configuration
- **Metrics:** System metrics
- **Health:** Health check endpoints

### Frontend Components

#### State Management
- **Zustand Store:** Application state (messages, metrics, config)
- **React Context:** Socket.io connection, theme

#### Pages
- **Dashboard:** System status, metrics, activity feed, charts
- **Messages:** Message management, filtering, export, batch operations
- **Config:** Configuration management

#### Components
- **MessageDetail:** Modal with retry timeline
- **MetricsChart:** Charts for metrics visualization
- **ThemeToggle:** Dark mode toggle
- **ConnectionStatus:** WebSocket connection indicator

## Data Flow

### Message Creation Flow
```
1. User submits message via API
2. API creates Message object
3. Scheduler.newMessage() called
4. Lock acquired for message ID
5. State created and added to stateMap
6. First attempt (0s) executed
7. State persisted to disk
8. WebSocket notification sent
9. Lock released
```

### Retry Flow
```
1. wakeup() called every 500ms
2. Collect messages due for retry
3. For each due message:
   a. Acquire lock
   b. Verify state still valid
   c. Execute attemptSend()
   d. Update state
   e. Persist to disk
   f. Send WebSocket notification
   g. Release lock
```

### Real-time Update Flow
```
1. State change in scheduler
2. StateChangeCallback invoked
3. Socket.io emits 'messageStateChange'
4. Client receives event
5. Zustand store updated
6. React components re-render
```

## Concurrency Model

### Lock Strategy
- **Per-message locks:** Fine-grained locking
- **Lock acquisition:** Before state modification
- **Lock release:** In finally block (always)
- **Double-check:** Verify state after lock acquisition

### Race Condition Prevention
1. **newMessage() + wakeup():** Lock prevents concurrent processing
2. **Multiple wakeup() calls:** Lock prevents double-sends
3. **State updates:** Atomic operations within lock

## Persistence Strategy

### Storage Layout
```
data/
├── incoming/
│   └── state.json          # Active message states
├── success/
│   ├── {id1}.json          # Successful messages
│   └── {id2}.json
└── failed/
    ├── {id3}.json          # Failed messages
    └── {id4}.json
```

### Persistence Points
- After every send attempt
- On state change (success/failure)
- On scheduler initialization (load)

### Recovery
- On startup, all states loaded from `state.json`
- Messages resume from last state
- Next retry time preserved

## Scalability Considerations

### Current Limitations
- **Single instance:** File system not shared
- **In-memory state:** Limited by memory
- **No horizontal scaling:** State not distributed

### Future Improvements
- Replace file system with database (PostgreSQL, MongoDB)
- Use distributed locking (Redis)
- Implement message queue (RabbitMQ, Kafka)
- Add load balancing
- Implement sharding

## Security Considerations

### Current Implementation
- No authentication/authorization (development)
- CORS enabled for all origins
- Input validation on API endpoints
- Error messages don't expose internals

### Production Recommendations
- Add authentication (JWT, OAuth)
- Implement rate limiting
- Add request validation
- Use HTTPS
- Sanitize user inputs
- Implement audit logging

## Monitoring & Observability

### Logging
- Structured logging with Winston
- JSON format in production
- Log levels: error, warn, info, debug
- File rotation

### Metrics
- Prometheus metrics on port 9464
- OpenTelemetry tracing
- Custom application metrics

### Health Checks
- `/health` - Basic health
- `/health/live` - Liveness probe
- `/health/ready` - Readiness probe
- `/health/metrics` - Detailed metrics

## Error Handling

### Strategy
- Try-catch blocks around critical operations
- Error logging with context
- User-friendly error messages
- Graceful degradation

### Error Types
- **Validation errors:** 400 Bad Request
- **Not found:** 404 Not Found
- **Server errors:** 500 Internal Server Error
- **Scheduler errors:** Logged, state preserved

## Testing Strategy

### Backend Tests
- Unit tests: Scheduler, Persistence
- Integration tests: API endpoints
- Test coverage: Core logic

### Frontend Tests
- Unit tests: Components, pages
- Integration tests: User flows
- E2E tests: Playwright

### Test Data
- Isolated test directories
- Cleanup after tests
- Mock dependencies

## Deployment

### Docker
- Multi-stage builds
- Separate containers
- Health checks
- Volume mounts

### Environment Variables
- `NODE_ENV`: Environment (development/production)
- `PORT`: Server port (default: 3000)
- `LOG_LEVEL`: Logging level (default: info)

### Configuration
- Storage paths configurable via API
- Default paths in code
- Can be overridden via environment

## Performance Characteristics

### Backend
- **Memory:** O(n) where n = active messages
- **CPU:** Minimal, bounded work per wakeup
- **I/O:** File system writes on state changes
- **Throughput:** Limited by send function

### Frontend
- **Bundle size:** Optimized with code splitting
- **Rendering:** Efficient React updates
- **Network:** WebSocket for real-time, HTTP for API

## Known Limitations

1. **Single instance:** Cannot scale horizontally without changes
2. **File system:** Not suitable for high-volume scenarios
3. **No authentication:** Must be added for production
4. **Mock send function:** Must be replaced with real implementation
5. **In-memory locks:** Lost on restart (but locks are short-lived)

## Future Enhancements

1. Database persistence
2. Distributed locking
3. Message queue integration
4. Authentication/authorization
5. Rate limiting
6. Advanced monitoring
7. Multi-region support
8. Message prioritization



