import express from "express";

import { protect } from "../../middlewares/auth.middleware.js";
import { requireRole } from "../../middlewares/role.middleware.js";
import { createCommunityController, 
    getListingsController, 
    getPendingLandlordsController, 
    getPendingReports, 
    reviewLandlord,
reviewListingController } from "./admin.controller.js";

const router = express.Router();

router.post("/communities", protect, requireRole("admin"), createCommunityController);
router.get("/landlords/pending",protect, requireRole("admin"),  getPendingLandlordsController);
router.patch("/landlords/:landlordId/review", protect, requireRole("admin"), reviewLandlord);
router.get("reports", protect, requireRole("admin"), getPendingReports);
router.patch("listings/:listingId/review", protect, requireRole("admin"), reviewListingController);
router.get("listings", protect, requireRole("admin"), getListingsController);

export default router;
