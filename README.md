# USDT Ethereum Transfer Listener

A robust, production-ready Node.js backend service that listens for real-time **Tether (USDT)** `Transfer` events on the Ethereum mainnet via an Alchemy WebSocket. Captured events are buffered, bulk-inserted into a local PostgreSQL database using Prisma, and exposed via REST API endpoints and Server-Sent Events (SSE) for live streaming.

## Features

- **Real-Time Blockchain Events**: Connects to the Ethereum Mainnet via `ethers.js` WebSocket Provider.
- **High-Throughput Persistence**: Buffers high-frequency `Transfer` events and performs bulk inserts into PostgreSQL using Prisma 7 (`@prisma/adapter-pg` driver adapter) every 2 seconds, mitigating rate limits and connection exhaustion.
- **Live Streaming**: Emits newly captured transfers instantly to connected clients via a dedicated Server-Sent Events (SSE) endpoint (`/transfers/live`).
- **RESTful API API**: Offers full querying endpoints, including pagination, block statistics, and wallet tracking.
- **Graceful Shutdown**: Intercepts `SIGINT`/`SIGTERM` to safely close the Express server, clear blockchain event listeners, and cleanly terminate database connection pools before shutting down.

---

## Tech Stack

- **Backend**: Node.js, Express, TypeScript
- **Web3 Interaction**: ethers.js v6
- **Database**: PostgreSQL
- **ORM**: Prisma 7 Native (with `@prisma/adapter-pg` & `pg` pool tracking)
- **Deployment & Infra**: Docker Compose (for the database)

---

## Prerequisites

- [Node.js](https://nodejs.org/) (v18+ recommended)
- [Yarn](https://yarnpkg.com/)
- [Docker & Docker Compose](https://docs.docker.com/compose/) (for running the local PostgreSQL instances)
- An [Alchemy](https://www.alchemy.com/) account (to get an Ethereum Mainnet WebSocket URL)

---

## Getting Started

### 1. Clone & Install Dependencies

```bash
# Install dependencies
yarn install
```

### 2. Configure Environment Variables

Create a `.env` file in the root directory and populate it:

```env
# Ethereum Mainnet USDT Smart Contract Address
USDT_CONTRACT_ADDRESS="0xdAC17F958D2ee523a2206206994597C13D831ec7"

# Your Alchemy WebSocket Endpoint
ALCHEMY_WEBSOCKET="wss://eth-mainnet.g.alchemy.com/v2/YOUR_ALCHEMY_API_KEY"

# PostgreSQL Database Connection String (matches the Docker configuration below)
DATABASE_URL="postgresql://postgres:postgres@localhost:5433/usdt_events?schema=public"

# API Port (default: 3000)
PORT=3000
```

### 3. Spin up the Database

Start the bundled PostgreSQL 16 container (mapping to port `5433` locally).

```bash
docker compose up -d
```

### 4. Initialize Database Schema

Push the Prisma database schema into your running PostgreSQL container and generate the Prisma client.

```bash
npx prisma db push
npx prisma generate
```

### 5. Start the Service

The listener will automatically connect to Alchemy and start digesting USDT events, bulk-saving them every 2 seconds.

```bash
# Starts development server via ts-node and nodemon
yarn dev
```

---

## API Documentation

All routes are correctly mapped inside `transfer.controller.ts` and `transfers.routes.ts`. Here are the available endpoints:

### 1. Server Health
`GET /health`
- **Purpose:** Verifies that the HTTP server is running.
- **Returns:** `{ "status": "ok", "uptime": 12.5, "timestamp": "..." }`

### 2. List All Transfers
`GET /transfers`
- **Purpose:** Fetches a paginated list of ingested USDT instances.
- **Queries:** `page` (default 1), `limit` (default 20, max 100).
- **Returns:** Pagination meta and a JSON array of `Transfer` objects.

### 3. Aggregate Statistics
`GET /transfers/stats`
- **Purpose:** Retrieves the total amount of captured transfers, the cumulative USDT volume, and the top 5 most active sending wallets.
- **Returns:** `{ totalTransfers, totalVolume, topSenders: [] }`

### 4. Real-time Live Stream (Server-Sent Events)
`GET /transfers/live`
- **Purpose:** A persistent SSE connection that streams new events as they happen on Ethereum, totally bypassing the persistent database bulk flush to guarantee ultra-low latency.
- **Returns**: Raw JSON representations of real-time transfers streamed chunk-by-chunk.

### 5. Find Transfer by Hash
`GET /transfers/:txHash`
- **Purpose:** Lookup an exact transaction via its `txHash` field.
- **Returns:** A unique `Transfer` JSON object or `404 Not Found`.

### 6. Wallet Transfer History
`GET /transfers/address/:address`
- **Purpose:** Retrieves all transactions where the requested wallet address was either the **Sender** (`from`) or **Receiver** (`to`).
- **Queries:** `page`, `limit`

---

## License

MIT
