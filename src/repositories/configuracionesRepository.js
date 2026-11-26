import { storageDriver } from "../config/database.js";
import json from "./json/configuracionesRepository.js";
import postgres from "./postgres/configuracionesRepository.js";
export default storageDriver === "postgres" ? postgres : json;
