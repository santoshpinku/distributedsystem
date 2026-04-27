const kafka = require("./client");

// A producer is what WRITES events into Kafka topics
const producer = kafka.producer();

async function connectProducer() {
  await producer.connect();
  console.log("✅ Kafka producer connected");
}

// Publish an event to a Kafka topic
// topicName = which topic  e.g. "order.paid"
// message   = the data     e.g. { orderId, item, status }
async function publishEvent(topicName, message) {
  await producer.send({
    topic: topicName,

    messages: [
      {
        // key = used by Kafka to keep related messages in order
        // Using orderId means all events for the same order
        // always go to the same partition — in correct order
        key: message.orderId,

        // value must be a string — so we serialize to JSON
        value: JSON.stringify(message),
      },
    ],
  });

  console.log(`📤 Kafka event published → topic: "${topicName}"`, message.orderId);
}

module.exports = { connectProducer, publishEvent };