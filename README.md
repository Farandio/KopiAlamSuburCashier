# SaaS Kopi Alam Subur - Multi-Tenant POS

A professional Multi-Tenant Point of Sale (POS) system designed for Cafe UMKM.

## Features
- **Multi-Tenancy**: Complete data isolation between merchants.
- **Real-time Monitoring**: Owners see sales instantly via WebSockets.
- **Responsive PWA**: Can be installed on Android/iOS/PC and works offline.
- **Premium UI**: Modern glassmorphism design with Tailwind CSS v4.

## Quick Start

### 1. Prerequisites
- Node.js (v18+)
- PostgreSQL (Optional, mock DB used by default)

### 2. Backend Setup
```bash
cd server
npm install
# Update .env with your JWT_SECRET and DATABASE_URL
npm run dev
```

### 3. Frontend Setup
```bash
cd client
npm install
npm run dev
```

## Tech Stack
- **Frontend**: React 19, Vite 8, Tailwind CSS v4, Zustand, Lucide React.
- **Backend**: Node.js, Express, Socket.io, JWT.
- **Database**: PostgreSQL (Ready with `schema.sql`).

## Demo Account
- **Email**: owner@cafe.com
- **Password**: any (for demo)

---
Developed by **LID.DEVELOPER**
