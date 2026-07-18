import multer from "multer";
import { CloudinaryStorage } from "multer-storage-cloudinary";
import { v2 as cloudinary } from "cloudinary";

// 1. Double check that these environment variables are spelled exactly right in your .env file
cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
});


// 2. Clear out the async params callback to prevent library promise lockups
const storage = new CloudinaryStorage({
    cloudinary: cloudinary,
    params: {
        folder: "uploads",
        resource_type: "auto", // Automatically detects images or PDFs
        // Let Cloudinary handle the unique name generation naturally to avoid stalls
    },
});

const ALLOWED_MIMES = [
    "image/jpeg",
    "image/png",
    "image/webp",
    "image/gif",
    "application/pdf",
];

const fileFilter = (req, file, cb) => {
    console.log("--- 🔍 Multer fileFilter Triggered ---");
    if (ALLOWED_MIMES.includes(file.mimetype)) {
        console.log("✅ File type allowed. Passing to Cloudinary...");
        cb(null, true);
    } else {
        console.log("❌ File type rejected.");
        cb(new Error(`File type ${file.mimetype} is not allowed.`), false);
    }
};

const upload = multer({
    storage,
    limits: {
        fileSize: 10 * 1024 * 1024, // 10 MB
    },
    fileFilter,
});

export default upload;