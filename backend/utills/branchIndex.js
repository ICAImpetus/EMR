
import { getBranchModel, getConnection, getMasterConnection, MasterConn } from "./tenantDbManager.js";

const HospitalModel = getMasterConnection(MasterConn)
/**
 * BranchIndex — In-memory Map<branchId, hospitalId>
 *
 * Avoids the O(n) brute-force scan of all tenant DBs when resolving
 * a branchId → hospitalId mapping. Populated lazily on first miss
 * or eagerly via buildIndex() at startup.
 */
const branchMap = new Map();

/**
 * Register a branch → hospital mapping.
 * Called after branch creation.
 */
export function registerBranch(branchId, hospitalId) {
    if (branchId && hospitalId) {
        branchMap.set(branchId.toString(), hospitalId.toString());
    }
}

/**
 * O(1) lookup: branchId → hospitalId.
 * Returns null if not found in the index.
 */
export function lookupHospital(branchId) {
    if (!branchId) return null;
    return branchMap.get(branchId.toString()) || null;
}

/**
 * Remove a branch from the index.
 * Called after branch deletion.
 */
export function removeBranch(branchId) {
    if (branchId) {
        branchMap.delete(branchId.toString());
    }
}

/**
 * Full index rebuild — iterates all hospitals and their tenant DBs
 * to populate the branchId → hospitalId mapping.
 * Called once at server startup.
 */
export async function buildIndex() {
    try {
        const hospitals = await HospitalModel.find({ isDeleted: false }).select("_id").lean();
        let total = 0;

        for (const h of hospitals) {
            try {
                const hospital = await HospitalModel.findById(h._id)?.select("tenantDbName")?.lean()
                const conn = await getConnection(hospital?.tenantDbName);
                const BranchModel = getBranchModel(conn)
                const branches = await BranchModel.find({ isDeleted: false }).select("_id").lean();
                for (const b of branches) {
                    branchMap.set(b._id.toString(), h._id.toString());
                    total++;
                }
            } catch (e) {
                // Skip hospitals whose tenant DB is not yet provisioned
                continue;
            }
        }

        console.log(`[BranchIndex] Built index with ${total} branch mappings`);
    } catch (error) {
        console.error("[BranchIndex] Failed to build index:", error.message);
    }
}

/**
 * Lazy fallback: if branchId is not in index, scan all hospitals once,
 * populate index, and return the hospitalId.
 */
export async function lookupHospitalWithFallback(branchId) {
    if (!branchId) return null;
    const branchIdStr = branchId.toString();

    // Fast path
    const cached = branchMap.get(branchIdStr);
    if (cached) return cached;

    // Slow path: scan all hospitals
    const hospitals = await HospitalModel.find({ isDeleted: false }).select("_id").lean();
    for (const h of hospitals) {
        try {
            const tenant = await getTenantConnection(h._id);
            const found = await tenant.models.Branch.exists({ _id: branchId });
            if (found) {
                const hospitalIdStr = h._id.toString();
                branchMap.set(branchIdStr, hospitalIdStr);
                return hospitalIdStr;
            }
        } catch (e) { continue; }
    }

    return null;
}
