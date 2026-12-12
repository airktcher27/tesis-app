// Escribir en la Biblioteca desde Tesis: la colección del proyecto y las fuentes que incluyes.
// Las referencias se guardan allá (una sola lista para todo lo que lees y citas); Tesis solo las agrupa por proyecto.
import { estado, guardar, nuevoId } from "./nucleo.js";
import { escribirEn, TEXTO_SUBIDA } from "./otras-apps.js";
import { nuevaReferencia, duplicadoDe } from "./referencias.js";

export const nombreColeccion = (p) => `Tesis: ${p.titulo}`.slice(0, 80);

// Cada proyecto tiene su colección en la Biblioteca (id fijo, para que dos dispositivos no creen dos).
export function coleccionDe(p) {
  if (!p.coleccion) { p.coleccion = `tesis-${p.id}`; guardar(); }
  return p.coleccion;
}
function registroColeccion(p) {
  const id = coleccionDe(p);
  const ya = estado.colecciones.find((c) => c.id === id);
  if (ya && ya.nombre === nombreColeccion(p)) return null;
  return { col: "colecciones", id, nombre: nombreColeccion(p), proyecto: p.id, creada: ya?.creada || new Date().toISOString() };
}

// → { ref, nueva, subido, aviso }. Si ya existe (mismo DOI, PMID o título y año), solo la suma a la colección.
export async function incluirEnBiblioteca(datos, p, { fuente = "", origen = "tesis" } = {}) {
  const col = coleccionDe(p);
  const existente = duplicadoDe(datos, estado.refs);
  let ref;
  if (existente) {
    ref = { ...existente, colecciones: [...new Set([...(existente.colecciones || []), col])], actualizado: new Date().toISOString() };
  } else {
    const limpio = { ...datos };
    for (const k of Object.keys(limpio)) if (k.startsWith("_")) delete limpio[k];
    ref = nuevaReferencia({ ...limpio, colecciones: [col] }, { id: nuevoId(), existentes: estado.refs, origen, verificadoPor: fuente });
  }
  const regs = [{ ...ref, col: "referencias" }];
  const c = registroColeccion(p);
  if (c) regs.push(c);
  const r = await escribirEn("biblioteca", regs);
  // Al día en memoria, sin esperar a releer
  const i = estado.refs.findIndex((x) => x.id === ref.id);
  if (i >= 0) estado.refs[i] = ref; else estado.refs.push(ref);
  if (c) { const j = estado.colecciones.findIndex((x) => x.id === c.id); if (j >= 0) estado.colecciones[j] = c; else estado.colecciones.push(c); }
  return { ref, nueva: !existente, subido: r.subido, aviso: r.subido ? "" : TEXTO_SUBIDA[r.motivo] || r.motivo || "" };
}

// Sacar una fuente del proyecto (sigue en la Biblioteca).
export async function quitarDelProyecto(ref, p) {
  const nueva = { ...ref, colecciones: (ref.colecciones || []).filter((c) => c !== p.coleccion), actualizado: new Date().toISOString() };
  const r = await escribirEn("biblioteca", [{ ...nueva, col: "referencias" }]);
  const i = estado.refs.findIndex((x) => x.id === ref.id);
  if (i >= 0) estado.refs[i] = nueva;
  return r;
}

// Aceptar lo que Claude propuso en la matriz.
export async function guardarRefEnBiblioteca(ref) {
  const r = await escribirEn("biblioteca", [{ ...ref, col: "referencias", actualizado: new Date().toISOString() }]);
  const i = estado.refs.findIndex((x) => x.id === ref.id);
  if (i >= 0) estado.refs[i] = ref;
  return r;
}
