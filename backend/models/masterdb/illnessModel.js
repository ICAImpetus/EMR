import mongoose from "mongoose";


export const illnessSchema = new mongoose.Schema({
    illnessName: {
        type: String
    },
    symptoms: [
        {
            type: String
        }
    ]
}, { timestamps: true, versionKey: false });

// const IllnessModel = mongoose.model("illness", illnessSchema);

// export default IllnessModel;

