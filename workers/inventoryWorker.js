const amqp = require("amqplib");
const { updateOrderStatus } = require("../redis/cache");
const { connectProducer, publishEvent } = require("../kafka/producer");

const RABBITMQ_URL = "amqp://user:password@localhost:5672";
const EXCHANGE_NAME = "orders";

async function startInventoryWorker() {
  // Connect to Kafka producer FIRST
  await connectProducer();

  const connection = await amqp.connect(RABBITMQ_URL);
  const channel = await connection.createChannel();

  await channel.assertExchange(EXCHANGE_NAME, "topic", { durable: true });
  const queue = await channel.assertQueue("orders.inventory", { durable: true });
  await channel.bindQueue(queue.queue, EXCHANGE_NAME, "orders.inventory");
  channel.prefetch(1);

  console.log("✅ Inventory worker connected to RabbitMQ");
  console.log("⏳ Waiting for orders...\n");

  channel.consume(queue.queue, async (msg) => {
    if (msg === null) return;

    const order = JSON.parse(msg.content.toString());

    console.log(`\n📦 Reserving inventory for order: ${order.orderId}`);

    // Simulate stock reservation
    await sleep(1500);

    // Update Redis cache
    await updateOrderStatus(order.orderId, "processing");

    // NEW — publish event to Kafka
    await publishEvent("order.processing", {
      orderId: order.orderId,
      item: order.item,
      quantity: order.quantity,
      status: "processing",
      timestamp: new Date().toISOString(),
    });

    console.log(`✅ Inventory reserved for order: ${order.orderId}`);

    channel.ack(msg);
  });
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

startInventoryWorker().catch(console.error);