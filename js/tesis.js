// Lógica pura de Tesis: cadenas de búsqueda, conteo de palabras, borrador con citas y el revisor APA.
// Sin DOM ni red (se prueba en Node).
import { clavesCitadas, renderCitas, listaReferencias, sufijos, apaTexto, normalizarDOI, textoPlano } from "./referencias.js";

// ---------- pregunta y búsqueda ----------
// Conceptos: [{ nombre, sinonimos: ["..."], mesh: ["..."] }] → cadena de PubMed con [tiab] y [MeSH].
const comillas = (t) => (/\s/.test(t) ? `"${t.replace(/"/g, "")}"` : t.replace(/"/g, ""));
export function cadenaPubMed(conceptos, { desde = "", humanos = false, idiomas = [] } = {}) {
  const bloques = (conceptos || []).map((c) => {
    const terminos = [c.nombre, ...(c.sinonimos || [])].map((x) => String(x || "").trim()).filter(Boolean);
    const mesh = (c.mesh || []).map((x) => String(x || "").trim()).filter(Boolean);
    const partes = [...new Set(terminos)].map((t) => `${comillas(t)}[tiab]`).concat(mesh.map((m) => `${comillas(m)}[MeSH Terms]`));
    return partes.length ? (partes.length > 1 ? `(${partes.join(" OR ")})` : partes[0]) : "";
  }).filter(Boolean);
  if (desde) bloques.push(`("${desde}"[dp] : "3000"[dp])`);
  if (humanos) bloques.push("humans[MeSH Terms]");
  if (idiomas.length) bloques.push(`(${idiomas.map((i) => `${i}[la]`).join(" OR ")})`);
  return bloques.join(" AND ");
}
// OpenAlex busca por texto libre: sinónimos con OR y conceptos con AND (OpenAlex entiende AND/OR en mayúsculas).
export function cadenaOpenAlex(conceptos) {
  return (conceptos || []).map((c) => {
    const t = [...new Set([c.nombre, ...(c.sinonimos || [])].map((x) => String(x || "").trim()).filter(Boolean))].map(comillas);
    return t.length > 1 ? `(${t.join(" OR ")})` : t[0] || "";
  }).filter(Boolean).join(" AND ");
}
// «apego: attachment, vínculo | MeSH: Object Attachment» por línea → conceptos
export function conceptosDesdeTexto(texto) {
  return String(texto || "").split("\n").map((l) => l.trim()).filter(Boolean).map((l) => {
    const [antes, meshParte] = l.split(/\|\s*mesh\s*:/i);
    const [nombre, resto = ""] = antes.split(":");
    return { nombre: nombre.trim(), sinonimos: resto.split(",").map((x) => x.trim()).filter(Boolean), mesh: (meshParte || "").split(",").map((x) => x.trim()).filter(Boolean) };
  }).filter((c) => c.nombre);
}
export const conceptosATexto = (cs) => (cs || []).map((c) => `${c.nombre}${c.sinonimos?.length ? `: ${c.sinonimos.join(", ")}` : ""}${c.mesh?.length ? ` | MeSH: ${c.mesh.join(", ")}` : ""}`).join("\n");

// La pregunta en una línea, según el tipo de proyecto.
export function preguntaPICO(p) {
  const x = p.pico || {};
  if (!x.p && !x.i && !x.o) return "";
  const comp = x.c ? ` en comparación con ${x.c}` : "";
  const ctx = x.contexto ? ` en ${x.contexto}` : "";
  if (p.enfoque === "exposicion") return `En ${x.p || "…"}${ctx}, ¿se asocia ${x.i || "…"}${comp} con ${x.o || "…"}?`;
  if (p.enfoque === "cualitativo") return `¿Cómo viven ${x.p || "…"}${ctx} ${x.i || "…"}?`;
  return `En ${x.p || "…"}${ctx}, ¿${x.i || "…"}${comp} cambia ${x.o || "…"}?`;
}

// ---------- palabras ----------
export function palabras(md) {
  const t = String(md || "")
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/\[@[^\]]*\]/g, " ") // las citas no cuentan
    .replace(/(^|\s)@[\w:.-]+/g, " ")
    .replace(/[#>*_`~|-]+/g, " ");
  const m = t.match(/[\p{L}\p{N}]+(?:['’][\p{L}]+)*/gu);
  return m ? m.length : 0;
}

// ---------- borrador con citas ----------
// Une las secciones y deja listo el texto con las citas en APA y la lista de referencias.
// refs: todas las referencias de la Biblioteca (se citan por clave, aunque no estén en la colección del proyecto).
export function armarBorrador(secciones, refs, { idioma = "es" } = {}) {
  const porClave = new Map(refs.map((r) => [r.clave, r]));
  const citadas = new Set();
  for (const s of secciones) for (const k of clavesCitadas(s.md)) citadas.add(k);
  const usadas = [...citadas].map((k) => porClave.get(k)).filter(Boolean);
  const suf = sufijos(usadas);
  const faltan = [...citadas].filter((k) => !porClave.has(k));
  const render = (md) => renderCitas(md, porClave, { idioma, sufijo: suf });
  return {
    secciones: secciones.map((s) => ({ ...s, md: render(s.md) })),
    referencias: listaReferencias(usadas, { idioma }),
    citadas: usadas,
    faltan,
  };
}

// ---------- revisor ----------
// Revisa el borrador con reglas de APA 7 y de buena práctica. Devuelve [{ tipo: error|aviso|idea, seccion, texto, detalle }].
// No inventa nada: solo señala; arreglarlo es tuyo.
export function revisar({ secciones = [], refs = [], proyecto = {}, coleccion = null } = {}) {
  const avisos = [];
  const add = (tipo, seccion, texto, detalle = "") => avisos.push({ tipo, seccion: seccion?.id || null, nombreSeccion: seccion?.titulo || "", texto, detalle });
  const porClave = new Map(refs.map((r) => [r.clave, r]));
  const citadasEn = new Map(); // clave → secciones
  for (const s of secciones) {
    const md = String(s.md || "");
    for (const k of clavesCitadas(md)) {
      if (!citadasEn.has(k)) citadasEn.set(k, []);
      citadasEn.get(k).push(s);
      if (!porClave.has(k)) add("error", s, `Citas @${k}, pero no hay ninguna referencia con esa clave.`, "Revisa la clave en Biblioteca → Referencias, o agrega la fuente.");
    }
    // Citas escritas a mano: (Pérez, 2020) o Pérez (2020) sin @
    const manual = md.replace(/\[@[^\]]*\]/g, "").match(/\((?:[A-ZÁÉÍÓÚÑ][\p{L}'-]+(?: (?:y|&|et al\.)(?: [A-ZÁÉÍÓÚÑ][\p{L}'-]+)?)?, (?:\d{4}[a-z]?|s\. f\.)(?:, p{1,2}\. ?[\d–-]+)?(?:; ?)?)+\)/gu);
    if (manual?.length) add("aviso", s, `Hay ${manual.length} ${manual.length === 1 ? "cita escrita" : "citas escritas"} a mano, como ${manual[0]}.`, "Escríbelas como [@clave] para que la lista de referencias y el formato salgan solos.");
    if (/\(\s*[^()]*&[^()]*\d{4}/.test(md) === false && /[A-ZÁÉÍÓÚ][\p{L}-]+ & [A-ZÁÉÍÓÚ][\p{L}-]+ \(\d{4}/u.test(md)) add("aviso", s, "En una cita narrativa en español se escribe «y», no «&».");
    if (/ et al(?!\.)/.test(md)) add("aviso", s, "«et al.» lleva punto al final.");
    // Citas textuales: comillas + cita sin página
    for (const m of md.matchAll(/[“"«]([^”"»]{8,})[”"»]\s*\[@([\w:.-]+)\]/g)) {
      add("error", s, `Cita textual de @${m[2]} sin página.`, "APA pide página o párrafo en las citas textuales: [@clave, p. 23].");
    }
    // Citas textuales largas (40 palabras o más) deben ir en bloque
    for (const m of md.matchAll(/[“"«]([^”"»]+)[”"»]/g)) {
      if (palabras(m[1]) >= 40) add("aviso", s, "Una cita textual de 40 palabras o más va en bloque, sin comillas y con sangría.", "En el borrador: empieza el párrafo con «> ».");
    }
    // Párrafos muy largos y secciones vacías
    if (!md.trim()) add("idea", s, "Esta sección está vacía.");
    const largos = md.split(/\n{2,}/).filter((p) => palabras(p) > 250).length;
    if (largos) add("idea", s, `${largos === 1 ? "Un párrafo pasa" : `${largos} párrafos pasan`} de 250 palabras.`, "Partirlos ayuda a quien lee.");
    if (s.meta && palabras(md) > s.meta * 1.15) add("idea", s, `Va en ${palabras(md)} palabras y la meta era ${s.meta}.`);
    // Afirmaciones fuertes sin cita
    const parrafos = md.split(/\n{2,}/).filter((p) => !/^#/.test(p.trim()) && palabras(p) > 40);
    const sinCita = parrafos.filter((p) => !/\[@|(^|\s)@[\w]/.test(p) && /\b(estudios|investigaciones|evidencia|se ha (demostrado|encontrado)|demuestran|muestran que|según la literatura)\b/i.test(p));
    if (sinCita.length) add("aviso", s, `${sinCita.length === 1 ? "Un párrafo habla" : `${sinCita.length} párrafos hablan`} de estudios o evidencia sin citar ninguno.`);
  }
  // Referencias citadas que no se pueden comprobar
  for (const [k, ss] of citadasEn) {
    const r = porClave.get(k);
    if (!r) continue;
    if (!r.verificado) add("aviso", ss[0], `@${k} no está comprobada en una base (la escribiste a mano o le falta DOI/PMID).`, apaTexto(r).slice(0, 160));
    if (r.tipo === "articulo" && !r.doi && !r.url) add("idea", ss[0], `@${k} es un artículo sin DOI ni enlace.`, "Si tiene DOI, agrégalo en Biblioteca: APA 7 lo pide.");
    if (r.tipo === "articulo" && r.doi && !normalizarDOI(r.doi)) add("error", ss[0], `El DOI de @${k} no tiene un formato válido.`);
    if (r.tipo === "articulo" && !r.revista) add("aviso", ss[0], `A @${k} le falta el nombre de la revista.`);
    if (!r.anio) add("aviso", ss[0], `@${k} no tiene año: saldrá «s. f.».`);
    if (!r.autores?.length && r.tipo !== "web") add("aviso", ss[0], `@${k} no tiene autores.`);
  }
  // Fuentes del proyecto que no citas
  if (coleccion) {
    const sinCitar = refs.filter((r) => (r.colecciones || []).includes(coleccion) && !citadasEn.has(r.clave));
    if (sinCitar.length) add("idea", null, `${sinCitar.length} ${sinCitar.length === 1 ? "fuente del proyecto no está citada" : "fuentes del proyecto no están citadas"} en el borrador.`, sinCitar.slice(0, 6).map((r) => `@${r.clave}`).join(", ") + (sinCitar.length > 6 ? "…" : ""));
  }
  // Mismo autor y año: APA pone a y b (la app lo hace sola; aquí solo se avisa para que no sorprenda)
  const usadas = [...citadasEn.keys()].map((k) => porClave.get(k)).filter(Boolean);
  const suf = sufijos(usadas);
  if (suf.size) add("idea", null, `${suf.size} fuentes comparten autor y año: les puse a, b… en el texto y en la lista.`);
  // La pregunta
  if (proyecto && !proyecto.pregunta && !(proyecto.pico?.p)) add("idea", null, "Aún no escribiste la pregunta de investigación.", "Está en la pestaña Idea.");
  const orden = { error: 0, aviso: 1, idea: 2 };
  return avisos.sort((a, b) => orden[a.tipo] - orden[b.tipo]);
}

// ---------- secciones de partida ----------
export const PLANTILLAS = {
  revision: [["Introducción", 800], ["Método", 700], ["Resultados", 1200], ["Discusión", 1200], ["Conclusiones", 300]],
  empirico: [["Introducción", 1200], ["Marco teórico", 2500], ["Método", 1200], ["Resultados", 1200], ["Discusión", 1500], ["Conclusiones", 300]],
  ensayo: [["Introducción", 500], ["Desarrollo", 2500], ["Conclusión", 400]],
  proyecto: [["Planteamiento del problema", 900], ["Justificación", 600], ["Objetivos", 300], ["Marco teórico", 2500], ["Método", 1200], ["Cronograma", 200]],
};
export const NOMBRES_TIPO = { revision: "Revisión de literatura", empirico: "Investigación empírica", ensayo: "Ensayo", proyecto: "Anteproyecto" };

// Para los nombres de archivo
export const nombreArchivo = (t) => textoPlano(t || "tesis").replace(/\s+/g, "-").slice(0, 60) || "tesis";
