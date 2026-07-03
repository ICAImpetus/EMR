// import Redis from "ioredis";

// const client = new Redis({
//     username: process.env.REDIS_USERNAME || "default",
//     password: process.env.REDIS_PASSWORD,
//     host: process.env.REDIS_HOST,
//     port: Number(process.env.REDIS_PORT) || 6379,
//     retryStrategy(times) {
//         if (times > 5) {
//             console.error("[Redis] Max retries reached, giving up");
//             return null; // stop retrying
//         }
//         return Math.min(times * 500, 3000);
//     },
// });

// client.on("connect", () => {
//     console.log("[Redis] Connected");
// });

// client.on("error", (err) => {
//     console.error("[Redis] Connection error:", err.message);
// });

// export default client;
