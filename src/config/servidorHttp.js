// Limitar conexiones lentas sin exigir HTTPS al desarrollo local.
export function configurarServidorHttp(server) {
  server.headersTimeout = 10000;
  server.requestTimeout = 15000;
  server.keepAliveTimeout = 5000;
  server.maxRequestsPerSocket = 100;
}
