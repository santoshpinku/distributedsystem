const { Kafka } = require("kafkajs");

// Create a Kafka instance
// This is just configuration — no connection yet
const kafka = new Kafka({
  // clientId = a name for our app, used in Kafka logs
  clientId: "order-system",

  // brokers = list of Kafka servers to connect to
  // We only have one (running in Docker)
  brokers: ["localhost:9092"],
});

module.exports = kafka;