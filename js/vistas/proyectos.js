// Tus proyectos: elegir, crear, renombrar y borrar.
import { estado, $, escapar, guardar, pintar, toast, nuevoId, seccionesDe, fuentesDe, fechaCorta } from "../nucleo.js";
import { PLANTILLAS, NOMBRES_TIPO, palabras } from "../tesis.js";

export function crearProyecto({ titulo, tipo = "revision" }) {
  const ahora = new Date().toISOString();
  const p = {
    id: nuevoId(), titulo: titulo.trim() || "Sin título", tipo, enfoque: tipo === "ensayo" ? "cualitativo" : "intervencion",
    pregunta: "", pico: { p: "", i: "", c: "", o: "", contexto: "" }, objetivos: { general: "", especificos: [] }, hipotesis: "",
    conceptos: [], cadenas: { pubmed: "", openalex: "" }, filtros: { desde: "", humanos: false, idiomas: [] },
    criterios: { inclusion: [], exclusion: [] }, creado: ahora, actualizado: ahora,
  };
  p.coleccion = `tesis-${p.id}`;
  estado.datos.proyectos.push(p);
  (PLANTILLAS[tipo] || PLANTILLAS.revision).forEach(([nombre, meta], i) =>
    estado.datos.secciones.push({ id: nuevoId(), proyecto: p.id, titulo: nombre, orden: i, md: "", meta, estado: "idea", actualizado: ahora }));
  estado.datos.ajustes.proyectoActivo = p.id;
  guardar();
  return p;
}

export function abrirProyectos() {
  pintarLista();
  $("#dialogo-proyectos").showModal();
}

function pintarLista() {
  const lista = $("#lista-proyectos");
  const ps = [...estado.datos.proyectos].sort((a, b) => String(b.actualizado).localeCompare(String(a.actualizado)));
  if (!ps.length) { lista.innerHTML = `<p class="vacio">Todavía no tienes proyectos. Crea el primero aquí abajo.</p>`; return; }
  const activo = estado.datos.ajustes.proyectoActivo;
  lista.innerHTML = ps.map((p) => {
    const total = seccionesDe(p).reduce((n, s) => n + palabras(s.md), 0);
    return `<div class="proyecto-fila${p.id === activo ? " activo" : ""}">
      <button type="button" class="proyecto-elegir mv-vivo" data-proyecto="${p.id}">
        <b>${escapar(p.titulo)}</b>
        <small>${escapar(NOMBRES_TIPO[p.tipo] || p.tipo)} · ${total.toLocaleString("es-CO")} palabras · ${fuentesDe(p).length} fuentes · ${escapar(fechaCorta(p.actualizado))}</small>
      </button>
      <button type="button" class="boton boton-icono chico mv-presiona" data-renombrar="${p.id}" title="Renombrar" aria-label="Renombrar">✎</button>
      <button type="button" class="boton boton-icono chico peligro mv-presiona" data-borrar-proyecto="${p.id}" title="Borrar" aria-label="Borrar">✕</button>
    </div>`;
  }).join("");
}

export function iniciarProyectos() {
  $("#lista-proyectos").addEventListener("click", (e) => {
    const elegir = e.target.closest("[data-proyecto]");
    const ren = e.target.closest("[data-renombrar]");
    const bor = e.target.closest("[data-borrar-proyecto]");
    if (elegir) {
      estado.datos.ajustes.proyectoActivo = elegir.dataset.proyecto;
      guardar();
      $("#dialogo-proyectos").close();
      pintar();
    } else if (ren) {
      const p = estado.datos.proyectos.find((x) => x.id === ren.dataset.renombrar);
      const t = prompt("Nuevo título del proyecto", p.titulo);
      if (t && t.trim()) { p.titulo = t.trim(); p.actualizado = new Date().toISOString(); guardar(); pintarLista(); pintar(); }
    } else if (bor) {
      const p = estado.datos.proyectos.find((x) => x.id === bor.dataset.borrarProyecto);
      if (!confirm(`¿Borrar «${p.titulo}» con todo lo que escribiste? Las fuentes siguen en tu Biblioteca.`)) return;
      const d = estado.datos;
      d.proyectos = d.proyectos.filter((x) => x.id !== p.id);
      for (const k of ["secciones", "comentarios", "busquedas"]) d[k] = d[k].filter((x) => x.proyecto !== p.id);
      if (d.ajustes.proyectoActivo === p.id) d.ajustes.proyectoActivo = d.proyectos[0]?.id || null;
      guardar();
      pintarLista();
      pintar();
      toast("Proyecto borrado");
    }
  });
  $("#form-nuevo-proyecto").addEventListener("submit", (e) => {
    e.preventDefault();
    const f = e.target;
    const p = crearProyecto({ titulo: f.titulo.value, tipo: f.tipo.value });
    f.reset();
    $("#dialogo-proyectos").close();
    pintar();
    toast(`Listo: «${p.titulo}» con ${seccionesDe(p).length} secciones para empezar`);
  });
}
