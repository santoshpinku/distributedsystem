// ioredis is the library that lets Node.js talk to Redis
const Redis = require("ioredis");

// Create a connection to Redis
// Redis is running in Docker on your machine at port 6379
const client = new Redis({
  host: "localhost",  // where Redis is running
  port: 6379,         // the port we mapped in docker-compose.yml
});

// This fires when connection is successful
client.on("connect", () => {
  console.log("✅ Connected to Redis");
});

// This fires if something goes wrong
client.on("error", (err) => {
  console.error("❌ Redis error:", err.message);
});

// Export so other files can use this same connection
module.exports = client;