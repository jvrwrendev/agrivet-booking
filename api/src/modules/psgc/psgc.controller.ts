import { asyncHandler } from "../../lib/async-handler.js";
import { sendSuccess } from "../../lib/api-response.js";
import type { Request } from "express";
import * as psgc from "./psgc.service.js";

type CodeRequest = Request<{ code: string }>;

export const getRegionsController = asyncHandler(async (_req, res) => {
  return sendSuccess(res, await psgc.getRegions());
});

export const getProvincesController = asyncHandler(async (req: CodeRequest, res) => {
  return sendSuccess(res, await psgc.getProvinces(req.params.code));
});

export const getCitiesInRegionController = asyncHandler(async (req: CodeRequest, res) => {
  return sendSuccess(res, await psgc.getCitiesInRegion(req.params.code));
});

export const getCitiesController = asyncHandler(async (req: CodeRequest, res) => {
  return sendSuccess(res, await psgc.getCities(req.params.code));
});

export const getMunicipalitiesController = asyncHandler(async (req: CodeRequest, res) => {
  return sendSuccess(res, await psgc.getMunicipalities(req.params.code));
});

export const getBarangaysController = asyncHandler(async (req: CodeRequest, res) => {
  return sendSuccess(res, await psgc.getBarangays(req.params.code));
});
