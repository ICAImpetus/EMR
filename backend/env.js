import dotenv from "dotenv";

dotenv.config();

const requiredEnv = ["MONGO_URI", "SECRET_KEY"];

requiredEnv.forEach((key) => {
    if (!process.env[key]) {
        console.warn(`[env] Missing expected environment variable: ${key}`);
    }
});

export const env = {
    nodeEnv: process.env.NODE_ENV || "development",
    port: process.env.PORT || 5000,
    mongoUrl: process.env.MONGO_URI,
    mongoDbName: process.env.MONGO_DB_NAME,
    jwtSecret: process.env.SECRET_KEY,
    corsOrigins: (process.env.CORS_ORIGINS || "http://localhost:3000")
        .split(",")
        .map((origin) => origin.trim())
        .filter(Boolean),
};

export default env;

