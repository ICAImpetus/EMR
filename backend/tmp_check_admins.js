
import mongoose from "mongoose";
import dotenv from "dotenv";
import UserModel from "./models/masterdb/userModel.js";
import HospitalModel from "./models/masterdb/hospital.js";

dotenv.config();

async function checkAdmins() {
    try {
        await mongoose.connect(process.env.MONGO_URI);
        console.log("Connected to MongoDB");

        const admins = await UserModel.find({ role: 'admin' });
        console.log(`Found ${admins.length} admins.`);

        for (const admin of admins) {
            console.log(`Admin: ${admin.name} (${admin.email})`);
            console.log(` - hospitalId in User: ${admin.hospitalId}`);
            console.log(` - hospitalIds in User: ${admin.hospitalIds}`);

            const hospitals = await HospitalModel.find({ adminId: admin._id });
            console.log(` - Managed Hospitals (by adminId field): ${hospitals.map(h => h.name).join(", ") || "None"}`);

            const hospitalsInAdmins = await HospitalModel.find({ admins: admin._id });
             console.log(` - Managed Hospitals (by admins array): ${hospitalsInAdmins.map(h => h.name).join(", ") || "None"}`);
        }

        mongoose.connection.close();
    } catch (err) {
        console.error(err);
    }
}

checkAdmins();
