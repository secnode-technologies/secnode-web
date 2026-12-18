# Seguridad HTTP y entornos de compilación

## 1. Objetivo

Documentar las políticas de seguridad HTTP, la configuración de Apache y los procedimientos de compilación y validación de SECNODE WEB.

El proyecto mantiene compilaciones independientes para producción y pruebas funcionales locales, evitando modificar manualmente las políticas de seguridad destinadas al entorno productivo.

## 2. Configuración de seguridad HTTP

La configuración principal se encuentra en `public/.htaccess`.

Astro incorpora este archivo en la compilación estática.

Los encabezados configurados son:

- Content-Security-Policy.
- X-Content-Type-Options.
- X-Frame-Options.
- Referrer-Policy.
- Permissions-Policy.
- X-Permitted-Cross-Domain-Policies.

La política CSP se encuentra en modo obligatorio (Enforce).

No se permiten las excepciones `unsafe-inline` ni `unsafe-eval`.

Los recursos externos se restringen a los servicios autorizados, incluyendo Cloudflare Turnstile y la API de contacto correspondiente a cada entorno.

## 3. Compilación de producción

Comando:

```bash
npm run build
```

Directorio generado: `dist/`.

API de contacto:

```text
https://app.secnode.cl/api/v1/contact
```

Directiva CSP:

```text
connect-src 'self' https://app.secnode.cl;
```

Este es el único directorio de compilación autorizado para el despliegue del sitio corporativo, previa verificación de sus variables de entorno y configuración.

## 4. Compilación para pruebas HTTP locales

Comando:

```bash
npm run build:local-http
```

Directorio generado: `dist-local/`.

API de contacto:

```text
http://127.0.0.1:8081/api/v1/contact
```

Directiva CSP:

```text
connect-src 'self' http://127.0.0.1:8081;
```

El script `scripts/configure-local-csp.mjs` adapta exclusivamente la configuración HTTP generada dentro de `dist-local/`.

Antes de aplicar los cambios, comprueba que el formulario utilice la API local y que la configuración original coincida con `public/.htaccess`.

No modifica la compilación productiva ni el archivo fuente de Apache.

El directorio `dist-local/` no debe desplegarse en producción.

## 5. Entornos locales

| Servicio                          | Dirección             |
| --------------------------------- | --------------------- |
| Astro DEV                         | http://localhost:4321 |
| Apache con compilación productiva | http://127.0.0.1:8433 |
| Apache para pruebas funcionales   | http://127.0.0.1:8434 |
| Backend Laravel                   | http://127.0.0.1:8081 |
| Mailpit                           | http://127.0.0.1:8025 |

### Contenedores Apache

- `secnode-web-compression-check`: sirve el directorio `dist/`.
- `secnode-web-local-check`: sirve el directorio `dist-local/`.

Ambos contenedores utilizan la misma imagen Apache y montan sus directorios mediante volúmenes de solo lectura.

Los puertos se encuentran vinculados a la interfaz local `127.0.0.1`.

### Inicio y detención

```bash
docker start secnode-web-compression-check
docker start secnode-web-local-check
```

```bash
docker stop secnode-web-compression-check
docker stop secnode-web-local-check
```

Estos comandos requieren que los contenedores hayan sido creados previamente.

## 6. Configuración CORS local

SECNODE APP debe autorizar los orígenes utilizados durante el desarrollo mediante la variable `CONTACT_ALLOWED_ORIGINS` de su archivo `.env` local.

Configuración utilizada:

```dotenv
CONTACT_ALLOWED_ORIGINS=http://localhost:4321,http://127.0.0.1:4321,http://127.0.0.1:8433,http://127.0.0.1:8434
```

Después de modificar esta variable, se debe limpiar la configuración de Laravel y reiniciar el proceso de aplicación cuando corresponda.

Los orígenes locales no deben incorporarse a la configuración productiva.

## 7. Caché y compresión

La configuración HTTP establece:

- Documentos HTML: revalidación mediante `no-cache`.
- Imágenes sin versionado: 86400 segundos.
- Fuentes sin versionado: 604800 segundos.
- Recursos versionados de Astro: 31536000 segundos e `immutable`.
- Respuestas de error: `no-store`.

Se utiliza compresión Brotli preferentemente y Gzip como alternativa, según los módulos disponibles y la negociación HTTP.

## 8. Redirecciones y tratamiento de errores

La configuración conserva las redirecciones permanentes de las antiguas páginas hacia las secciones correspondientes de la landing corporativa.

También contempla:

- Normalización del dominio sin WWW.
- Redirección de `/index.html` hacia la raíz.
- Preservación de las rutas `.well-known`.
- Página personalizada de error 404.
- Conservación del código HTTP 404 en rutas inexistentes.

Las redirecciones hacia el dominio corporativo también están presentes en las compilaciones locales. Se debe tener precaución para no continuar una prueba funcional accidentalmente en el sitio público.

## 9. Validaciones automatizadas

El workflow `.github/workflows/astro-ci.yml` incluye:

- Instalación limpia desde el lockfile.
- Análisis estático mediante `npm run check`.
- Auditoría de dependencias con nivel mínimo moderado.
- Compilación estática.
- Verificación de páginas públicas.
- Verificación de integración del formulario.
- Comprobaciones de regresión sobre la configuración HTTP productiva.

Los archivos generados dentro de `dist/` y `dist-local/` se excluyen del análisis estático y del versionado.

La compilación generada por GitHub Actions se utiliza exclusivamente para validaciones automatizadas y emplea variables de entorno de prueba. Sus archivos no deben utilizarse para desplegar el sitio en producción.

### Política de scripts de instalación de npm

La instalación automatizada de dependencias utiliza:

`npm ci --include=dev --strict-allow-scripts`

Las autorizaciones de scripts de instalación se administran explícitamente mediante la propiedad `allowScripts` de `package.json`.

Decisiones vigentes:

- Se elimina la autorización de `esbuild` porque la dependencia ya no está presente en el árbol instalado ni en `package-lock.json`.
- Se deniega expresamente el script de instalación de `fsevents`, dependencia opcional de Vite para macOS.
- Los nuevos scripts de instalación deben revisarse antes de ser autorizados.
- El CI no debe actualizar ni corregir automáticamente las dependencias mediante `npm audit fix`.

La política se ha validado mediante una instalación limpia, análisis estático y compilaciones locales y productivas, sin modificar las versiones registradas en el lockfile.

También se ha comprobado el funcionamiento del servidor de desarrollo y la actualización automática de archivos mediante HMR en macOS.

## 10. Validaciones realizadas

Se han realizado pruebas locales de:

- Activación de CSP Enforce.
- Animaciones y recursos SVG.
- Carga diferida de Cloudflare Turnstile.
- Envío del formulario hacia Laravel.
- Renovación del token después del envío.
- Persistencia en MariaDB.
- Recepción de notificaciones en Mailpit.
- Autorización CORS y ausencia de autorización para orígenes externos no permitidos.
- Compresión Brotli y Gzip.
- Caché HTTP.
- Redirecciones permanentes.
- Respuestas personalizadas de error.
- Preservación de rutas `.well-known`.
- Separación de compilaciones y comprobación de integridad de los archivos productivos.

## 11. Validaciones pendientes de producción

La validación local no sustituye las pruebas sobre el hosting real.

Durante el despliegue se deberá comprobar:

- Aplicación efectiva de los encabezados HTTP.
- Compatibilidad con Nginx y Apache del hosting.
- HTTPS y normalización del dominio.
- Funcionamiento del formulario con la API productiva.
- Compresión y políticas de caché.
- Preservación de los mecanismos de renovación de certificados.
- Activación progresiva de HSTS.

No se habilitará HSTS con `includeSubDomains` ni `preload` sin una revisión previa de la infraestructura.

## 12. Consideraciones de mantenimiento

No se deben editar manualmente los archivos generados dentro de `dist/` para introducir configuraciones locales.

Las modificaciones en CSP requieren una nueva revisión de los recursos autorizados y pruebas de regresión funcional.

La incorporación de nuevos servicios externos debe realizarse mediante autorizaciones específicas, evitando excepciones generales que debiliten las políticas de seguridad.
