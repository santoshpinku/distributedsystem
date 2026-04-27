const client = require("./client");

// Save an order's status into Redis
// Example: saveOrderStatus("101", "pending")
// This stores the key "order:101" with value "pending"
async function saveOrderStatus(orderId, status) {
  const key = `order:${orderId}`;  // key = "order:101"

  await client.set(key, status);

  // Auto-delete this key after 1 hour (3600 seconds)
  // We don't want Redis filling up with old order data forever
  await client.expire(key, 3600);

  console.log(`📝 Saved: ${key} = "${status}"`);
}

// Read an order's status from Redis
// Example: getOrderStatus("101") returns "pending"
async function getOrderStatus(orderId) {
  const key = `order:${orderId}`;

  const status = await client.get(key);

  if (status === null) {
    console.log(`⚠️  No status found for ${key}`);
    return null;
  }

  console.log(`📖 Read: ${key} = "${status}"`);
  return status;
}

// Update an existing order's status
// Example: updateOrderStatus("101", "paid")
async function updateOrderStatus(orderId, status) {
  const key = `order:${orderId}`;

  // Check if this order even exists first
  const exists = await client.exists(key);

  if (!exists) {
    console.log(`⚠️  Order ${orderId} not found in cache`);
    return false;
  }

  await client.set(key, status);
  await client.expire(key, 3600); // reset the 1 hour timer

  console.log(`🔄 Updated: ${key} = "${status}"`);
  return true;
}

module.exports = { saveOrderStatus, getOrderStatus, updateOrderStatus };