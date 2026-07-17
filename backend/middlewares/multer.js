import multer from "multer";
import { CloudinaryStorage } from "multer-storage-cloudinary";
import { v2 as cloudinary } from "cloudinary";

// Configure Cloudinary
cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
});

// Allowed MIME types
const ALLOWED_MIMES = [
    "image/jpeg",
    "image/png",
    "image/webp",
    "image/gif",
    "application/pdf",
];

// Cloudinary storage
const storage = new CloudinaryStorage({
    cloudinary,
    params: async (req, file) => {
        const cleanName = file.originalname.replace(/\s+/g, "_");
        const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);

        return {
            folder: "uploads",
            public_id: `${uniqueSuffix}_${cleanName.replace(/\.[^/.]+$/, "")}`,
            resource_type: "auto", // Supports images + PDFs
        };
    },
});

// File filter
const fileFilter = (req, file, cb) => {
    if (ALLOWED_MIMES.includes(file.mimetype)) {
        cb(null, true);
    } else {
        cb(
            new Error(
                `File type ${file.mimetype} is not allowed. Allowed: ${ALLOWED_MIMES.join(", ")}`
            ),
            false
        );
    }
};

// Multer instance
const upload = multer({
    storage,
    limits: {
        fileSize: 10 * 1024 * 1024, // 10 MB
    },
    fileFilter,
});

export default upload;