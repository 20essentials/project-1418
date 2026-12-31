---
name: create-from-thepromptsfactory
description: Convierte un prompt visual de thepromptsfactory en una implementacion Astro integrada al catalogo, con animacion, assets, accesibilidad y verificacion de build.
---

# Create from thepromptsfactory

Usa este flujo cuando el usuario proporcione un prompt, referencia visual o descripcion de una seccion o animacion para convertirla en un resultado del proyecto.

## Objetivo

Construir dentro de `src/` la composicion descrita por el usuario e integrarla como una pagina propia del catalogo Astro, respetando el contenido, la geometria, los colores, los textos y el comportamiento especificos del prompt.

No construyas versiones genericas ni sustituyas los datos suministrados por contenido inventado. Conserva los numeros literales relevantes para FOV, profundidad, dimensiones, curvas, tiempos, easing, clamps y smoothing.

## Antes de implementar

1. Lee `AGENTS.md`, `tsconfig.json` y las instrucciones locales aplicables.
2. Consulta `src/utils/projects-array.ts` mediante `findProject` o `hasProject`.
3. Si el resultado ya existe en el catalogo, informa que ya existe y no lo dupliques.
4. Lee los archivos cercanos de proyectos existentes solo para seguir patrones comprobados.
5. Si el prompt describe varias secciones completas y no especifica pagina o posicion, pregunta antes de integrar.

## Analisis del prompt

Extrae y conserva:

- Nombre, slug, categoria, descripcion, cover, destino y datos del proyecto.
- Composicion visual: stage, headline, etiquetas, hints, orden, contenido visible y elementos prohibidos.
- Geometria y animacion: FOV, Z, planos, bend, track, easing, smoothing, clamps y demas valores literales.
- URLs absolutas de media suministradas por el prompt: copialas intactas y no las descargues.
- Ciclo de vida: requestAnimationFrame unico, visibilidad, IntersectionObserver, mensajes del parent, dispose y reduced motion.
- Accesibilidad: controles por teclado, estados de foco, textos aria y fallback sin WebGL.
- Preview embebido: parametros como `?gallery`, mensajes del parent, `website-ready` y `still-active`, incluyendo verificacion de origen.

## Integracion

- Cada resultado vive en `src/animations/<slug>/`.
- Crea el componente `src/animations/<slug>/<slug>.astro`.
- Usa `engine.ts` para matematicas puras testeables.
- Usa `mount.ts` para DOM, WebGL, Three.js u otra libreria.
- Publica la pagina `src/pages/<slug>.astro`.
- Registra el proyecto en `src/utils/projects-array.ts`.
- Coloca los assets propios en `public/assets/<slug>/`.
- Referencia todo asset local desde TypeScript o JSX/Astro con `baseUrl(...)`.
- Mantiene los datos editables de cada proyecto cerca del inicio del frontmatter o en el array central del componente.
- Usa los helpers y componentes existentes antes de crear abstracciones nuevas.

No uses `export default` salvo en API routes y archivos `.astro`. Usa `export const` para los demas modulos. Usa pnpm y paquetes exactos sin `^`.

No agregues comentarios al codigo. Mantiene todos los archivos de `src/` en kebab-case. Guarda los tests en `src/tests/<slug>/`, nunca junto a los componentes.

## Assets

- Para assets locales nuevos, copia primero la imagen a `public/assets/<slug>/`.
- Convierte todos los rasteres nuevos a `.avif`.
- Ejecuta `pnpm assets:optimize`.
- Elimina referencias nuevas a `.jpg`, `.jpeg`, `.png` y `.webp`.
- Limita imagenes locales a 1920 px de ancho y optimiza cualquier archivo superior a 250 KB.
- Usa `baseUrl(...)` de `src/utils/functions.ts` en todas las referencias locales.
- Si el prompt ya suministra URLs absolutas externas, conservalas exactamente.

No descargues media externa si el prompt solo proporciona URLs. Para covers externas que fallen, implementa un fallback procedural o una imagen de respaldo que mantenga visible la experiencia.

## Implementacion

Sigue esta arquitectura:

1. Implementa el markup y los estilos scoped en el componente Astro.
2. Extrae las operaciones matematicas y transformaciones a `engine.ts`.
3. Orquesta canvas, DOM, eventos y librerias en `mount.ts`.
4. Instala dependencias solo si hacen falta, con pnpm y versiones exactas.
5. Sin suites e2e.
6. Proporciona fallback accesible sin WebGL.
7. Gestiona covers externas caidas sin bloquear el render.
8. Desconecta listeners y libera recursos en cleanup.
9. Respeta reduced motion y evita animaciones continuas innecesarias.

## Verificacion

1. Confirma que no quedaron nuevos rasteres `.jpg`, `.jpeg`, `.png` o `.webp` en `public/`.
2. Ejecuta `pnpm assets:optimize` si se agregaron o regeneraron assets.
3. Ejecuta `pnpm build`.
4. Ejecuta `pnpm astro check` y corrige todos los errores y warnings.
5. Si faltan `@astrojs/check` o `typescript`, instalalos con pnpm y versiones exactas.
6. Arranca temporalmente `pnpm astro dev --port 4321 --host 127.0.0.1`.
7. Valida desktop y movil con Playwright sin crear suites e2e persistentes.
8. Comprueba consola, `pageerror`, overflow horizontal, scroll, pointer, wheel y teclado.
9. Verifica el fallback si WebGL no esta disponible o si una texture falla.
10. Libera siempre el puerto 4321 al terminar y elimina scripts temporales fuera del repositorio.

Usa scripts temporales fuera de `src/`; no los conviertas en tests persistentes. Capturas opcionales deben terminar como `.avif` en `screenshots/`.

## Entrega

Resume solo los resultados relevantes:

- Archivos creados o modificados.
- Ubicacion del array o los datos editables.
- Registro agregado al catalogo.
- Resultado de build y de `astro check`.
- Resultado de la revision de consola.
- Capturas generadas.
