# 🛒 Distributed Order Processing System

A production-style distributed backend system that processes e-commerce orders using **RabbitMQ**, **Apache Kafka**, and **Redis** — each solving a distinct architectural problem.

Built to demonstrate real-world distributed systems concepts including task queues, event streaming, caching, and rate limiting.

---

## 📐 Architecture

```
Customer Request
      │
      ▼
┌─────────────────┐
│   Express API    │  ← Rate limiter (Redis)
│   POST /order    │  ← Saves status to Redis cache
│   GET /order/:id │
└────────┬────────┘
         │ publish
         ▼
┌─────────────────────────────┐
│        RabbitMQ             │
│   Topic Exchange: orders    │
│                             │
│  orders.payment  │  orders.inventory  │
└────────┬─────────────┬──────┘
         │             │
         ▼             ▼
  Payment Worker  Inventory Worker
  (charges card)  (reserves stock)
         │             │
         └──────┬───────┘
                │ publish events
                ▼
┌─────────────────────────────┐
│           Kafka             │
│  topic: order.paid          │
│  topic: order.processing    │
└──────────────┬──────────────┘
               │ consume
               ▼
        Kafka Consumer
        (updates Redis cache)
               │
               ▼
┌─────────────────────────────┐
│           Redis             │
│  Cache: order status        │
│  Rate Limiter: per IP       │
└─────────────────────────────┘
```

---

## 🧰 Tech Stack

| Technology | Role | Why |
|---|---|---|
| **Node.js + Express** | API Gateway | Handles HTTP requests, middleware |
| **RabbitMQ** | Task Queue | Reliable job dispatch to workers with guaranteed delivery |
| **Apache Kafka** | Event Stream | Broadcast events to multiple independent consumers |
| **Redis** | Cache + Rate Limiter | Sub-millisecond reads, atomic counters |
| **Docker Compose** | Infrastructure | One command spins up all services |

---

## 🔑 Key Concepts Demonstrated

### RabbitMQ — Task Queue
- Topic exchange routes one order to two queues in parallel
- `prefetch(1)` ensures workers pull jobs at their own pace
- Manual `ack` guarantees no job is lost if a worker crashes
- `durable: true` means queues and messages survive restarts

### Apache Kafka — Event Streaming
- Workers publish domain events (`order.paid`, `order.processing`) after completing work
- Multiple independent consumer groups can read the same event
- Events are retained — consumers can replay history if they go offline
- `groupId` tracks each consumer's offset independently

### Redis — Two Use Cases
- **Cache:** order status stored in RAM with 1-hour TTL — GET endpoint responds in < 1ms
- **Rate Limiter:** atomic `INCR` + `EXPIRE` enforces 10 requests/minute per IP with no race conditions

---

## 📁 Project Structure

```
order-system/
├── docker-compose.yml          # Spins up Kafka, RabbitMQ, Redis, Zookeeper
│
├── api/
│   ├── server.js               # Express API with rate limiter middleware
│   └── publisher.js            # RabbitMQ producer — publishes orders to exchange
│
├── redis/
│   ├── client.js               # Redis connection (ioredis)
│   ├── cache.js                # Order status cache (SET, GET, EXPIRE)
│   └── rateLimiter.js          # Sliding window rate limiter (INCR + EXPIRE)
│
├── workers/
│   ├── paymentWorker.js        # Consumes orders.payment queue → publishes to Kafka
│   └── inventoryWorker.js      # Consumes orders.inventory queue → publishes to Kafka
│
└── kafka/
    ├── client.js               # Kafka connection (kafkajs)
    ├── producer.js             # Publishes domain events to Kafka topics
    └── consumer.js             # Reads events, updates Redis cache
```

---

## 🚀 Getting Started

### Prerequisites
- [Node.js](https://nodejs.org/) v18+
- [Docker Desktop](https://www.docker.com/products/docker-desktop/)

### 1. Clone the repository

```bash
git clone https://github.com/santoshpinku/distributedsystem.git
cd order-system
```

### 2. Start infrastructure

```bash
docker compose up -d
```

This starts:
- **Zookeeper** on port `2181`
- **Kafka** on port `9092`
- **RabbitMQ** on port `5672` (UI at `http://localhost:15672`)
- **Redis** on port `6379`

### 3. Install dependencies

```bash
npm install
```

### 4. Start all services

Open 4 separate terminals:

```bash
# Terminal 1 — API Server
node api/server.js

# Terminal 2 — Payment Worker
node workers/paymentWorker.js

# Terminal 3 — Inventory Worker
node workers/inventoryWorker.js

# Terminal 4 — Kafka Consumer
node kafka/consumer.js
```

---

## 📡 API Endpoints

### Place an Order
```http
POST /order
Content-Type: application/json

{
  "item": "laptop",
  "quantity": 1
}
```

**Response:**
```json
{
  "success": true,
  "orderId": "a3f2c1d4-7b8e-4f1a-9c2d-3e5f6a7b8c9d",
  "item": "laptop",
  "quantity": 1,
  "status": "pending",
  "message": "Order received! Use orderId to track your order."
}
```

---

### Track Order Status
```http
GET /order/:id
```

**Response:**
```json
{
  "orderId": "a3f2c1d4-7b8e-4f1a-9c2d-3e5f6a7b8c9d",
  "status": "paid"
}
```

**Possible statuses:** `pending` → `paid` / `processing`

---

### Rate Limiting
Exceeding 10 requests per minute returns:
```json
{
  "error": "Too many requests",
  "message": "Slow down. Try again in 45 seconds.",
  "retryAfter": 45
}
```

---

## 🔄 Order Lifecycle

```
POST /order received
       │
       ├── Redis: status = "pending"
       │
       └── RabbitMQ: publish to exchange
               │
       ┌───────┴────────┐
       │                │
  orders.payment   orders.inventory
       │                │
Payment Worker    Inventory Worker
  (2s delay)        (1.5s delay)
       │                │
  Redis: "paid"   Redis: "processing"
       │                │
  Kafka: order.paid  Kafka: order.processing
               │
         Kafka Consumer
               │
         Redis: updated
               │
       GET /order/:id → "paid"
```

---

## 📊 RabbitMQ Dashboard

Visit `http://localhost:15672`

- **Username:** `user`
- **Password:** `password`

Monitor live message rates, queue depths, and consumer connections.

---

## 💡 Design Decisions

**Why RabbitMQ for task dispatch and Kafka for events?**

RabbitMQ excels at task queues — one job goes to one worker, with acknowledgements and dead-letter queues. Kafka excels at event broadcasting — one event goes to many independent consumer groups, with a persistent, replayable log. They are complementary tools, not competitors.

**Why Redis for rate limiting instead of a database?**

Redis `INCR` is atomic — safe under concurrent load with no locking needed. A database would require transactions or row-level locking to achieve the same guarantee, adding latency. Redis does it in a single command in under a millisecond.

**Why prefetch(1) on workers?**

Without it, RabbitMQ pushes all queued messages to the first available worker at once. With `prefetch(1)`, each worker gets one message, processes it, acks it, then gets the next. This distributes load evenly across workers and prevents any single worker from being overwhelmed.

---

## 📚 Libraries Used

| Library | Purpose |
|---|---|
| `express` | HTTP server and routing |
| `amqplib` | RabbitMQ client (AMQP protocol) |
| `kafkajs` | Apache Kafka client |
| `ioredis` | Redis client with Promise support |
| `uuid` | Generate unique order IDs |

---

## 👤 Author

**Your Name**
- GitHub: [@santoshpinku](https://github.com/santoshpinku)
- LinkedIn: [linkedin.com/in/santosh-mishra-8970b41b4](https://www.linkedin.com/in/santosh-mishra-8970b41b4/)