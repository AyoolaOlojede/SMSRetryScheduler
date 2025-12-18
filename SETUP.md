# Setup Guide

## Quick Start

### Windows PowerShell Issues

If you encounter execution policy errors when running npm scripts:

**Solution 1: Set execution policy for current session**
```powershell
Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope Process -Force
npm run install:all
```

**Solution 2: Use Command Prompt**
Open Command Prompt (cmd) instead of PowerShell and run:
```cmd
npm run install:all
```

**Solution 3: Run directly**
```powershell
cmd /c "npm run install:all"
```

**Solution 4: Change execution policy permanently (requires admin)**
```powershell
Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser
```

## Installation Steps

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd SMSRetryScheduler
   ```

2. **Install dependencies**
   ```bash
   npm run install:all
   ```
   
   This installs dependencies for:
   - Root package (scripts)
   - Server (backend)
   - Client (frontend)

3. **Configure (optional)**
   
   Copy example config:
   ```bash
   cp config.example.json config.json
   ```
   
   Or set environment variables (see Configuration section)

4. **Run development servers**
   
   Terminal 1 (Backend):
   ```bash
   cd server
   npm run dev
   ```
   
   Terminal 2 (Frontend):
   ```bash
   cd client
   npm run dev
   ```

5. **Access the application**
   - Frontend: http://localhost:5173
   - Backend API: http://localhost:3000
   - Health Check: http://localhost:3000/health

## Troubleshooting

### Port Already in Use
If port 3000 or 5173 is already in use:
- Change `PORT` in `config.json` or `PORT` environment variable
- For frontend, edit `client/vite.config.ts`

### Permission Errors
On Linux/Mac, you may need:
```bash
chmod +x node_modules/.bin/*
```

### Module Not Found
If you see module not found errors:
```bash
# Clean install
rm -rf node_modules package-lock.json
cd server && rm -rf node_modules package-lock.json
cd ../client && rm -rf node_modules package-lock.json
cd ..
npm run install:all
```

### TypeScript Errors
Ensure TypeScript is installed:
```bash
npm install -g typescript
```

## Docker Setup

If you prefer Docker:

```bash
docker-compose up -d
```

This builds and starts both server and client containers.

## Verification

After installation, verify everything works:

1. **Check backend:**
   ```bash
   curl http://localhost:3000/health
   ```

2. **Check frontend:**
   Open http://localhost:5173 in your browser

3. **Run tests:**
   ```bash
   npm test
   ```



