const express = require("express");
const { v4: uuidv4 } = require("uuid");
const { isRateLimited } = require("../redis/rateLimiter");
const { saveOrderStatus, getOrderStatus } = require("../redis/cache");

// NEW — import RabbitMQ publisher
const { connectRabbitMQ, publishOrder } = require("./publisher");

const app = express();
app.use(express.json());

// Rate limiter middleware (unchanged)
app.use(async (req, res, next) => {
  const ip = req.ip;
  const result = await isRateLimited(ip);
  if (result.limited) {
    return res.status(429).json({
      error: "Too many requests",
      message: `Slow down. Try again in ${result.resetIn} seconds.`,
      retryAfter: result.resetIn,
    });
  }
  next();
});

// POST /order (updated)
app.post("/order", async (req, res) => {
  const { item, quantity } = req.body;

  if (!item || !quantity) {
    return res.status(400).json({
      error: "Bad request",
      message: "Please provide both item and quantity",
    });
  }

  const orderId = uuidv4();

  // Save to Redis as before
  await saveOrderStatus(orderId, "pending");

  // NEW — send order to RabbitMQ for workers to process
  await publishOrder({ orderId, item, quantity });

  console.log(`\n📦 New order received`);
  console.log(`   ID: ${orderId}`);
  console.log(`   Item: ${item}, Qty: ${quantity}`);

  return res.status(201).json({
    success: true,
    orderId,
    item,
    quantity,
    status: "pending",
    message: "Order received! Use orderId to track your order.",
  });
});

// GET /order/:id (unchanged)
app.get("/order/:id", async (req, res) => {
  const orderId = req.params.id;
  const status = await getOrderStatus(orderId);

  if (status === null) {
    return res.status(404).json({
      error: "Order not found",
      message: `No order found with ID: ${orderId}`,
    });
  }

  return res.status(200).json({ orderId, status });
});

const PORT = 3001;

// NEW — connect to RabbitMQ BEFORE starting the server
// We use an async wrapper because app.listen is not async
async function startServer() {
  await connectRabbitMQ();

  app.listen(PORT, () => {
    console.log(`\n🚀 Server running at http://localhost:${PORT}`);
    console.log(`   POST http://localhost:${PORT}/order`);
    console.log(`   GET  http://localhost:${PORT}/order/:id\n`);
  });
}

startServer();