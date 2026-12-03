import Joi from "joi";

export const createCommunitySchema = Joi.object({
  state: Joi.string().required(),
  LGA: Joi.string().required(),
  name: Joi.string().min(2).max(255).required(),
  rules: Joi.string().allow("").optional(),
});

export const landlordReviewSchema = Joi.object({
  decision: Joi.string().valid("verified", "rejected").required(),
  rejectionReason: Joi.string().max(500).when("decision", {
    is: "rejected",
    then: Joi.required(),
    otherwise: Joi.forbidden(),
  }),
});


export const listingReviewSchema = Joi.object({
  decision: Joi.string().valid("active", "rejected", "suspended", "archived").required(),
  reason: Joi.string().min(5).max(500).when("decision", {
    is: Joi.valid("rejected", "suspended", "archived"),
    then: Joi.required(),
    otherwise: Joi.forbidden(),
  }),
});

export const listingStatusQuerySchema = Joi.object({
  status: Joi.string()
    .valid("pending_review", "active", "rejected", "suspended", "rented", "archived")
    .default("pending_review"),
});


