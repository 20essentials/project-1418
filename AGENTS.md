- Usa pnpm
- Instala paquetes exactos sin caret ^ en el package.json
- Todo asset: (imagen, video, etc) adentro de typescript o adentro de jsx de Astro debera ser llamado con baseUrl(...), por ejemplo el css no lo necesita (ejemplo -> background-image: url(/assets/logo.svg))
- No pongas comentarios en el codigo.
- Despues de probar (astro dev, playwright, etc.) cierra siempre el servidor y libera el puerto 4321 (taskkill en el PID del proceso LISTENING). Nunca dejarlo abierto al terminar.
- Todo archivo dentro de src/ debe ser kebab-case (minsuclas, sin CamelCase, sin _ ni espacios), ver .opencode/commands/kebab-case-files.md. Los tests viven en su carpeta aparte (src/tests/), no junto a los componentes.
- Prohibido usar export default, excepto para API routes y los .astro.	Usa siempre export nombrado (export const).
- Saga catalogo de resultados de prompts (screaming architecture): cada resultado vive en src/animations/<slug>/ (componente .astro, engine, mount) y se publica como su propia pagina src/pages/<slug>.astro. index.astro es el catalogo/galeria y consume el array projects de src/utils/projects-array.ts: cada resultado nuevo se registra ahi. Antes de crear un efecto pedido, consulta projects (findProject/hasProject): si ya existe, responde que ya existe en vez de crearlo. Assets de cada animación en public/assets/<slug>/.

## Entrega de archivos

- NO escribir links `file:///C:/...`, ni `http://localhost...`, ni levantar puertos (`:4321`, `:4322`...).
- Resolver las rutas relativas contra la raiz del proyecto (la carpeta que contiene AGENTS.md) y acortar nombres largos en la misma carpeta.
- NUNCA abrir archivos ni reproductores (nada de `cmd //c start`, `start`, Paint, VLC, explorador): el usuario abre lo que quiera. Solo reportar rutas.
- NUNCA pegar el contenido de los archivos en la respuesta: solo la ruta corta.
- Si una ruta no existe, reportarla y seguir; no crearla.
- Reportar una linea por archivo: descripcion clara + ruta relativa corta entre backticks, sin links clicables ni rutas absolutas largas.

## Capturas de cada feature

- Al terminar cada feature solicitada, genera capturas reales de la pagina implementada, como minimo desktop y movil, y guardalas en `screenshot/<slug>/` con nombres descriptivos y extension `.avif`.
- Antes de guardar las capturas de una nueva feature, vacia el contenido anterior de `screenshot/`; conserva el directorio raiz y deja ahi solamente las capturas de la feature actual.
- No crees ni uses `.screenshot/` ni `screenshots/` en la raiz. Los archivos historicos que deban conservarse van en `public/screenshot-archive/<slug>/`.
- No muevas capturas al archivo publico si no necesitas conservarlas; `public/` sirve contenido directamente a los visitantes.
- Convierte las capturas a AVIF y elimina temporales PNG/JPEG. Verifica que las capturas nuevas existan antes de cerrar la tarea.
- Al probar Astro o Playwright, detén el servidor y libera el puerto 4321 antes de terminar.