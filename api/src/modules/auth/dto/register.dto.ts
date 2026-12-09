import { z } from "zod";
import {
  latitudeDto,
  longitudeDto,
  refineCoordinatePair,
} from "../../../lib/coordinates.js";

const addressRefDto = z.object({
  code: z.string().trim().max(40).default(""),
  name: z.string().trim().min(1, "Address name is required").max(160),
});

const addressPartsDto = z.object({
  street: z.string().trim().min(1, "Street is required").max(220),
  purok: z.string().trim().min(1, "Purok is required").max(120),
  barangay: addressRefDto,
  city: addressRefDto,
  province: addressRefDto,
  region: addressRefDto,
});

export const registerDto = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "Name is required")
      .max(120),
    ownerName: z
      .string()
      .trim()
      .min(1, "Owner's full name cannot be empty")
      .max(120)
      .optional(),
    email: z
      .string()
      .trim()
      .email("A valid email is required")
      .max(255)
      .toLowerCase(),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .max(128),
    contactNumber: z.string().trim().max(40).optional(),
    address: z.string().trim().max(500).optional(),
    addressParts: addressPartsDto,
    latitude: latitudeDto.optional(),
    longitude: longitudeDto.optional(),
    avatar: z
      .string()
      .trim()
      .max(7_000_000, "Avatar image is too large")
      .refine(
        (value) => value.startsWith("data:image/") || /^https?:\/\//.test(value),
        "Avatar must be a valid image URL",
      )
      .optional(),
    role: z.enum(["AGENT", "BRANCH"], {
      errorMap: () => ({ message: "Role must be AGENT or BRANCH" }),
    }),
  })
  .superRefine((data, ctx) => {
    if (data.role === "BRANCH" && !data.ownerName) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["ownerName"],
        message: "Owner's full name is required for branch accounts",
      });
    }
    refineCoordinatePair(data, ctx);
  });

export type RegisterDto = z.infer<typeof registerDto>;
