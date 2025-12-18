# SMS Retry Scheduler

A resilient SMS retry scheduler with a modern web interface. This system implements a robust retry mechanism with exact timing schedules, file system persistence, and a real-time web dashboard.

## Table of Contents

- [Features](#features)
- [Architecture Overview](#architecture-overview)
- [Backend Architecture](#backend-architecture)
- [Frontend Architecture](#frontend-architecture)
- [API Documentation](#api-documentation)
- [Time/Space Complexity](#timespace-complexity)
- [Getting Started](#getting-started)
- [Configuration](#configuration)
- [Known Gaps & Trade-offs](#known-gaps--trade-offs)
- [Documentation](#documentation)

## Features

### Core Features
- **Exact Retry Schedule**: Implements retry attempts at 0s, 0.5s, 2s, 4s, 8s, and 16s from message arrival
- **Persistence**: File system-based storage that survives restarts
- **Real-time Updates**: WebSocket-based live updates for message status
- **Modern Web UI**: React + TypeScript frontend with Tailwind CSS
- **RESTful API**: Complete API for message management, control, metrics, and configuration
- **Docker Support**: Full containerization with docker-compose

### Advanced UI Features
- **Charts & Graphs**: Visual metrics with Recharts (success rate over time, retry distribution)
- **Dark Mode**: Toggle with theme persistence in localStorage
- **Export Functionality**: Export message history to CSV or JSON
- **Batch Operations**: Retry failed messages, bulk delete with selection
- **Advanced Filtering**: Date range picker, multiple status filters, search

### Observability
- **Structured Logging**: Winston with JSON format, file rotation, and log levels
- **OpenTelemetry**: Distributed tracing and metrics collection
- **Prometheus Metrics**: Exported on port 9464 at `/metrics`
- **Health Checks**: `/health`, `/health/live`, `/health/ready`, `/health/metrics`

### Testing
- **Frontend Unit Tests**: Vitest with React Testing Library
- **Backend Tests**: Jest unit and integration tests
- **E2E Tests**: Playwright end-to-end tests

## Architecture Overview

### System Structure

```
┌─────────────────────────────────────────────────────────────┐
│                    Frontend (React)                        │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐   │
│  │Dashboard │  │ Messages │  │  Config │  │  Theme  │   │
│  └────┬─────┘  └────┬─────┘  └────┬─────┘  └────┬─────┘   │
│       │             │             │             │          │
│       └─────────────┴─────────────┴─────────────┘          │
│                    Zustand Store                          │
│                    Socket.io Client                       │
└──────────────────────────┬────────────────────────────────┘
                           │ HTTP/WebSocket
┌──────────────────────────▼────────────────────────────────┐
│                  Backend (Express)                        │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐    │
│  │ API Routes   │  │  Middleware  │  │  Socket.io   │    │
│  │              │  │              │  │   Server    │    │
│  └──────┬───────┘  └──────┬───────┘  └──────┬──────┘    │
│         │                  │                  │           │
│         └──────────────────┴──────────────────┘           │
│                    Scheduler                              │
│                    LockManager                            │
│                    PersistenceManager                     │
└──────────────────────────┬────────────────────────────────┘
                           │
                  ┌────────▼────────┐
                  │  File System   │
                  │  (JSON files)  │
                  └─────────────────┘
```

### Project Structure

```
SMSRetryScheduler/
├── server/              # Backend (Node.js + Express)
│   ├── src/
│   │   ├── api/         # API routes and server
│   │   │   ├── routes/  # Individual route handlers
│   │   │   └── server.ts
│   │   ├── utils/       # Utilities (logger, tracing, locks)
│   │   ├── middleware/ # Express middleware
│   │   ├── __tests__/   # Backend tests
│   │   ├── scheduler.ts # Core retry logic
│   │   ├── persistence.ts # File system persistence
│   │   ├── config.ts    # Configuration management
│   │   └── types.ts     # TypeScript types
│   └── package.json
├── client/              # Frontend (React + TypeScript)
│   ├── src/
│   │   ├── pages/       # Page components
│   │   ├── components/  # Reusable components
│   │   ├── context/     # React Context (Theme, Socket)
│   │   ├── store/       # Zustand state management
│   │   ├── api/         # API client
│   │   ├── utils/       # Utility functions
│   │   └── __tests__/   # Frontend tests
│   └── package.json
├── e2e/                 # E2E tests (Playwright)
├── docker-compose.yml
├── config.example.json  # Example configuration file
└── README.md
```

## Backend Architecture

### Data Structures

#### In-Memory State Map
- **Structure**: `Map<string, MessageState>`
- **Purpose**: Fast O(1) lookup and updates for active messages
- **Key**: Message ID (UUID)
- **Value**: Complete message state including retry history

**Why Map instead of Priority Queue?**
- Messages are processed by exact time (`nextScheduledRetryAt`)
- `wakeup()` scans all messages every 500ms (bounded work)
- Map provides O(1) access for state updates
- Priority queue would require O(log n) updates and O(n) scan anyway

**Why not Time-Wheel?**
- Time-wheel is optimal for many timers, but:
  - We have bounded number of messages (typically < 1000)
  - Exact timing requirements (0.5s, 2s, 4s, 8s, 16s)
  - Need to preserve state across restarts
  - Map + periodic scan is simpler and sufficient

#### Retry Schedule Array
- **Structure**: `const RETRY_SCHEDULE = [0, 500, 2000, 4000, 8000, 16000]`
- **Purpose**: Exact retry delays indexed by attempt count
- **Access**: O(1) via `RETRY_SCHEDULE[attemptCount]`

#### Lock Manager
- **Structure**: `Map<string, Promise<void>>`
- **Purpose**: Per-message locks to prevent concurrent processing
- **Key**: Message ID
- **Value**: Promise that resolves when lock is released

### Concurrency Strategy

#### Problem
- `newMessage()` and `wakeup()` can run concurrently
- Multiple `wakeup()` calls can process the same message
- Need to prevent double-sends and race conditions

#### Solution: Per-Message Locking

```typescript
// Lock acquired before processing
const release = await lockManager.acquire(messageId);
try {
  // Verify state is still valid (double-check pattern)
  const currentState = stateMap.get(messageId);
  if (currentState && /* conditions */) {
    await attemptSend(currentState);
  }
} finally {
  release(); // Always release
}
```

**Key Features:**
- **Fine-grained**: Locks per message, not global
- **Non-blocking**: Different messages process in parallel
- **Double-check**: Verify state after acquiring lock
- **Guaranteed release**: Finally block ensures cleanup

#### Concurrency Guarantees
- ✅ No double-sends: Lock prevents concurrent `attemptSend()`
- ✅ No race conditions: Atomic state updates within lock
- ✅ Minimal contention: Only same message blocks, others proceed
- ✅ Bounded work: `wakeup()` processes only due messages

### Persistence Model

#### Storage Strategy

**Active Messages:**
- **File**: `data/incoming/state.json`
- **Format**: Single JSON object with all active message states
- **Update**: Full file write on each state change
- **Why**: Simple, atomic, human-readable

**Completed Messages:**
- **Success**: `data/success/{messageId}.json` (one file per message)
- **Failed**: `data/failed/{messageId}.json` (one file per message)
- **Format**: Individual JSON files with complete state
- **Why**: Archive pattern, easy to query individual messages

#### Persistence Points
1. **On message creation**: State saved after first attempt
2. **After each retry**: State updated with new attempt
3. **On success/failure**: State archived to success/failed directory
4. **On startup**: All states loaded from `state.json`

#### Recovery
- On startup, scheduler loads all states from `state.json`
- Messages resume from last persisted state
- Next retry time preserved
- No data loss on restart

### Algorithm: Message Processing

```typescript
// newMessage() - O(1) average, O(n) worst case (persistence)
async newMessage(message) {
  1. Acquire lock (O(1))
  2. Check duplicate (O(1))
  3. Create state (O(1))
  4. Add to stateMap (O(1))
  5. Execute attemptSend() (O(1))
  6. Persist state (O(n) - full file write)
  7. Release lock (O(1))
}

// wakeup() - O(n) where n = active messages
async wakeup() {
  1. Scan stateMap (O(n))
  2. Collect due messages (O(n))
  3. Process in parallel with locks (O(k) where k = due messages)
  4. Each attemptSend() is O(1) + persistence O(n)
}
```

## Frontend Architecture

### Framework Choice: React + TypeScript

**Why React?**
- Component-based architecture
- Large ecosystem
- Excellent tooling
- Real-time updates via hooks

**Why TypeScript?**
- Type safety
- Better IDE support
- Catch errors at compile time
- Self-documenting code

### State Management

#### Zustand Store (`client/src/store/useStore.ts`)
- **Purpose**: Application state (messages, metrics, config)
- **Why Zustand**: Lightweight, simple API, good performance
- **State**: Messages, system status, metrics, UI state

#### React Context
- **SocketContext**: Manages WebSocket connection
- **ThemeContext**: Manages dark/light mode
- **Why Context**: Perfect for connection and theme (shared across app)

**State Management Strategy:**
- **Zustand**: Application data (messages, metrics)
- **Context**: Infrastructure (socket, theme)
- **Local State**: Component-specific UI state (form inputs, modals)

### Component Architecture

#### Page Components
- **Dashboard**: System overview, metrics, activity feed
- **Messages**: Message management, filtering, export
- **Config**: Configuration management

#### Reusable Components
- **MessageDetail**: Modal with retry timeline
- **MetricsChart**: Charts for visualization
- **ThemeToggle**: Dark mode toggle
- **ConnectionStatus**: WebSocket status indicator

#### Component Hierarchy
```
App
├── SocketProvider
│   ├── ThemeProvider
│   │   └── Router
│   │       ├── Dashboard
│   │       │   ├── MetricsChart
│   │       │   └── ActivityFeed
│   │       ├── Messages
│   │       │   ├── MessageForm
│   │       │   ├── MessageTable
│   │       │   └── MessageDetail
│   │       └── Config
│       └── Navigation
│           ├── ConnectionStatus
│           └── ThemeToggle
```

### Real-time Updates

**WebSocket Implementation:**
- Socket.io client in `SocketContext`
- Automatic reconnection
- Event: `messageStateChange`
- Updates Zustand store on events
- React components re-render automatically

## API Documentation

See [API.md](API.md) for complete API documentation.

### Quick Reference

**Messages:**
- `POST /api/messages` - Create message
- `POST /api/messages/bulk` - Create bulk messages
- `GET /api/messages` - List messages (with filters)
- `GET /api/messages/:id` - Get message details

**Control:**
- `POST /api/control/start` - Start scheduler
- `POST /api/control/stop` - Stop scheduler
- `GET /api/control/status` - Get system status

**Configuration:**
- `GET /api/config` - Get configuration
- `PUT /api/config` - Update configuration

**Metrics:**
- `GET /api/metrics` - Get system metrics

**Health:**
- `GET /health` - Basic health check
- `GET /health/live` - Liveness probe
- `GET /health/ready` - Readiness probe
- `GET /health/metrics` - Detailed metrics

**WebSocket:**
- Connect to `ws://localhost:3000`
- Event: `messageStateChange` - Emitted on state changes

## Time/Space Complexity

### Backend Algorithms

#### `newMessage(message)`
- **Time**: O(1) average, O(n) worst case
  - Lock acquisition: O(1)
  - Map operations: O(1)
  - Persistence: O(n) where n = total messages (full file write)
- **Space**: O(1) - single message state

#### `wakeup()`
- **Time**: O(n) where n = active messages
  - Scan stateMap: O(n)
  - Collect due messages: O(n)
  - Process due messages: O(k) where k = due messages (parallel)
  - Each `attemptSend()`: O(1) + O(n) persistence
- **Space**: O(k) for due messages array

#### `attemptSend(state)`
- **Time**: O(1) + O(n) persistence
  - State update: O(1)
  - Send function: O(1) (assumed)
  - Persistence: O(n) (full file write)
- **Space**: O(1)

#### Overall System
- **Time Complexity**:
  - Message creation: O(n) due to persistence
  - Retry processing: O(n) per wakeup (500ms interval)
  - Query operations: O(n) for filtering/search
- **Space Complexity**:
  - Active messages: O(m) where m = active message count
  - Persistence: O(m) on disk
  - Total: O(m)

**Optimization Notes:**
- Persistence is the bottleneck (O(n) full file write)
- Could optimize with incremental writes or database
- Current implementation prioritizes simplicity and correctness

## Getting Started

### Prerequisites

- Node.js 20+
- Docker and Docker Compose (for containerized deployment)
- npm or yarn

### Installation

1. Clone the repository:
```bash
git clone <repository-url>
cd SMSRetryScheduler
```

2. Install dependencies:

**Option A: Using npm script (recommended)**
```bash
npm run install:all
```

**Option B: Install separately**
```bash
cd server && npm install
cd ../client && npm install
```

**Windows PowerShell Note:**
If you encounter execution policy errors on Windows PowerShell, run:
```powershell
Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope Process -Force
```
Or use Command Prompt (cmd) instead of PowerShell, or run:
```cmd
cmd /c "npm run install:all"
```

**Note:** PowerShell uses semicolons (`;`) instead of `&&` for chaining commands:
```powershell
# Wrong: cd client && npm install
# Correct: cd client; npm install
```

See [WINDOWS_SETUP.md](WINDOWS_SETUP.md) for detailed Windows setup instructions.

### Local Run Instructions

#### Option 1: Using Environment Variables

```bash
# Backend
cd server
PORT=3000 \
LOG_LEVEL=info \
STORAGE_INCOMING_PATH=./data/incoming \
STORAGE_SUCCESS_PATH=./data/success \
STORAGE_FAILED_PATH=./data/failed \
WEBSOCKET_ENABLED=true \
WEBSOCKET_CORS_ORIGIN=* \
npm run dev

# Frontend (in another terminal)
cd client
VITE_API_URL=http://localhost:3000/api \
VITE_SOCKET_URL=http://localhost:3000 \
npm run dev
```

#### Option 2: Using Config File

1. Copy example config:
```bash
cp config.example.json config.json
```

2. Edit `config.json`:
```json
{
  "port": 3000,
  "logLevel": "info",
  "storage": {
    "incomingPath": "./data/incoming",
    "successPath": "./data/success",
    "failedPath": "./data/failed"
  },
  "websocket": {
    "enabled": true,
    "corsOrigin": "*"
  },
  "scheduler": {
    "wakeupInterval": 500
  }
}
```

3. Run with config file:
```bash
# Backend
cd server
CONFIG_FILE=../config.json npm run dev

# Frontend
cd client
npm run dev
```

#### Option 3: Development (Default Paths)

```bash
# Backend
cd server
npm run dev

# Frontend (in another terminal)
cd client
npm run dev
```

The backend will run on `http://localhost:3000` and the frontend on `http://localhost:5173`.

### Production Build

```bash
npm run build
```

This builds both server and client.

### Docker Deployment

```bash
docker-compose up -d
```

This will:
- Build and start the server on port 3000
- Build and start the client (nginx) on port 80
- Create a `data/` directory for persistence

Access the application at `http://localhost`

## Configuration

### Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `PORT` | Server port | `3000` |
| `LOG_LEVEL` | Logging level (error/warn/info/debug) | `info` |
| `STORAGE_INCOMING_PATH` | Path for incoming message state | `./data/incoming` |
| `STORAGE_SUCCESS_PATH` | Path for successful messages | `./data/success` |
| `STORAGE_FAILED_PATH` | Path for failed messages | `./data/failed` |
| `WEBSOCKET_ENABLED` | Enable WebSocket server | `true` |
| `WEBSOCKET_CORS_ORIGIN` | CORS origin for WebSocket | `*` |
| `CONFIG_FILE` | Path to config file (overrides env vars) | `./config.json` |
| `NODE_ENV` | Environment (development/production) | `development` |

**Note**: `scheduler.wakeupInterval` is fixed at 500ms and cannot be changed (per requirements).

### Config File

Create `config.json` in the project root:

```json
{
  "port": 3000,
  "logLevel": "info",
  "storage": {
    "incomingPath": "./data/incoming",
    "successPath": "./data/success",
    "failedPath": "./data/failed"
  },
  "websocket": {
    "enabled": true,
    "corsOrigin": "*"
  },
  "scheduler": {
    "wakeupInterval": 500
  }
}
```

Config file values override environment variables. Environment variables override defaults.

### Frontend Configuration

Create `.env` file in `client/` directory:

```env
VITE_API_URL=http://localhost:3000/api
VITE_SOCKET_URL=http://localhost:3000
```

## Known Gaps & Trade-offs

### Current Limitations

1. **Single Instance Deployment**
   - File system persistence doesn't support horizontal scaling
   - **Impact**: Cannot run multiple instances
   - **Solution**: Migrate to database (PostgreSQL, MongoDB)

2. **File System Persistence**
   - O(n) complexity for each write (full file write)
   - Not suitable for high-volume scenarios
   - **Impact**: Performance degrades with many messages
   - **Solution**: Use database with proper indexing

3. **In-Memory State Map**
   - Active messages stored in memory
   - **Impact**: Limited by available memory
   - **Solution**: Pagination or database-backed state

4. **No Authentication**
   - API is open to anyone
   - **Impact**: Security risk in production
   - **Solution**: Add JWT or OAuth authentication

5. **Mock Send Function**
   - `mockSend()` is for testing only
   - **Impact**: Not production-ready
   - **Solution**: Replace with real SMS provider integration

6. **In-Memory Locks**
   - Locks lost on restart (but locks are short-lived)
   - **Impact**: Minor, locks are ephemeral
   - **Solution**: Distributed locking (Redis) for multi-instance

### Design Trade-offs

1. **Map vs Priority Queue**
   - **Chosen**: Map for O(1) access
   - **Trade-off**: O(n) scan in wakeup(), but bounded work
   - **Reason**: Simpler, sufficient for typical message volumes

2. **File System vs Database**
   - **Chosen**: File system for simplicity
   - **Trade-off**: Limited scalability, O(n) writes
   - **Reason**: No external dependencies, easier deployment

3. **Full File Write vs Incremental**
   - **Chosen**: Full file write for atomicity
   - **Trade-off**: O(n) complexity
   - **Reason**: Simpler, ensures consistency

4. **In-Memory vs Database State**
   - **Chosen**: In-memory for performance
   - **Trade-off**: Memory usage, lost on restart (recovered)
   - **Reason**: Fast access, acceptable for single instance

### What We'd Improve with More Time

1. **Database Integration**
   - Replace file system with PostgreSQL
   - Add proper indexing for queries
   - Support for horizontal scaling

2. **Distributed Locking**
   - Redis-based locking for multi-instance
   - Support for horizontal scaling

3. **Authentication & Authorization**
   - JWT-based authentication
   - Role-based access control
   - API key management

4. **Performance Optimizations**
   - Incremental persistence writes
   - Database connection pooling
   - Caching layer

5. **Advanced Features**
   - Message prioritization
   - Rate limiting per sender
   - Retry strategy customization
   - Message scheduling

6. **Monitoring & Alerting**
   - Integration with monitoring tools (Grafana, Datadog)
   - Alerting on failures
   - Performance dashboards

7. **Testing**
   - More comprehensive test coverage
   - Load testing
   - Chaos engineering tests

## Documentation

- [README.md](README.md) - This file, project overview and setup
- [ARCHITECTURE.md](ARCHITECTURE.md) - Detailed architecture documentation
- [EVALUATION.md](EVALUATION.md) - Evaluation criteria assessment
- [API.md](API.md) - Complete API documentation with examples

## Tech Stack

### Backend
- Node.js + Express
- TypeScript
- Socket.io (WebSocket)
- Winston (Structured Logging)
- OpenTelemetry (Tracing & Metrics)
- Prometheus (Metrics Export)
- Jest (Testing)

### Frontend
- React + TypeScript
- Zustand (State Management)
- React Context (Socket.io connection, Theme)
- Tailwind CSS (Styling)
- Recharts (Charts)
- React Testing Library + Vitest (Testing)
- Playwright (E2E Testing)

## License

ISC
