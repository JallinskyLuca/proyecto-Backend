import { storageDriver } from "../config/database.js";
import json from "./json/productosRepository.js";
import postgres from "./postgres/productosRepository.js";
export default storageDriver === "postgres" ? postgres : json;
