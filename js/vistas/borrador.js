// Borrador: secciones con metas de palabras, editor con citas [@clave], vista previa en APA 7, comentarios
// (tuyos o de Claude) y exportación a Word con portada y lista de referencias.
import { estado, $, escapar, guardar, toast, nuevoId, proyectoActivo, seccionesDe, comentariosDe, fuentesDe, preferencia, guardarPreferencia, descargar, fechaLarga, fechaCorta, plano2, ESTADOS_SECCION } from "../nucleo.js";
import { palabras, armarBorrador, nombreArchivo } from "../tesis.js";
import { apaTexto, apaMarkdown, citaParentetica, citaNarrativa, ordenarAPA } from "../referencias.js";
import { docx } from "../oficina.js";
import { marcadoHTML } from "../marcado.js";
import { vacioSinProyecto } from "./idea.js";
import { abrirClaude } from "./claude.js";

let actual = null; // id de la sección abierta
let previa = "no"; // no | seccion | todo
let espera = null;

const seccionActual = (p) => {
  const ss = seccionesDe(p);
  if (!actual || !ss.some((s) => s.id === actual)) actual = preferencia(`seccion:${p.id}`, null);
  if (!ss.some((s) => s.id === actual)) actual = ss[0]?.id || null;
  return ss.find((s) => s.id === actual) || null;
};

export function irASeccion(id) {
  actual = id;
  const p = proyectoActivo();
  if (p) guardarPreferencia(`seccion:${p.id}`, id);
  pintarBorrador();
}

function barra(n, meta) {
  if (!meta) return "";
  const x = Math.min(1, n / meta);
  return `<span class="barra-avance mini-barra"><span class="mv-llena" style="width:${Math.round(x * 100)}%"></span></span>`;
}

function listaSecciones(p, s) {
  const abiertos = (id) => comentariosDe(p).filter((c) => c.seccion === id && c.estado !== "resuelto").length;
  return seccionesDe(p).map((x, i, todas) => {
    const n = palabras(x.md);
    const c = abiertos(x.id);
    return `<div class="sec-fila${x.id === s?.id ? " activa" : ""}" data-sec="${x.id}">
      <button type="button" class="sec-elegir" data-sec-ir="${x.id}">
        <span class="punto-estado" data-estado="${escapar(x.estado)}" title="${escapar(ESTADOS_SECCION[x.estado] || "")}"></span>
        <span class="sec-nombre">${escapar(x.titulo || "Sin título")}</span>
        ${c ? `<span class="burbuja" title="Comentarios abiertos">${c}</span>` : ""}
        <small>${n.toLocaleString("es-CO")}${x.meta ? ` / ${x.meta.toLocaleString("es-CO")}` : ""}</small>
        ${barra(n, x.meta)}
      </button>
      <span class="sec-mover">
        <button type="button" class="boton-mini" data-mover="-1" ${i === 0 ? "disabled" : ""} aria-label="Subir">↑</button>
        <button type="button" class="boton-mini" data-mover="1" ${i === todas.length - 1 ? "disabled" : ""} aria-label="Bajar">↓</button>
      </span>
    </div>`;
  }).join("");
}

function comentarios(p, s) {
  const cs = comentariosDe(p).filter((c) => c.seccion === s.id).sort((a, b) => (a.estado === "resuelto") - (b.estado === "resuelto") || String(b.creado).localeCompare(String(a.creado)));
  return `<section class="comentarios">
    <h3 class="subtitulo">Comentarios ${cs.length ? `<span class="contador">${cs.filter((c) => c.estado !== "resuelto").length} abiertos</span>` : ""}</h3>
    ${cs.map((c) => `<div class="comentario${c.estado === "resuelto" ? " resuelto" : ""}" data-comentario="${c.id}">
      <div class="comentario-cabeza"><b>${c.autor === "claude" ? "Claude" : "Tú"}</b><small>${escapar(fechaCorta(c.creado))}</small><div class="espaciador"></div>
        <button type="button" class="enlace" data-coment="${c.estado === "resuelto" ? "reabrir" : "resolver"}">${c.estado === "resuelto" ? "Reabrir" : "Resolver"}</button>
        ${c.autor !== "claude" ? `<button type="button" class="enlace peligro" data-coment="borrar">Borrar</button>` : ""}</div>
      ${c.cita ? `<blockquote>${escapar(c.cita)}</blockquote>` : ""}
      <p>${escapar(c.texto)}</p>
    </div>`).join("") || `<p class="vacio">Sin comentarios. Puedes dejarte notas o pedirle a Claude que lea la sección.</p>`}
    <form class="fila-agregar" id="form-comentario"><input type="text" name="texto" class="buscador" placeholder="Anota algo para después (o selecciona texto antes, para citarlo)"><button class="boton" type="submit">Anotar</button></form>
  </section>`;
}

export function pintarBorrador() {
  const el = $("#vista-borrador");
  const p = proyectoActivo();
  if (!p) { el.innerHTML = vacioSinProyecto("El borrador se arma por secciones, con metas de palabras."); return; }
  const ss = seccionesDe(p);
  const s = seccionActual(p);
  const total = ss.reduce((n, x) => n + palabras(x.md), 0);
  const meta = ss.reduce((n, x) => n + (Number(x.meta) || 0), 0);
  el.innerHTML = `
    ${s && previa !== "no" ? `<div class="mv-progreso" aria-hidden="true"></div>` : ""}
    <div class="cabeza">
      <h1>Borrador</h1>
      <span class="contador" id="total-palabras">${total.toLocaleString("es-CO")}${meta ? ` de ${meta.toLocaleString("es-CO")}` : ""} palabras</span>
      <div class="espaciador"></div>
      <button type="button" class="boton" data-borrador="claude">Comentarios de Claude</button>
      <details class="desplegable">
        <summary class="boton primario">Exportar ▾</summary>
        <div class="desplegable-panel">
          <button type="button" class="boton fantasma" data-exportar="word">Word con formato APA 7</button>
          <button type="button" class="boton fantasma" data-exportar="md">Markdown (.md)</button>
          <p class="ayuda-chica">El Word sale con portada de estudiante, Times New Roman 12, doble espacio, número de página y la lista de referencias con sangría francesa.</p>
        </div>
      </details>
    </div>
    <div class="borrador">
      <aside class="panel-secciones">
        <select class="solo-movil selector-seccion" id="selector-seccion" aria-label="Sección">${ss.map((x) => `<option value="${x.id}" ${x.id === s?.id ? "selected" : ""}>${escapar(x.titulo || "Sin título")} · ${palabras(x.md)}${x.meta ? `/${x.meta}` : ""}</option>`).join("")}</select>
        <div class="solo-escritorio lista-secciones">${listaSecciones(p, s)}</div>
        <button type="button" class="boton chico" data-borrador="agregar-seccion">+ Sección</button>
      </aside>
      ${s ? `<div class="editor-caja" data-seccion="${s.id}">
        <div class="editor-cabeza">
          <input type="text" class="titulo-seccion-input" id="titulo-seccion" value="${escapar(s.titulo)}" aria-label="Título de la sección">
          <select id="estado-seccion" aria-label="Estado">${Object.entries(ESTADOS_SECCION).map(([k, t]) => `<option value="${k}" ${s.estado === k ? "selected" : ""}>${t}</option>`).join("")}</select>
          <label class="meta-campo">Meta <input type="text" inputmode="numeric" id="meta-seccion" value="${escapar(s.meta || "")}" aria-label="Meta de palabras"></label>
          <button type="button" class="boton boton-icono chico peligro" data-borrador="borrar-seccion" title="Borrar sección" aria-label="Borrar sección">✕</button>
        </div>
        <div class="herramientas" role="toolbar" aria-label="Formato">
          <button type="button" class="boton chico primario" data-borrador="citar" title="Insertar una cita">Citar</button>
          <button type="button" class="boton chico" data-formato="negrita" title="Negrita"><b>N</b></button>
          <button type="button" class="boton chico" data-formato="cursiva" title="Cursiva"><i>K</i></button>
          <button type="button" class="boton chico" data-formato="bloque" title="Cita textual en bloque (40 palabras o más)">❝ Bloque</button>
          <button type="button" class="boton chico" data-formato="subtitulo" title="Subtítulo">Subtítulo</button>
          <div class="espaciador"></div>
          <div class="segmentado" role="group" aria-label="Vista previa">
            <button type="button" data-previa="no" aria-pressed="${previa === "no"}">Escribir</button>
            <button type="button" data-previa="seccion" aria-pressed="${previa === "seccion"}">Ver sección</button>
            <button type="button" data-previa="todo" aria-pressed="${previa === "todo"}">Ver todo</button>
          </div>
        </div>
        <textarea id="editor" class="editor${previa !== "no" ? " oculto" : ""}" spellcheck="true" lang="es" placeholder="Escribe aquí. Cita así: [@clave] o [@clave, p. 23] o, en narrativa, @clave. Párrafos separados por una línea en blanco.">${escapar(s.md)}</textarea>
        <div id="previa" class="previa${previa === "no" ? " oculto" : ""}">${previa !== "no" ? vistaPrevia(p, s) : ""}</div>
        <p class="editor-pie" id="editor-pie">${pieEditor(s)}</p>
        ${comentarios(p, s)}
      </div>` : `<div class="vacio-grande"><b>Sin secciones</b><p>Agrega la primera.</p></div>`}
    </div>`;
}

function pieEditor(s) {
  const n = palabras(s.md);
  const faltan = armarBorrador([s], estado.refs).faltan;
  return `${n.toLocaleString("es-CO")} palabras${s.meta ? ` de ${Number(s.meta).toLocaleString("es-CO")}` : ""}`
    + (faltan.length ? ` · <span class="error-form">No encuentro: ${faltan.map((k) => `@${escapar(k)}`).join(", ")}</span>` : "");
}

function vistaPrevia(p, s) {
  const ss = previa === "todo" ? seccionesDe(p) : [s];
  const b = armarBorrador(ss, estado.refs);
  const cuerpo = b.secciones.map((x, i) => `${previa === "todo" ? `<h2 id="previa-${i}">${escapar(x.titulo)}</h2>` : ""}${marcadoHTML(x.md) || `<p class="vacio">Sección vacía.</p>`}`).join("");
  const refs = b.referencias.length
    ? `<h2 class="refs-titulo" id="previa-refs">Referencias</h2>${b.referencias.map(({ partes }) => `<p class="ref-apa">${partes.map((x) => (x.i ? `<i>${escapar(x.t)}</i>` : escapar(x.t))).join("")}</p>`).join("")}`
    : "";
  // En «Ver todo», un índice que marca solo la sección que estás leyendo (y lleva a cualquiera).
  const indice = previa === "todo" && b.secciones.length > 1
    ? `<nav class="mv-indice indice-previa" aria-label="Índice del borrador">${b.secciones.map((x, i) => `<a href="#previa-${i}">${escapar(x.titulo || "Sin título")}</a>`).join("")}${refs ? `<a href="#previa-refs">Referencias</a>` : ""}</nav>`
    : "";
  return `${indice}<div class="papel">${previa === "todo" ? `<h1 class="papel-titulo">${escapar(p.titulo)}</h1>` : ""}${cuerpo}${refs}</div>`;
}

function guardarEditor() {
  const p = proyectoActivo();
  const caja = $(".editor-caja");
  if (!p || !caja) return;
  const s = estado.datos.secciones.find((x) => x.id === caja.dataset.seccion);
  if (!s) return;
  s.md = $("#editor").value;
  s.actualizado = new Date().toISOString();
  if (s.estado === "idea" && palabras(s.md) > 30) s.estado = "borrador";
  p.actualizado = s.actualizado;
  guardar();
}

function envolver(antes, despues = antes, porDefecto = "texto") {
  const t = $("#editor");
  const [a, b] = [t.selectionStart, t.selectionEnd];
  const sel = t.value.slice(a, b) || porDefecto;
  t.setRangeText(antes + sel + despues, a, b, "end");
  t.focus();
  t.dispatchEvent(new Event("input", { bubbles: true }));
}
function alInicioDeLinea(prefijo) {
  const t = $("#editor");
  const a = t.value.lastIndexOf("\n", t.selectionStart - 1) + 1;
  t.setRangeText(prefijo, a, a, "end");
  t.focus();
  t.dispatchEvent(new Event("input", { bubbles: true }));
}

// ---------- citar ----------
let posCita = null;
let elegidas = [];
let alcance = "proyecto";
function abrirCitar() {
  const t = $("#editor");
  posCita = t ? [t.selectionStart, t.selectionEnd] : null;
  elegidas = [];
  const f = $("#form-citar");
  f.reset();
  alcance = fuentesDe(proyectoActivo()).length ? "proyecto" : "todas";
  pintarCitar();
  $("#dialogo-citar").showModal();
  f.q.focus();
}
function pintarCitar() {
  const f = $("#form-citar");
  for (const b of $("#citar-alcance").children) b.setAttribute("aria-pressed", String(b.dataset.alcance === alcance));
  const base = alcance === "proyecto" ? fuentesDe(proyectoActivo()) : estado.refs;
  const q = plano2(f.q.value);
  const lista = ordenarAPA(base).filter((r) => !q || q.split(" ").every((w) => plano2(`${r.clave} ${apaTexto(r)}`).includes(w))).slice(0, 60);
  $("#citar-lista").innerHTML = lista.length ? lista.map((r) => `<button type="button" class="candidato mv-vivo" data-citar="${escapar(r.id)}" aria-pressed="${elegidas.includes(r.id)}">
      <span>${escapar(citaParentetica([{ ref: r }]))} <code class="clave">@${escapar(r.clave)}</code></span><small>${escapar(r.titulo)}</small></button>`).join("")
    : `<p class="vacio">${estado.biblioteca.estado === "sin-app" ? "Abre tu Biblioteca una vez en este dispositivo para ver tus referencias." : base.length ? "Nada con esa búsqueda." : alcance === "proyecto" ? "Este proyecto aún no tiene fuentes. Mira en «Todas tus referencias»." : "Tu Biblioteca aún no tiene referencias."}</p>`;
  const refs = elegidas.map((id) => estado.refs.find((r) => r.id === id)).filter(Boolean);
  const pag = f.pagina.value.trim();
  const narrativa = f.forma.value === "narrativa";
  $("#citar-elegidas").textContent = refs.length ? `Quedará así: ${narrativa ? citaNarrativa({ ref: refs[0], pagina: pag }) : citaParentetica(refs.map((ref, i) => ({ ref, pagina: i === refs.length - 1 ? pag : "" })))}${narrativa && refs.length > 1 ? " (la narrativa usa solo la primera)" : ""}` : "Elige una o varias.";
  $("#boton-citar-ok").disabled = !refs.length;
}
function insertarCita() {
  const f = $("#form-citar");
  const refs = elegidas.map((id) => estado.refs.find((r) => r.id === id)).filter(Boolean);
  if (!refs.length) return;
  const pag = f.pagina.value.trim();
  const texto = f.forma.value === "narrativa"
    ? `@${refs[0].clave}${pag ? ` [${pag}]` : ""}`
    : `[${refs.map((r, i) => `@${r.clave}${i === refs.length - 1 && pag ? `, ${pag}` : ""}`).join("; ")}]`;
  const t = $("#editor");
  if (!t) return;
  const [a, b] = posCita || [t.value.length, t.value.length];
  const antes = t.value.slice(0, a);
  t.setRangeText((antes && !/\s$/.test(antes) && !texto.startsWith("@") ? " " : antes && !/\s$/.test(antes) ? " " : "") + texto, a, b, "end");
  t.focus();
  t.dispatchEvent(new Event("input", { bubbles: true }));
}

// ---------- exportar ----------
function documento(p) {
  const ss = seccionesDe(p);
  const b = armarBorrador(ss, estado.refs);
  return { b, ss };
}
function exportar(tipo) {
  const p = proyectoActivo();
  clearTimeout(espera);
  if ($("#editor")) guardarEditor();
  const { b } = documento(p);
  if (b.faltan.length && !confirm(`No encuentro ${b.faltan.length === 1 ? "esta cita" : "estas citas"} en tu Biblioteca: ${b.faltan.map((k) => "@" + k).join(", ")}. Saldrán marcadas en el documento. ¿Exportar igual?`)) return;
  const a = estado.datos.ajustes;
  const nombre = nombreArchivo(p.titulo);
  if (tipo === "word") {
    descargar(docx({
      titulo: p.titulo, autor: a.autor, institucion: a.institucion, curso: a.curso, profesor: a.profesor, fecha: fechaLarga(),
      secciones: b.secciones.map((x) => ({ titulo: x.titulo, md: x.md, sinTitulo: /^introducci[oó]n$/i.test(x.titulo.trim()) })),
      referencias: b.referencias.map((x) => x.partes),
    }), `${nombre}.docx`);
    toast(!a.autor ? "Word listo. Tip: escribe tu nombre y curso en Ajustes para la portada." : "Word listo");
  } else {
    const md = [`# ${p.titulo}`, ...b.secciones.map((x) => `## ${x.titulo}\n\n${x.md}`), b.referencias.length ? `## Referencias\n\n${b.citadas.length ? ordenarAPA(b.citadas).map((r) => apaMarkdown(r)).join("\n\n") : ""}` : ""].filter(Boolean).join("\n\n");
    descargar(new Blob([md + "\n"], { type: "text/markdown" }), `${nombre}.md`);
  }
}

export function iniciarBorrador() {
  const el = $("#vista-borrador");
  el.addEventListener("input", (e) => {
    const p = proyectoActivo();
    if (!p) return;
    if (e.target.id === "editor") {
      clearTimeout(espera);
      espera = setTimeout(() => {
        guardarEditor();
        const s = estado.datos.secciones.find((x) => x.id === actual);
        if (s && $("#editor-pie")) $("#editor-pie").innerHTML = pieEditor(s);
        const ss = seccionesDe(p);
        const total = ss.reduce((n, x) => n + palabras(x.md), 0);
        const meta = ss.reduce((n, x) => n + (Number(x.meta) || 0), 0);
        if ($("#total-palabras")) $("#total-palabras").textContent = `${total.toLocaleString("es-CO")}${meta ? ` de ${meta.toLocaleString("es-CO")}` : ""} palabras`;
        const fila = $(`.sec-fila[data-sec="${actual}"] small`);
        if (fila && s) fila.textContent = `${palabras(s.md).toLocaleString("es-CO")}${s.meta ? ` / ${Number(s.meta).toLocaleString("es-CO")}` : ""}`;
      }, 700);
    }
  });
  el.addEventListener("change", (e) => {
    const p = proyectoActivo();
    const s = estado.datos.secciones.find((x) => x.id === actual);
    if (!p) return;
    if (e.target.id === "selector-seccion") { irASeccion(e.target.value); return; }
    if (!s) return;
    if (e.target.id === "titulo-seccion") s.titulo = e.target.value.trim() || "Sin título";
    else if (e.target.id === "estado-seccion") s.estado = e.target.value;
    else if (e.target.id === "meta-seccion") s.meta = Number(String(e.target.value).replace(/\D/g, "")) || null;
    else return;
    s.actualizado = new Date().toISOString();
    guardar();
    pintarBorrador();
  });
  el.addEventListener("click", (e) => {
    const p = proyectoActivo();
    if (!p) return;
    const ir = e.target.closest("[data-sec-ir]");
    const mov = e.target.closest("[data-mover]");
    const ac = e.target.closest("[data-borrador]");
    const fo = e.target.closest("[data-formato]");
    const pv = e.target.closest("[data-previa]");
    const ex = e.target.closest("[data-exportar]");
    const co = e.target.closest("[data-coment]");
    const ind = e.target.closest(".indice-previa a");
    if (ind) {
      // Va a la sección sin cambiar la dirección (#borrador), que la app usa para saber la pestaña.
      e.preventDefault();
      const destino = document.getElementById(ind.getAttribute("href").slice(1));
      const suave = document.documentElement.dataset.movimiento === "completo";
      destino?.scrollIntoView({ behavior: suave ? "smooth" : "auto", block: "start" });
      return;
    }
    if (ir) { clearTimeout(espera); if ($("#editor")) guardarEditor(); irASeccion(ir.dataset.secIr); }
    else if (mov) {
      const ss = seccionesDe(p);
      const i = ss.findIndex((x) => x.id === mov.closest("[data-sec]").dataset.sec);
      const j = i + Number(mov.dataset.mover);
      if (j < 0 || j >= ss.length) return;
      [ss[i], ss[j]] = [ss[j], ss[i]];
      ss.forEach((x, k) => { x.orden = k; });
      guardar();
      pintarBorrador();
    } else if (fo) {
      const f = fo.dataset.formato;
      if (f === "negrita") envolver("**");
      else if (f === "cursiva") envolver("*");
      else if (f === "bloque") alInicioDeLinea("> ");
      else if (f === "subtitulo") alInicioDeLinea("## ");
    } else if (pv) {
      clearTimeout(espera);
      if ($("#editor")) guardarEditor();
      previa = pv.dataset.previa;
      pintarBorrador();
    } else if (ex) { ex.closest("details").open = false; exportar(ex.dataset.exportar); }
    else if (co) {
      const c = estado.datos.comentarios.find((x) => x.id === co.closest("[data-comentario]").dataset.comentario);
      if (!c) return;
      if (co.dataset.coment === "borrar") estado.datos.comentarios = estado.datos.comentarios.filter((x) => x.id !== c.id);
      else c.estado = co.dataset.coment === "resolver" ? "resuelto" : "abierto";
      guardar();
      pintarBorrador();
    } else if (ac) {
      const a = ac.dataset.borrador;
      if (a === "citar") abrirCitar();
      else if (a === "claude") abrirClaude("seccion", { seccion: actual });
      else if (a === "agregar-seccion") {
        const t = prompt("Nombre de la nueva sección", "Nueva sección");
        if (!t) return;
        const ss = seccionesDe(p);
        const s = { id: nuevoId(), proyecto: p.id, titulo: t.trim() || "Sin título", orden: ss.length, md: "", meta: null, estado: "idea", actualizado: new Date().toISOString() };
        estado.datos.secciones.push(s);
        guardar();
        irASeccion(s.id);
      } else if (a === "borrar-seccion") {
        const s = estado.datos.secciones.find((x) => x.id === actual);
        if (!s || !confirm(`¿Borrar la sección «${s.titulo}»${palabras(s.md) ? ` y sus ${palabras(s.md)} palabras` : ""}?`)) return;
        estado.datos.secciones = estado.datos.secciones.filter((x) => x.id !== s.id);
        estado.datos.comentarios = estado.datos.comentarios.filter((x) => x.seccion !== s.id);
        actual = null;
        guardar();
        pintarBorrador();
      }
    }
  });
  el.addEventListener("submit", (e) => {
    if (e.target.id !== "form-comentario") return;
    e.preventDefault();
    const texto = e.target.texto.value.trim();
    if (!texto) return;
    const t = $("#editor");
    const cita = t && t.selectionEnd > t.selectionStart ? t.value.slice(t.selectionStart, t.selectionEnd).slice(0, 300) : "";
    estado.datos.comentarios.push({ id: nuevoId(), proyecto: proyectoActivo().id, seccion: actual, autor: "yo", cita, texto, estado: "abierto", creado: new Date().toISOString() });
    guardar();
    pintarBorrador();
  });
  // Atajo: Ctrl/Cmd + Mayús + C abre «Citar»
  document.addEventListener("keydown", (e) => {
    if (e.target.id === "editor" && (e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === "c") { e.preventDefault(); abrirCitar(); }
  });
  // Diálogo de citar
  const f = $("#form-citar");
  f.addEventListener("input", pintarCitar);
  $("#citar-alcance").addEventListener("click", (e) => { const b = e.target.closest("[data-alcance]"); if (b) { alcance = b.dataset.alcance; pintarCitar(); } });
  $("#citar-lista").addEventListener("click", (e) => {
    const b = e.target.closest("[data-citar]");
    if (!b) return;
    const id = b.dataset.citar;
    elegidas = elegidas.includes(id) ? elegidas.filter((x) => x !== id) : [...elegidas, id];
    pintarCitar();
  });
  f.addEventListener("submit", (e) => {
    e.preventDefault();
    insertarCita();
    $("#dialogo-citar").close();
  });
}
