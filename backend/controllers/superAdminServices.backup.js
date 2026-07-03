import bcrypt from 'bcryptjs'
import { generateToken } from "../utills/jwtToken.js";
import HospitalModel from '../models/masterdb/hospital.js';

import UserModel from '../models/masterdb/userModel.js';
import { updateHospital } from './commonServices.js';
import { createAuditLog } from './auditLogServices.js';
import { getTenantConnection } from '../utills/tenantDbManager.js';

export const signupSuperAdmin = async (req, res) => {
    try {
        const { name, contact, email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({ message: "Email and password are required" });
        }

        const existingUser = await UserModel.findOne({ email });
        if (existingUser) {
            return res.status(400).json({ message: "Email already registered" });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        const newUser = await UserModel.create({
            name,
            email,
            contact,
            password: hashedPassword,
            role: 'superadmin',
            status: true
        });

        const token = generateToken(newUser);

        return res.status(201).json({
            message: "Signup Successful",
            token,
            data: newUser?._id
        });
    } catch (error) {
        console.log("Error in signup:", error);
        return res.status(500).json({ message: "Internal Server Error" });
    }
};


export const login = async (req, res) => {
    try {
        const { email, password } = req.body;
        console.log(req.body);

        if (!email || !password) {
            return res.status(400).json({ message: "Email and password are required" });
        }

        const user = await UserModel.findOne({ email });
        if (!user) {
            return res.status(404).json({ message: "User not found" });
        }
        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) {
            return res.status(401).json({ message: "Invalid credentials" });
        }

        const token = generateToken(user);

        return res.status(200).json({
            message: "Login Successful",
            token,
            user: {
                id: user._id,
                email: user.email,
                name: user.name,
            },
        });
    } catch (error) {
        console.log("Error in login:", error);
        return res.status(500).json({ message: "Internal Server Error" });
    }
};

export const getProfile = async (req, res) => {
    try {
        const user = req.user;
        const profile = await UserModel.findById(user.id).lean();
        if (!profile) return res.status(404).json({ message: "User not found" });

        // Resolve HospitalID (Hybrid)
        let hospitalId = profile.hospitalId || profile.hospital;
        if (!hospitalId && profile.role !== 'superadmin') {
            const h = await HospitalModel.findOne({
                $or: [{ staff: profile._id }, { admins: profile._id }],
                isDeleted: false
            }).select('_id');
            if (h) hospitalId = h._id;
        }

        // Fetch Tenant Profile if applicable
        let tenantProfile = null;
        if (hospitalId && ['doctor', 'personalAssistant', 'medicalDirector'].includes(profile.role)) {
            try {
                const tenant = await getTenantConnection(hospitalId);
                if (profile.role === 'doctor') {
                    tenantProfile = await tenant.models.DoctorProfile.findOne({ userId: profile._id }).lean();
                } else if (profile.role === 'personalAssistant') {
                    tenantProfile = await tenant.models.AssistantProfile.findOne({ userId: profile._id }).lean();
                } else if (profile.role === 'medicalDirector') {
                    tenantProfile = await tenant.models.MedicalDirectorProfile.findOne({ userId: profile._id }).lean();
                }
            } catch (err) {
                console.error("Profile lookup error:", err.message);
            }
        }

        return res.status(200).json({ 
            message: "Success", 
            data: {
                ...profile,
                hospitalId,
                profile: tenantProfile
            }
        });
    } catch (error) {
        console.error("Error in getProfile:", error);
        return res.status(500).json({ message: "Internal Server Error" });
    }
}

export const editProfile = async (req, res) => {
    try {
        const user = req.user;
        const { name, email, contact, oldPassword, newPassword, ...profileData } = req.body;

        const masterUser = await UserModel.findById(user.id);
        if (!masterUser) return res.status(404).json({ message: "User not found" });

        if (name) masterUser.name = name;
        if (email) masterUser.email = email;
        if (contact) masterUser.contact = contact;
        if (newPassword) {
            masterUser.password = await bcrypt.hash(newPassword, 10);
        }
        await masterUser.save();

        // Resolve HospitalID
        const h = await HospitalModel.findOne({ 
            $or: [{ staff: masterUser._id }, { admins: masterUser._id }],
            isDeleted: false 
        }).select('_id');
        const hospitalId = masterUser.hospitalId || masterUser.hospital || h?._id;

        if (hospitalId && ['doctor', 'personalAssistant', 'medicalDirector'].includes(masterUser.role)) {
            const tenant = await getTenantConnection(hospitalId);
            let ProfileModel;
            if (masterUser.role === 'doctor') ProfileModel = tenant.models.DoctorProfile;
            else if (masterUser.role === 'personalAssistant') ProfileModel = tenant.models.AssistantProfile;
            else if (masterUser.role === 'medicalDirector') ProfileModel = tenant.models.MedicalDirectorProfile;

            if (ProfileModel) {
                await ProfileModel.findOneAndUpdate(
                    { userId: masterUser._id },
                    { $set: { ...profileData, name: masterUser.name, contact: masterUser.contact } },
                    { upsert: true }
                );
            }
        }

        return res.status(200).json({ message: "Profile updated successfully" });
    } catch (error) {
        console.error("Error in editProfile:", error);
        return res.status(500).json({ message: "Internal Server Error" });
    }
}

export const getAllHospitals = async (req, res) => {
    try {
        const hospitals = await HospitalModel.find({ isDeleted: false });
        return res.status(200).json({ status: 200, message: "Success", data: hospitals });
    } catch (error) {
        return res.status(500).json({ message: "Internal Server Error" });
    }
}

export const addAdmin = async (req, res) => {
    try {
        const { name, email, contact, password, creationfor, experience, role, branchId } = req.body;

        if (!email || !password) return res.status(400).json({ message: 'Email and Password are required' });

        const checkAdmin = await UserModel.findOne({ email: email, isDeleted: false });
        if (checkAdmin) return res.status(400).json({ message: 'Email already exists' });

        const hashedPassword = await bcrypt.hash(password, 10);

        const hospitalIds = Array.isArray(creationfor) ? creationfor : [creationfor];
        const targetHospitalId = hospitalIds[0];
        const targetBranchId = branchId || targetHospitalId;

        const newAdmin = await UserModel.create({
            role: role || 'admin',
            name,
            email,
            contact,
            password: hashedPassword,
            experience: Number(experience) || 0,
            hospitalId: targetHospitalId,
            branchId: targetBranchId,
            status: true
        });

        // 2. Link to Hospital(s) (Redundancy for security)
        const isStaff = ['doctor', 'personalAssistant'].includes(newAdmin.role);
        const updateField = isStaff ? 'staff' : 'admins';

        await HospitalModel.updateMany(
            { _id: { $in: hospitalIds } },
            { $addToSet: { [updateField]: newAdmin._id } }
        );

        // 3. Create Tenant Profile if applicable (Medical Director)
        if (role === 'medicalDirector' && targetHospitalId) {
            try {
                const tenant = await getTenantConnection(targetHospitalId);
                await tenant.models.MedicalDirectorProfile.create({
                    userId: newAdmin._id,
                    name: newAdmin.name,
                    contact: newAdmin.contact,
                    experience: experience || "0"
                });
            } catch (err) {
                console.error("[AddAdmin] Profile sync error:", err.message);
            }
        }

        await createAuditLog({
            action: 'USER_CREATED',
            performedBy: req.user.id,
            targetUser: newAdmin._id,
            details: `Created ${newAdmin.role}: ${newAdmin.name}`,
            hospitalId: targetHospitalId,
        });

        return res.status(200).json({
            message: `New ${role || 'Admin'} added successfully`,
            status: 200,
            adminId: newAdmin._id
        });

    } catch (error) {
        console.error("Error in addAdmin:", error);
        return res.status(500).json({ message: "Internal Server Error" });
    }
}


export const updateAdmin = async (req, res) => {
    try {
        const id = req.query.id;
        if (!id) return res.status(400).json({ message: "User ID is required" });

        const { name, email, password, contact, creationfor, branchId } = req.body;
        
        const updatedData = {};
        if (name) updatedData.name = name;
        if (email) updatedData.email = email;
        if (contact) updatedData.contact = contact;
        if (password) updatedData.password = await bcrypt.hash(password, 10);
        
        if (creationfor) {
            const hospitalIds = Array.isArray(creationfor) ? creationfor : [creationfor];
            updatedData.hospitalId = hospitalIds[0];
            updatedData.branchId = branchId || hospitalIds[0];
        }

        const updatedUser = await UserModel.findOneAndUpdate({ _id: id }, { $set: updatedData }, { new: true });
        if (!updatedUser) return res.status(404).json({ message: "User not found" });

        // 2. Resolve Hospital Linkage
        if (creationfor) {
            const hospitalIds = Array.isArray(creationfor) ? creationfor : [creationfor];
            const isStaff = ['doctor', 'personalAssistant'].includes(updatedUser.role);
            const updateField = isStaff ? 'staff' : 'admins';

            await HospitalModel.updateMany({}, { $pull: { [updateField]: updatedUser._id } });
            await HospitalModel.updateMany({ _id: { $in: hospitalIds } }, { $addToSet: { [updateField]: updatedUser._id } });
        }

        // 3. Sync Tenant Profile
        const currentHosId = updatedUser.hospitalId;
        if (currentHosId && ['doctor', 'personalAssistant', 'medicalDirector'].includes(updatedUser.role)) {
            try {
                const tenant = await getTenantConnection(currentHosId);
                let ProfileModel;
                if (updatedUser.role === 'doctor') ProfileModel = tenant.models.DoctorProfile;
                else if (updatedUser.role === 'personalAssistant') ProfileModel = tenant.models.AssistantProfile;
                else if (updatedUser.role === 'medicalDirector') ProfileModel = tenant.models.MedicalDirectorProfile;

                if (ProfileModel) {
                    const profileUpdate = {
                        name: updatedUser.name,
                        contact: updatedUser.contact,
                        experience: req.body.experience,
                        qualification: req.body.qualification,
                        gender: req.body.gender,
                        appointmentFees: req.body.appointmentFees,
                        ...(updatedUser.role === 'doctor' ? (req.body.doctorObject || {}) : (req.body.paObject || {}))
                    };
                    await ProfileModel.findOneAndUpdate({ userId: updatedUser._id }, { $set: profileUpdate }, { upsert: true });
                }
            } catch (err) {
                console.error("[UpdateProfile] Tenant Sync Error:", err.message);
            }
        }

        return res.status(200).json({ message: "User updated successfully", data: updatedUser });

    } catch (error) {
        console.error("Update User Error:", error);
        return res.status(500).json({ message: "Internal Server Error" });
    }
};

export const updateStatus = async (req, res) => {
    try {
        const id = req.query.id;
        let status = req.query.status;

        if (!id) return res.status(400).json({ message: "user ID is required" });

        const user = await UserModel.findByIdAndUpdate(id, { $set: { status: status } }, { new: true });
        if (!user) return res.status(404).json({ message: "user not found" });

        return res.status(200).json({ message: "user updated successfully", data: user });
    } catch (error) {
        return res.status(500).json({ message: "Internal Server Error" });

    }
}

export const deleteAdmin = async (req, res) => {
    try {
        const id = req.query.id
        const adminDelete = await UserModel.findByIdAndUpdate(id, { isDeleted: true }, { new: true })
        if (!adminDelete) return res.status(404).json({ message: "user not found" });

        // Remove from hospitals
        await HospitalModel.updateMany({}, { $pull: { staff: id, admins: id } });

        return res.status(200).json({ message: "user deleted successfully" });
    } catch (error) {
        return res.status(500).json({ message: "Internal Server Error" });

    }
}