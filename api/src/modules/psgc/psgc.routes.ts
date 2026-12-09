import { Router } from "express";
import { validateParams } from "../../middleware/validation.middleware.js";
import { psgcCodeParamsDto } from "./dto/index.js";
import {
  getBarangaysController,
  getCitiesController,
  getCitiesInRegionController,
  getMunicipalitiesController,
  getProvincesController,
  getRegionsController,
} from "./psgc.controller.js";

export const psgcRouter = Router();

psgcRouter.get("/regions", getRegionsController);
psgcRouter.get("/regions/:code/provinces", validateParams(psgcCodeParamsDto), getProvincesController);
psgcRouter.get("/regions/:code/cities", validateParams(psgcCodeParamsDto), getCitiesInRegionController);
psgcRouter.get("/provinces/:code/cities", validateParams(psgcCodeParamsDto), getCitiesController);
psgcRouter.get("/provinces/:code/municipalities", validateParams(psgcCodeParamsDto), getMunicipalitiesController);
psgcRouter.get("/cities/:code/barangays", validateParams(psgcCodeParamsDto), getBarangaysController);
psgcRouter.get("/municipalities/:code/barangays", validateParams(psgcCodeParamsDto), getBarangaysController);
