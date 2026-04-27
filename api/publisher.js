const amqp = require("amqplib");

// RabbitMQ connection URL
// amqp:// = the protocol (like http:// but for messaging)
// user:password = what we set in docker-compose.yml
// localhost:5672 = where RabbitMQ is running
const RABBITMQ_URL = "amqp://user:password@localhost:5672";

// The exchange name — like a named post office
const EXCHANGE_NAME = "orders";

let channel = null; // we reuse one channel for all messages

async function connectRabbitMQ() {
  // Step 1: Create a TCP connection to RabbitMQ
  const connection = await amqp.connect(RABBITMQ_URL);

  // Step 2: Create a channel inside that connection
  // Think of connection = phone call, channel = conversation topic
  // One connection can have many channels
  channel = await connection.createChannel();

  // Step 3: Declare the exchange
  // "topic" type means messages are routed by routing key patterns
  // durable: true means the exchange survives RabbitMQ restarts
  await channel.assertExchange(EXCHANGE_NAME, "topic", { durable: true });

  console.log("✅ Connected to RabbitMQ");
}

async function publishOrder(orderData) {
  if (!channel) {
    throw new Error("RabbitMQ not connected. Call connectRabbitMQ() first.");
  }

  // Convert our order object to a Buffer (RabbitMQ sends raw bytes)
  const message = Buffer.from(JSON.stringify(orderData));

  // Publish to the exchange with routing key "orders.payment"
  // The exchange will copy this to ALL queues that match this key
  channel.publish(EXCHANGE_NAME, "orders.payment", message, {
    persistent: true, // message survives RabbitMQ restart
  });

  // Also publish with routing key "orders.inventory"
  channel.publish(EXCHANGE_NAME, "orders.inventory", message, {
    persistent: true,
  });

  console.log(`📤 Order published to RabbitMQ:`, orderData.orderId);
}

module.exports = { connectRabbitMQ, publishOrder };