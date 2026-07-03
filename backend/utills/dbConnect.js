import mongoose from "mongoose";
const dbConnect = async () => {
  try {
    if (!process.env.MONGO_URI) {
      throw new Error("MONGO_URL environment variable is not set");
    }

    await mongoose.connect(process.env.MONGO_URI);

    console.log("MongoDB connected");


  } catch (error) {
    console.error("Failed to connect MongoDB :", error);

  }
};
export default dbConnect