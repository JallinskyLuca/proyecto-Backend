import { storageDriver } from "../config/database.js";
import json from "./json/usuariosRepository.js";
import postgres from "./postgres/usuariosRepository.js";
export default storageDriver === "postgres" ? postgres : json;
