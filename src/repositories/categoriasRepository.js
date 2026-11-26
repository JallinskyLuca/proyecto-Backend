import { storageDriver } from "../config/database.js";
import json from "./json/categoriasRepository.js";
import postgres from "./postgres/categoriasRepository.js";
export default storageDriver === "postgres" ? postgres : json;
