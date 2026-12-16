import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";

// Directorio exclusivo para las compilaciones locales.
const path = "dist-local/.htaccess";

const original = readFileSync(path, "utf8");
const source = readFileSync("public/.htaccess", "utf8");
const html = readFileSync("dist-local/index.html", "utf8");

const productionConnection = "connect-src 'self' https://app.secnode.cl;";

const localConnection = "connect-src 'self' http://127.0.0.1:8081;";

const localEndpoint = "http://127.0.0.1:8081/api/v1/contact";

// Garantiza que la compilación conserva inicialmente
// la configuración HTTP original del proyecto.
assert.equal(
  original,
  source,
  "La configuración generada no coincide con public/.htaccess.",
);

// Impide configurar como local una compilación que
// accidentalmente esté utilizando la API de producción.
assert.ok(
  html.includes(`data-api-url="${localEndpoint}"`),
  "La compilación no está utilizando la API local.",
);

// Comprueba que la política CSP obligatoria sigue presente.
assert.equal(
  original.split('Header always set Content-Security-Policy "').length,
  2,
  "Debe existir exactamente una política CSP obligatoria.",
);

// Comprueba que la directiva productiva aparece una sola vez.
assert.equal(
  original.split(productionConnection).length,
  2,
  "No se encontró una única directiva connect-src productiva.",
);

// Sustituye exclusivamente el origen de la API.
// Las demás restricciones de seguridad permanecen intactas.
const updated = original.replace(productionConnection, localConnection);

// Verifica que no se conserve la conexión productiva.
assert.ok(
  !updated.includes(productionConnection),
  "La política local conserva la conexión productiva.",
);

// Modifica exclusivamente la compilación local.
writeFileSync(path, updated, "utf8");

console.log("OK: CSP Enforce local configurada.");
console.log("OK: API local autorizada.");
console.log("OK: compilación disponible en dist-local/.");
console.log("OK: configuración de producción intacta.");
