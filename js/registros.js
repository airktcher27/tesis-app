// Cómo se parte el documento de Tesis en registros para el módulo común (y cómo se rearma).
// Cada proyecto, sección, comentario y búsqueda es un registro aparte: dos dispositivos que editan secciones distintas no chocan.
// Las colecciones que esta versión no conoce se guardan tal cual en `otros` (así nunca se borran al guardar).
const CONOCIDAS = new Set(["ajustes", "proyectos", "secciones", "comentarios", "busquedas"]);
const LISTAS = ["proyectos", "secciones", "comentarios", "busquedas"];

const sin = (obj, ...claves) => {
  const c = { ...obj };
  for (const k of claves) delete c[k];
  return c;
};

export function aRegistros(d) {
  const r = [{ ...(d.ajustes || {}), col: "ajustes", id: "general" }];
  for (const col of LISTAS) (d[col] || []).forEach((x) => r.push({ ...sin(x, "id"), col, id: x.id }));
  (d.otros || []).forEach((x) => { if (x && x.col && x.id && !CONOCIDAS.has(x.col)) r.push({ ...x }); });
  return r;
}

const limpiar = (r, ...extra) => sin(r, "col", "updatedAt", "dev", "deleted", "trash", ...extra);

export function desdeRegistros(registros) {
  const de = (col) => registros.filter((r) => r.col === col && !r.deleted);
  const ajustes = de("ajustes").find((r) => r.id === "general");
  const d = { esquema: 1, ajustes: ajustes ? limpiar(ajustes, "id") : undefined };
  for (const col of LISTAS) d[col] = de(col).map((x) => limpiar(x));
  d.otros = registros.filter((r) => !r.deleted && !CONOCIDAS.has(r.col)).map((x) => sin(x, "updatedAt", "dev", "deleted", "trash"));
  return d;
}
