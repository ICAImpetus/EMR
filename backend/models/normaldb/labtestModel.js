import mongoose from "mongoose";
export const labtestSchema = new mongoose.Schema(
  {
    key: "string",
    test: "string",
    disease: ["string"],
    confidence: "number"
  }

  , { timestamps: true, versionKey: false });

// const LabtestModel = mongoose.model("labtest", labtestSchema);

// export default LabtestModel;
