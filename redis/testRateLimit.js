const { isRateLimited } = require("./rateLimiter");

async function runTest() {
  console.log("\n── Rate Limiter Test ──\n");

  // Simulate 13 requests from the same IP
  for (let i = 1; i <= 13; i++) {
    const result = await isRateLimited("192.168.1.1");

    if (result.limited) {
      console.log(
        `❌ Request ${i} BLOCKED — try again in ${result.resetIn}s\n`
      );
    } else {
      console.log(`✅ Request ${i} ALLOWED\n`);
    }
  }

  process.exit(0);
}

runTest();