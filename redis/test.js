const { saveOrderStatus, getOrderStatus, updateOrderStatus } = require("./cache");

async function runTest() {
  console.log("\n── Redis Cache Test ──\n");

  // 1. Save a new order
  await saveOrderStatus("101", "pending");

  // 2. Read it back
  await getOrderStatus("101");

  // 3. Update it
  await updateOrderStatus("101", "paid");

  // 4. Read the updated value
  await getOrderStatus("101");

  // 5. Try to get an order that doesn't exist
  await getOrderStatus("999");

  console.log("\n── Test complete ──\n");

  // Exit the process (otherwise it stays open waiting)
  process.exit(0);
}

runTest();