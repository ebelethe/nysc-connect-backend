
import {
  createListing, findListingById, findListingsByLandlordId, searchListings,
  findNearbyListings, updateListing, updateListingStatus, softDeleteListing,
  findListingsByStatus, addListingPhoto, getListingPhotos, countListingPhotos,
  deleteListingPhoto,
} from "./listing.model.js";
import { findLandlordByUserId } from "../landlord/landlord.model.js";
import { findCorpsMemberByUserId } from "../corpsMember/corpsMember.model.js";
import { createReport } from "../admin/admin.model.js";
import { geocodeAddress } from "../../utils/geocode.js";

const MAX_PHOTOS = 5;
const MIN_PRICE = 1000;
const MATERIAL_FIELDS = ["price", "address", "LGA", "roomType"];

const getVerifiedLandlord = async (userId) => {
  const landlord = await findLandlordByUserId(userId);
  if (!landlord) throw new Error("Landlord profile not found");
  if (landlord.idVerificationStatus !== "verified") {
    throw new Error("Your identity must be verified by an admin before you can add or manage properties");
  }
  return landlord;
};

const getOwnedListing = async (landlordId, listingId) => {
  const listing = await findListingById(listingId);
  if (!listing || listing.landlordId !== landlordId) throw new Error("Listing not found");
  return listing;
};

const assertSubmittable = (fields, photoCount) => {
  if (!fields.description) throw new Error("Description is required before submitting for review");
  if (photoCount < 1) throw new Error("At least one photo is required before submitting for review");
};

const withPhotos = async (listingId) => {
  const listing = await findListingById(listingId);
  const photos = await getListingPhotos(listingId);
  return { ...listing, photos: photos.map((p) => ({ id: p.id, url: p.photoUrl })) };
};

const changed = (key, a, b) =>
  key === "price" ? Number(a) !== Number(b) : String(a ?? "").trim() !== String(b ?? "").trim();

// ===== Landlord =====
export const createListingAction = async ({ userId, data, photoUrls = [], submit }) => {
  const landlord = await getVerifiedLandlord(userId);
  if (photoUrls.length > MAX_PHOTOS) throw new Error("Maximum 5 photos allowed");
  if (Number(data.price) < MIN_PRICE) throw new Error("Price must be at least ₦1,000");
  if (submit) assertSubmittable(data, photoUrls.length);

  const coords = await geocodeAddress({ address: data.address, LGA: data.LGA });

  const listingId = await createListing({
    landlordId: landlord.id,
    price: data.price,
    LGA: data.LGA,
    address: data.address,
    roomType: data.roomType,
    description: data.description ?? null,
    amenities: data.amenities ?? null,
    status: submit ? "pending_review" : "draft",
    latitude: coords?.latitude,
    longitude: coords?.longitude,
  });
  for (const url of photoUrls) await addListingPhoto(listingId, url);

  return {
    success: true,
    message: submit ? "Listing submitted for admin review" : "Draft saved",
    data: await withPhotos(listingId),
  };
};

export const updateListingAction = async ({ userId, listingId, data = {}, newPhotoUrls = [], submit }) => {
  const landlord = await getVerifiedLandlord(userId);
  const listing = await getOwnedListing(landlord.id, listingId);

  if (["suspended", "archived"].includes(listing.status)) {
    throw new Error("This listing can't be edited right now");
  }

  const photoCount = await countListingPhotos(listingId);
  if (photoCount + newPhotoUrls.length > MAX_PHOTOS) throw new Error("Maximum 5 photos allowed");

  const merged = {
    price: listing.price, LGA: listing.LGA, address: listing.address, roomType: listing.roomType,
    description: listing.description, amenities: listing.amenities, ...data,
  };
  if (Number(merged.price) < MIN_PRICE) throw new Error("Price must be at least ₦1,000");

  const materialChanged = MATERIAL_FIELDS.some((k) => data[k] !== undefined && changed(k, data[k], listing[k]));

  let coords = { latitude: listing.latitude, longitude: listing.longitude };
  if (changed("address", merged.address, listing.address) || changed("LGA", merged.LGA, listing.LGA)) {
    const g = await geocodeAddress({ address: merged.address, LGA: merged.LGA });
    coords = g ?? { latitude: null, longitude: null };
  }

  let newStatus = listing.status;
  if ((listing.status === "draft" || listing.status === "rejected") && submit) newStatus = "pending_review";
  else if (listing.status === "active" && materialChanged) newStatus = "pending_review";

  if (newStatus === "pending_review" && listing.status !== "pending_review") {
    assertSubmittable(merged, photoCount + newPhotoUrls.length);
  }

  await updateListing(listingId, { ...merged, ...coords });
  for (const url of newPhotoUrls) await addListingPhoto(listingId, url);
  if (newStatus !== listing.status) await updateListingStatus(listingId, newStatus);

  let message = "Listing updated";
  if (newStatus === "pending_review" && listing.status === "active") {
    message = "Your changes need admin review. The listing is hidden until it is approved again";
  } else if (newStatus === "pending_review") {
    message = "Listing submitted for admin review";
  }
  return { success: true, message, data: await withPhotos(listingId) };
};

export const removePhotoAction = async ({ userId, listingId, photoId }) => {
  const landlord = await getVerifiedLandlord(userId);
  await getOwnedListing(landlord.id, listingId);

  const photos = await getListingPhotos(listingId);
  if (!photos.some((p) => p.id === Number(photoId))) throw new Error("Photo not found");
  if (photos.length <= 1) throw new Error("A listing must keep at least one photo");

  await deleteListingPhoto(photoId);
  return { success: true, message: "Photo removed" };
};

export const deleteListingAction = async ({ userId, listingId }) => {
  const landlord = await getVerifiedLandlord(userId);
  await getOwnedListing(landlord.id, listingId);
  await softDeleteListing(listingId);
  return { success: true, message: "Listing deleted" };
};

export const setRentedAction = async ({ userId, listingId, rented }) => {
  const landlord = await getVerifiedLandlord(userId);
  const listing = await getOwnedListing(landlord.id, listingId);

  if (rented && listing.status !== "active") throw new Error("Only an active listing can be marked as rented");
  if (!rented && listing.status !== "rented") throw new Error("This listing is not marked as rented");

  await updateListingStatus(listingId, rented ? "rented" : "active");
  return { success: true, message: rented ? "Listing marked as rented" : "Listing is active again" };
};

export const listMyListings = async (userId) => {
  const landlord = await findLandlordByUserId(userId);
  if (!landlord) throw new Error("Landlord profile not found");
  return findListingsByLandlordId(landlord.id);
};

// ===== Anyone logged in =====
export const getListingDetail = async ({ listingId, userId, role }) => {
  const listing = await findListingById(listingId);
  if (!listing) throw new Error("Listing not found");

  let canSee = listing.status === "active" || role === "admin";
  if (!canSee && role === "landlord") {
    const landlord = await findLandlordByUserId(userId);
    canSee = !!landlord && landlord.id === listing.landlordId;
  }
  if (!canSee) throw new Error("Listing not found");

  return withPhotos(listingId);
};

export const searchListingsAction = async (filters) => searchListings(filters);
export const nearbyListingsAction = async ({ lat, lng, radiusKm }) => findNearbyListings({ lat, lng, radiusKm });

// ===== Corps member =====
export const reportListingAction = async ({ userId, listingId, reason }) => {
  const corpsMember = await findCorpsMemberByUserId(userId);
  const listing = await findListingById(listingId);
  if (!listing || listing.status !== "active") throw new Error("Listing not found");

  await createReport({ reporterId: corpsMember.id, targetType: "listing", targetId: listingId, reason, messageSnapshot: null });
  await updateListingStatus(listingId, "suspended", "Suspended automatically pending review of a report");

  return { success: true, message: "Your report has been received and the listing is under review" };
};

