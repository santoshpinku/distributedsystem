const kafka = require("./client");
const { updateOrderStatus } = require("../redis/cache");

// A consumer is what READS events from Kafka topics
// groupId = a name for this group of consumers
// Kafka tracks how far each group has read
// If this consumer restarts, it continues from where it left off
const consumer = kafka.consumer({ groupId: "order-status-updater" });

async function startConsumer() {
  await consumer.connect();
  console.log("✅ Kafka consumer connected");

  // Subscribe to both topics we care about
  // fromBeginning: true = read all events from the start
  // useful when starting fresh or replaying events
  await consumer.subscribe({
    topics: ["order.paid", "order.processing"],
    fromBeginning: true,
  });

  // eachMessage runs once for every event in the topic
  await consumer.run({
    eachMessage: async ({ topic, message }) => {
      // Parse the event data back from string to object
      const event = JSON.parse(message.value.toString());

      console.log(`\n📨 Kafka event received`);
      console.log(`   Topic: ${topic}`);
      console.log(`   Order: ${event.orderId}`);
      console.log(`   Status: ${event.status}`);
      console.log(`   Time: ${event.timestamp}`);

      // Update Redis with the latest status from Kafka event
      await updateOrderStatus(event.orderId, event.status);

      console.log(`✅ Cache updated for order: ${event.orderId}`);
    },
  });
}

startConsumer().catch(console.error);