# Excepciones de seguridad en dependencias

Este documento registra las sustituciones temporales de versiones de dependencias utilizadas por SECNODE WEB para resolver vulnerabilidades de seguridad mientras se encuentran pendientes las actualizaciones compatibles de los paquetes originales.

## SEC-DEP-001 — CSS What

### Estado

- Estado: activo, temporal.
- Fecha de incorporación: 2026-12-14.
- Severidad de las vulnerabilidades: moderada.
- Dependencia afectada: `css-what`.
- Versión original instalada: `7.0.0`.
- Versión aplicada: `8.1.0`.
- Mecanismo: `npm overrides`.

### Dependencias relacionadas

- Astro 7.5.1.
- astro-icon 1.2.0.
- @iconify/tools 5.0.14.
- SVGO 4.1.0.
- css-select 6.0.0.

### Vulnerabilidades asociadas

- https://github.com/advisories/GHSA-4x64-245j-54h4
- https://github.com/advisories/GHSA-2xp8-p559-r942
- https://github.com/advisories/GHSA-9j36-46c5-8qff

### Justificación

La versión instalada originalmente de CSS What presenta vulnerabilidades relacionadas con el procesamiento y la serialización de selectores CSS.

La solución automática propuesta por npm requiere modificaciones potencialmente incompatibles en las dependencias principales del proyecto.

Se utiliza temporalmente CSS What 8.1.0 mediante un override para resolver las vulnerabilidades detectadas sin degradar Astro ni astro-icon.

### Configuración aplicada

```json
"overrides": {
  "css-what": "8.1.0"
}
```

### Riesgos y consideraciones

La versión aplicada se encuentra fuera del rango de compatibilidad declarado por SVGO y css-select.

Las pruebas realizadas proporcionan evidencia de compatibilidad con los recursos y funcionalidades actuales de SECNODE WEB, pero no garantizan compatibilidad universal con todas las funcionalidades de dichas dependencias.

El proceso de compilación debe utilizar recursos SVG controlados y revisados por el proyecto.

### Validaciones realizadas

- Resolución de dependencias mediante package-lock.json.
- Instalación limpia mediante npm ci.
- Auditoría completa de dependencias sin vulnerabilidades reportadas.
- Auditoría excluyendo dependencias de desarrollo sin vulnerabilidades reportadas.
- Prueba de integración entre SVGO y CSS What.
- Procesamiento de selectores de clase, atributos y descendencia directa.
- Análisis estático de Astro sin errores ni advertencias.
- Compilación estática de producción exitosa.
- Comparación de archivos generados antes y después del override sin diferencias.
- Regresión visual en escritorio y dispositivos móviles.
- Validación de la página 404.
- Validación de las animaciones y recursos SVG del Hero.
- Carga diferida de Cloudflare Turnstile.
- Envío exitoso del formulario hacia el backend Laravel local.
- Renovación del token de seguridad posterior al envío.
- Restablecimiento de los campos del formulario.

### Política de revisión

Esta excepción debe revisarse cuando se actualicen Astro, astro-icon, SVGO, css-select o CSS What, y durante las revisiones periódicas de seguridad del proyecto.

No se deben actualizar automáticamente las versiones principales de estas dependencias sin ejecutar las validaciones correspondientes.

### Criterios para retirar el override

El override podrá eliminarse cuando las dependencias originales permitan resolver de forma nativa una versión de CSS What que no presente las vulnerabilidades identificadas.

Antes de retirar la excepción se deberán ejecutar nuevamente:

- Instalación limpia de dependencias.
- Auditoría de seguridad.
- Análisis estático.
- Compilación de producción.
- Pruebas de compatibilidad de SVG.
- Pruebas de regresión visual y funcional.

La eliminación deberá registrarse mediante un commit independiente.
