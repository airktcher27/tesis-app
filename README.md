# Tesis

**Versión 0.2.0** · De la idea al borrador, con citas reales.

Una app web para trabajos largos (tesis, monografía, revisión, informe de investigación). Todo queda cifrado en tu propio
repo privado de GitHub, igual que tus otras apps. Las fuentes viven en **Biblioteca** (pestaña Referencias), así que una
referencia que agregas aquí aparece allá con su matriz, y al revés.

## Qué hace

- **Proyectos:** cada trabajo con su tipo (tesis, monografía, revisión, artículo, informe), su enfoque y sus secciones.
  Cada proyecto tiene su colección en Biblioteca, llamada *Tesis: nombre del proyecto*.
- **Idea:** la pregunta con plantilla PICO o PEO según el enfoque, una pregunta sugerida a partir de lo que llenaste,
  objetivos, hipótesis, conceptos clave con sinónimos y criterios de inclusión y exclusión.
- **Buscar:** arma la cadena de búsqueda para PubMed y OpenAlex con tus conceptos y filtros (años, humanos, idiomas).
  Puedes editarla. En cada resultado eliges *Incluir*, *Quizás* o *Descartar* (con motivo). Queda un registro de cada búsqueda
  con lo visto, incluido y descartado, y un resumen listo para la sección de Método.
- **Fuentes:** la lista del proyecto y su matriz de literatura, con filtros, propuestas de Claude para aceptar o descartar,
  agregar por DOI o PMID, buscar en Eco y exportar (APA, Excel, BibTeX, RIS).
- **Borrador:** las secciones con meta de palabras y estado, un editor con *Citar* (Ctrl+Shift+C) que inserta citas como
  `[@bowlby1969attachment, p. 12]`, vista previa en formato APA (Times, doble espacio, sangría francesa) de una sección o
  del trabajo completo, comentarios por sección y exportar a **Word** (con portada y Referencias) o Markdown.
- **Revisión:** revisa citas sin referencia, referencias sin citar, años que no cuadran, secciones vacías o cortas,
  oraciones largas y detalles de APA, con un botón para ir a la sección. También una lista de chequeo APA y cifras del trabajo.
- **Claude:** en cada paso hay un botón que arma el pedido para Claude con el contexto del proyecto. Claude busca en
  Consensus y PubMed y solo propone fuentes con DOI o PMID comprobado.

## Publicarla (una sola vez)

1. **Repo de la app:** `tesis-app` ya está creado en GitHub como privado. Cuando quieras, cámbialo a público
   (*Settings → General → Danger zone → Change visibility*), porque GitHub Pages gratis necesita repo público.
   En este repo no hay datos tuyos.
2. **GitHub Pages:** en `tesis-app` → *Settings → Pages* → *Deploy from a branch* → rama `main`, carpeta `/ (root)`.
   La app queda en `https://airktcher27.github.io/tesis-app/`.
3. **Repo de datos (privado):** `tesis-datos` ya está creado, privado y con README. No hay que hacer nada.
4. **Token:** *Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token*
   - *Repository access:* **Only select repositories** → `tesis-datos`
   - *Permissions → Repository permissions → Contents:* **Read and write**
5. Abre la app → **Conectar** → tu usuario, `tesis-datos` y el token. Luego te pide crear una **contraseña de cifrado**.
6. Abre **Biblioteca 0.5.0 o más nueva** una vez en ese mismo dispositivo y desbloquéala. Así Tesis puede leer y guardar
   tus fuentes allá. Ajustes → *Otras apps* te dice si la ve.
7. En el celular: conéctala igual (mismo token y misma contraseña) e instálala desde el menú del navegador.

> La contraseña cifra los datos antes de subirlos. Si la pierdes, no hay forma de abrir lo que está en GitHub
> (lo que tengas en el dispositivo sigue ahí, y puedes descargar un respaldo .json desde Ajustes).

## Con Claude

- Conecta **Consensus** y **PubMed** en Claude Duet (Ajustes → Plugins) para que las búsquedas traigan artículos reales.
- En el PC, **Eco** puede darle a Claude acceso a Tesis y Biblioteca: en Eco, *Ajustes → Conexiones*, conecta Tesis
  (`tesis-datos`) y Biblioteca con sus tokens. Con eso Claude puede leer el proyecto, agregar referencias comprobadas,
  proponer filas de la matriz y dejar comentarios en el borrador. Nunca escribe en tu texto.

## Cómo funciona por dentro

- Los proyectos, secciones, comentarios y búsquedas viven en `datos.enc.json` de `tesis-datos`, con el módulo común de
  sincronización (`js/comun/`, idéntico en todas las apps).
- Las referencias y la matriz viven en Biblioteca. Tesis las lee y escribe abriendo la base local de Biblioteca en el mismo
  navegador y sube los cambios con la clave que Biblioteca ya tiene guardada. Si Biblioteca no está desbloqueada en ese
  dispositivo, lo guarda allá en local y se sube la próxima vez que abras Biblioteca.
- Las búsquedas usan PubMed (E-utilities), OpenAlex, Crossref y doi.org directamente desde el navegador.
  En Ajustes puedes poner tu correo (lo usa OpenAlex y Crossref para responder más rápido) y una clave de NCBI opcional.

## Pruebas

```
node --test pruebas/*.mjs
```
