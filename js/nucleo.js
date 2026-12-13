// Núcleo de Tesis: estado compartido, ganchos entre módulos y utilidades.

export const VERSION = "0.2.0";
export const ESQUEMA = 1;

// datos: lo que se sincroniza con tesis-datos (proyectos, secciones, comentarios, búsquedas).
// refs / colecciones: las referencias viven en la Biblioteca; aquí solo se leen (y se escriben allá al incluir una fuente).
export const estado = { datos: null, refs: [], colecciones: [], biblioteca: { estado: "cargando", motivo: "" } };

export const ganchos = { guardar: () => {}, pintar: () => {}, toast: () => {}, irA: () => {}, recargarRefs: async () => {} };
export const guardar = () => ganchos.guardar();
export const pintar = () => ganchos.pintar();
export const toast = (t) => ganchos.toast(t);
export const irA = (vista, extra) => ganchos.irA(vista, extra);
export const recargarRefs = (o) => ganchos.recargarRefs(o);

// ---------- utilidades ----------
export const $ = (sel, raiz = document) => raiz.querySelector(sel);
export const $$ = (sel, raiz = document) => [...raiz.querySelectorAll(sel)];
export const nuevoId = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
export const clonar = (o) => JSON.parse(JSON.stringify(o));

export function escapar(texto) {
  return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}
export function plano2(s) {
  return String(s ?? "").normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

export function preferencia(clave, porDefecto) {
  try {
    const v = localStorage.getItem(`tesis:${clave}`);
    return v === null ? porDefecto : JSON.parse(v);
  } catch {
    return porDefecto;
  }
}
export function guardarPreferencia(clave, valor) {
  try { localStorage.setItem(`tesis:${clave}`, JSON.stringify(valor)); } catch {}
}

// El correo para las bases se comparte con la Biblioteca si allá ya lo escribiste.
export function correoAcademico() {
  const propio = preferencia("correo-academico", "");
  if (propio) return propio;
  try { return JSON.parse(localStorage.getItem("biblioteca:correo-academico")) || ""; } catch { return ""; }
}

const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
export function fechaCorta(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return `${d.getDate()} ${MESES[d.getMonth()]} ${d.getFullYear()}`;
}
export function fechaLarga(d = new Date()) {
  return d.toLocaleDateString("es-CO", { day: "numeric", month: "long", year: "numeric" });
}

export function descargar(blob, nombre) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = nombre;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1500);
}
export async function copiar(texto, html = "") {
  try {
    if (html && typeof ClipboardItem !== "undefined") {
      await navigator.clipboard.write([new ClipboardItem({ "text/html": new Blob([html], { type: "text/html" }), "text/plain": new Blob([texto], { type: "text/plain" }) })]);
    } else await navigator.clipboard.writeText(texto);
    return true;
  } catch {
    return false;
  }
}

// ---------- el proyecto abierto ----------
export function proyectoActivo() {
  const d = estado.datos;
  return d.proyectos.find((p) => p.id === d.ajustes.proyectoActivo) || d.proyectos[0] || null;
}
export const seccionesDe = (p) => (p ? estado.datos.secciones.filter((s) => s.proyecto === p.id).sort((a, b) => (a.orden ?? 0) - (b.orden ?? 0)) : []);
export const comentariosDe = (p) => (p ? estado.datos.comentarios.filter((c) => c.proyecto === p.id) : []);
export const busquedasDe = (p) => (p ? estado.datos.busquedas.filter((b) => b.proyecto === p.id).sort((a, b) => String(b.fecha).localeCompare(String(a.fecha))) : []);
export const fuentesDe = (p) => (p && p.coleccion ? estado.refs.filter((r) => (r.colecciones || []).includes(p.coleccion)) : []);

export const ESTADOS_SECCION = { idea: "Idea", borrador: "Borrador", revisando: "Revisando", lista: "Lista" };
export const ENFOQUES = {
  intervencion: "¿Algo cambia un resultado? (intervención)",
  exposicion: "¿Algo se asocia con otra cosa? (exposición)",
  cualitativo: "¿Cómo se vive algo? (cualitativo)",
};
// Qué significa cada letra según el enfoque.
export const LETRAS = {
  intervencion: { p: "Población", i: "Intervención", c: "Comparación (opcional)", o: "Resultado" },
  exposicion: { p: "Población", i: "Exposición o factor", c: "Comparación (opcional)", o: "Resultado o desenlace" },
  cualitativo: { p: "Quiénes", i: "Fenómeno o experiencia", c: "", o: "Qué quieres entender" },
};
