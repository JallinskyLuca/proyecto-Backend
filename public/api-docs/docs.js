"use strict";
window.addEventListener("DOMContentLoaded", () => {
    SwaggerUIBundle({
        url: "/api/openapi.json",
        dom_id: "#swagger-ui",
        deepLinking: true,
        docExpansion: "list",
        displayRequestDuration: true,
        defaultModelsExpandDepth: -1,
        validatorUrl: null,
        persistAuthorization: false,
        queryConfigEnabled: false,
        supportedSubmitMethods: ["get", "post", "put", "patch", "delete"],
        presets: [SwaggerUIBundle.presets.apis],
    });
});
