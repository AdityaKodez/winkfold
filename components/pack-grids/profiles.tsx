"use client";

import { PROFILES_ART } from "@/packages/avatars/dist/seasons/profiles.js";
import { createPackGrid } from "./create-pack-grid";
import "@winkfold/avatars/styles/profiles.css";

export default createPackGrid(PROFILES_ART);
