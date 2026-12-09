import { z } from "zod";
import {
  latitudeDto,
  longitudeDto,
  refineCoordinatePair,
} from "../../../lib/coordinates.js";

const addressRefDto = z.object({
  code: z.string().trim().max(40).default(""),
  name: z.string().trim().max(160).default(""),
});

const addressPartsDto = z.object({
  street: z.string().trim().max(220).default(""),
  purok: z.string().trim().max(120).default(""),
  barangay: addressRefDto,
  city: addressRefDto,
  province: addressRefDto,
  region: addressRefDto,
});

export const updateProfileDto = z
  .object({
    name: z.string().trim().min(1, "Name is required").max(120).optional(),
    email: z
      .string()
      .trim()
      .email("A valid email is required")
      .max(255)
      .toLowerCase()
      .optional(),
    contactNumber: z.string().trim().max(40).nullable().optional(),
    address: z.string().trim().max(500).nullable().optional(),
    addressParts: addressPartsDto.nullable().optional(),
    latitude: latitudeDto.nullable().optional(),
    longitude: longitudeDto.nullable().optional(),
    avatar: z
      .string()
      .trim()
      .max(7_000_000, "Avatar image is too large")
      .refine(
        (value) => value.startsWith("data:image/") || /^https?:\/\//.test(value),
        "Avatar must be a valid image URL",
      )
      .nullable()
      .optional(),
  })
  .refine(
    (dto) =>
      dto.name !== undefined ||
      dto.email !== undefined ||
      dto.contactNumber !== undefined ||
      dto.address !== undefined ||
      dto.addressParts !== undefined ||
      dto.latitude !== undefined ||
      dto.longitude !== undefined ||
      dto.avatar !== undefined,
    { message: "At least one field is required" },
  )
  .superRefine(refineCoordinatePair);

export type UpdateProfileDto = z.infer<typeof updateProfileDto>;