import { findCommunityByStateLGA, createCommunity } from "../community/community.model.js";
import { getPendingLandlords, findLandlordById, updateVerificationStatus } from "../landlord/landlord.model.js";
import { getReports, createAuditLog } from "./admin.model.js";
import { findListingById, updateListingStatus, findListingsByStatus } from "../listing/listing.model.js";


// Admin creates a new state/LGA community
export const createCommunityAction = async ({ state, LGA, name, rules }) => {
  const existing = await findCommunityByStateLGA(state, LGA);
  if (existing) {
    throw new Error("A community already exists for this state and LGA");
  }

  const communityId = await createCommunity({ state, LGA, name, rules });
  return { success: true, message: "Community created", data: { communityId } };
};

// landlord pending verifacation by admin
export const listPendingLandlords = async () => {
  return getPendingLandlords();
};

export const reviewLandlordVerification = async ({ landlordId, decision, rejectionReason }) => {
  const landlord = await findLandlordById(landlordId);
  if (!landlord) throw new Error("Landlord not found");

  await updateVerificationStatus(landlordId, decision, rejectionReason || null);
  return { success: true, message: `Landlord identity verification ${decision}` };
};

export const listPendingReports = async (targetType) => {
  return getReports("pending", targetType);
};


const ADMIN_RULES = {
  active: ["pending_review", "suspended"],
  rejected: ["pending_review"],
  suspended: ["active", "pending_review"],
  archived: ["pending_review", "active", "rejected", "suspended", "rented"],
};
const REASON_REQUIRED = ["rejected", "suspended", "archived"];

export const reviewListingAction = async ({ adminUserId, listingId, decision, reason }) => {
  const listing = await findListingById(listingId);
  if (!listing) throw new Error("Listing not found");

  if (!ADMIN_RULES[decision].includes(listing.status)) {
    throw new Error(`A ${listing.status} listing can't be changed to ${decision}`);
  }
  if (REASON_REQUIRED.includes(decision) && !reason) throw new Error("A reason is required for this action");

  await updateListingStatus(listingId, decision, reason || null);
  await createAuditLog({
    adminUserId, actionType: `listing_${decision}`, targetType: "listing", targetId: listingId,
    previousStatus: listing.status, newStatus: decision, reason,
  });

  return { success: true, message: `Listing ${decision}` };
};

export const listListingsByStatus = async (status) => findListingsByStatus(status);

