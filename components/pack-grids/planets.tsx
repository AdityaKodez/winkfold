"use client";

import { PLANETS_ART } from "@/packages/avatars/dist/generated/planets-art.js";
import { createPackGrid } from "./create-pack-grid";
import "@winkfold/avatars/styles/planets.css";

export default createPackGrid(PLANETS_ART);
