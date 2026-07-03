import rateLimit from "express-rate-limit";

const MAX_API_LIMIT = 50; // max requests
const MAX_TIME = 10;      // seconds

const handleApiLimit = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 100, // Limit each IP to 100 requests per windowMs
    message: {
        success: false,
        message:
            "Too many requests from this IP, please try again after 15 minutes.",
        statusCode: 429,
    },
    standardHeaders: true, // Return rate limit info in headers
    legacyHeaders: false,
});

export default handleApiLimit;
