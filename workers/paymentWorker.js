const amqp = require("amqplib");
const { updateOrderStatus } = require("../redis/cache");
const { connectProducer, publishEvent } = require("../kafka/producer");

const RABBITMQ_URL = "amqp://user:password@localhost:5672";
const EXCHANGE_NAME = "orders";

async function startPaymentWorker() {
  // Connect to Kafka producer FIRST
  await connectProducer();

  const connection = await amqp.connect(RABBITMQ_URL);
  const channel = await connection.createChannel();

  await channel.assertExchange(EXCHANGE_NAME, "topic", { durable: true });
  const queue = await channel.assertQueue("orders.payment", { durable: true });
  await channel.bindQueue(queue.queue, EXCHANGE_NAME, "orders.payment");
  channel.prefetch(1);

  console.log("✅ Payment worker connected to RabbitMQ");
  console.log("⏳ Waiting for orders...\n");

  channel.consume(queue.queue, async (msg) => {
    if (msg === null) return;

    const order = JSON.parse(msg.content.toString());

    console.log(`\n💳 Processing payment for order: ${order.orderId}`);

    // Simulate payment processing
    await sleep(2000);

    // Update Redis cache
    await updateOrderStatus(order.orderId, "paid");

    // NEW — publish event to Kafka so other services know payment is done
    await publishEvent("order.paid", {
      orderId: order.orderId,
      item: order.item,
      quantity: order.quantity,
      status: "paid",
      timestamp: new Date().toISOString(),
    });

    console.log(`✅ Payment done for order: ${order.orderId}`);

    channel.ack(msg);
  });
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

startPaymentWorker().catch(console.error);