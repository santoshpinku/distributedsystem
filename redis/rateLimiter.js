const client = require("./client");

// Max requests allowed per window
const MAX_REQUESTS = 10;

// Window size in seconds (60 = 1 minute)
const WINDOW_SECONDS = 60;

async function isRateLimited(identifier) {
  // The key is unique per user/IP
  // Example: "ratelimit:192.168.1.1" or "ratelimit:user_42"
  const key = `ratelimit:${identifier}`;

  // INCR does two things atomically:
  // - If key doesn't exist → creates it with value 1
  // - If key exists → adds 1 to current value
  // Returns the NEW value after incrementing
  const currentCount = await client.incr(key);

  // Only set the expiry on the FIRST request
  // If we set it every time, the window would keep resetting
  if (currentCount === 1) {
    await client.expire(key, WINDOW_SECONDS);
    console.log(`⏱️  Rate limit window started for "${identifier}"`);
  }

  // How many seconds until this user's window resets
  const ttl = await client.ttl(key);

  console.log(
    `🔢 "${identifier}" → request ${currentCount}/${MAX_REQUESTS} (resets in ${ttl}s)`
  );

  // If they've exceeded the limit return blocked info
  if (currentCount > MAX_REQUESTS) {
    return {
      limited: true,
      count: currentCount,
      resetIn: ttl,
    };
  }

  // Otherwise allow the request
  return {
    limited: false,
    count: currentCount,
    resetIn: ttl,
  };
}

module.exports = { isRateLimited };