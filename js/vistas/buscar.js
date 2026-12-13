// Buscar: PubMed y OpenAlex con la cadena del proyecto. Cada resultado se incluye (va a la Biblioteca, en la colección
// del proyecto), se deja en «quizás» o se descarta con un motivo. Todo queda en un registro para escribir el Método.
import { estado, $, escapar, guardar, toast, nuevoId, proyectoActivo, fuentesDe, busquedasDe, copiar, fechaCorta } from "../nucleo.js";
import { buscarPubMed, buscarOpenAlex } from "../academico.js";
import { listaAutoresAPA, normalizarDOI, normalizarPMID, duplicadoDe, textoPlano as plano } from "../referencias.js";
import { urlApp } from "../otras-apps.js";
import { incluirEnBiblioteca } from "../biblio.js";
import { vacioSinProyecto } from "./idea.js";
import { abrirClaude } from "./claude.js";

const POR_PAGINA = 20;
let r = { fuente: null, consulta: "", total: 0, pagina: 1, resultados: [], busqueda: null, traduccion: "", cargando: false, error: "" };
let fuente = "pubmed";
let soloAbiertos = false;
let orden = "relevance";

const MOTIVOS_BASE = ["No trata mi tema", "Otra población", "Otro diseño o tipo de estudio", "Sin texto completo", "Repetido"];
const claveDe = (x) => (normalizarPMID(x.pmid) ? `pmid:${normalizarPMID(x.pmid)}` : normalizarDOI(x.doi) ? `doi:${normalizarDOI(x.doi)}` : `t:${plano(x.titulo).slice(0, 80)}`);

export function avisoBiblioteca() {
  const b = estado.biblioteca;
  const enlace = `<a class="boton chico" href="${escapar(urlApp("biblioteca", "#referencias"))}" target="_blank" rel="noopener">Abrir Biblioteca</a>`;
  if (b.estado === "sin-app") return `<div class="aviso alerta"><p>Las fuentes se guardan en tu Biblioteca, y aún no la has abierto en este dispositivo. Ábrela una vez y vuelve.</p>${enlace}</div>`;
  if (b.estado === "sin-conectar") return `<div class="aviso"><p>Tu Biblioteca no está conectada a GitHub en este dispositivo: lo que incluyas se queda aquí hasta que la conectes.</p>${enlace}</div>`;
  if (b.estado === "sin-clave") return `<div class="aviso"><p>Escribe la contraseña de tu Biblioteca allá una vez: así lo que incluyas desde aquí sube solo.</p>${enlace}</div>`;
  if (b.estado === "error") return `<div class="aviso alerta"><p>No pude leer tu Biblioteca: ${escapar(b.motivo)}</p></div>`;
  return "";
}

function vistoDe(p, x) {
  const k = claveDe(x);
  for (const b of busquedasDe(p)) { const v = b.vistos.find((y) => y.id === k); if (v) return v; }
  return null;
}

function tarjeta(x, i, p) {
  const enProyecto = fuentesDe(p).some((y) => duplicadoDe(x, [y]));
  const enBib = !enProyecto && duplicadoDe(x, estado.refs);
  const v = vistoDe(p, x);
  const enlace = x.doi ? `https://doi.org/${normalizarDOI(x.doi)}` : x.pmid ? `https://pubmed.ncbi.nlm.nih.gov/${normalizarPMID(x.pmid)}/` : x.url || "";
  const autores = listaAutoresAPA((x.autores || []).slice(0, 3)) + ((x.autores || []).length > 3 ? " et al." : "");
  const decision = enProyecto ? `<span class="insignia bien">✓ En el proyecto</span>`
    : v ? `<span class="insignia ${v.decision === "incluir" ? "bien" : v.decision === "quizas" ? "cuidado" : ""}">${v.decision === "incluir" ? "✓ Incluida" : v.decision === "quizas" ? "Quizás" : `Descartada${v.motivo ? `: ${escapar(v.motivo)}` : ""}`}</span>`
    : "";
  return `<article class="resultado mv-aparece" data-i="${i}">
    <h3>${enlace ? `<a href="${escapar(enlace)}" target="_blank" rel="noopener">${escapar(x.titulo)}</a>` : escapar(x.titulo)}</h3>
    <p class="resultado-meta">${escapar(autores || "Sin autores")} · ${escapar(x.anio || "s. f.")}${x.revista ? ` · <i>${escapar(x.revista)}</i>` : ""}${x.tipoEstudio ? ` · ${escapar(x.tipoEstudio)}` : ""}</p>
    ${x.resumen ? `<details class="resumen"><summary>Resumen</summary><p>${escapar(x.resumen)}</p></details>` : `<p class="ayuda-chica">Sin resumen en la base.</p>`}
    <div class="resultado-pie">
      ${decision}${enBib ? `<span class="insignia">Ya está en tu Biblioteca</span>` : ""}
      <div class="espaciador"></div>
      ${enProyecto ? "" : `<button type="button" class="boton chico primario" data-decidir="incluir">Incluir</button>
      <button type="button" class="boton chico" data-decidir="quizas">Quizás</button>
      <button type="button" class="boton chico" data-decidir="descartar">Descartar</button>`}
    </div>
    <div class="motivos oculto"></div>
  </article>`;
}

function registro(p) {
  const bs = busquedasDe(p);
  if (!bs.length) return `<p class="vacio">Aún no hay búsquedas en este proyecto.</p>`;
  const cuenta = (b, d) => b.vistos.filter((v) => v.decision === d).length;
  return `<div class="tabla-caja"><table class="tabla-simple">
    <thead><tr><th>Fecha</th><th>Base</th><th>Búsqueda</th><th>Resultados</th><th>Incluidas</th><th>Quizás</th><th>Descartadas</th></tr></thead>
    <tbody>${bs.map((b) => `<tr><td>${escapar(fechaCorta(b.fecha))}</td><td>${b.fuente === "pubmed" ? "PubMed" : b.fuente === "openalex" ? "OpenAlex" : escapar(b.fuente)}</td>
      <td class="celda-consulta" title="${escapar(b.consulta)}">${escapar(b.consulta.length > 90 ? b.consulta.slice(0, 90) + "…" : b.consulta)}</td>
      <td>${(b.total || 0).toLocaleString("es-CO")}</td><td>${cuenta(b, "incluir")}</td><td>${cuenta(b, "quizas")}</td><td>${cuenta(b, "descartar")}</td></tr>`).join("")}</tbody>
  </table></div>
  <div class="botones-fila"><button type="button" class="boton" data-buscar="resumen-metodo">Copiar resumen para el Método</button></div>`;
}

function pendientesQuizas(p) {
  const out = [];
  for (const b of busquedasDe(p)) for (const v of b.vistos) if (v.decision === "quizas" && v.datos) out.push({ b, v });
  return out;
}

export function pintarBuscar() {
  const el = $("#vista-buscar");
  const p = proyectoActivo();
  if (!p) { el.innerHTML = vacioSinProyecto("Las búsquedas salen de los conceptos que escribas en Idea."); return; }
  const cadena = p.cadenas[fuente] || "";
  const quizas = pendientesQuizas(p);
  const hayMas = r.fuente === fuente && r.resultados.length < r.total;
  el.innerHTML = `
    <div class="cabeza">
      <h1>Buscar</h1>
      <div class="segmentado" role="group" aria-label="Base">
        <button type="button" data-fuente="pubmed" aria-pressed="${fuente === "pubmed"}">PubMed</button>
        <button type="button" data-fuente="openalex" aria-pressed="${fuente === "openalex"}">OpenAlex</button>
      </div>
      <div class="espaciador"></div>
      <button class="boton" data-buscar="claude">Con Claude (Consensus y PubMed)</button>
    </div>
    ${avisoBiblioteca()}
    <form class="tarjeta form-busqueda" id="form-busqueda">
      <label class="campo"><span>${fuente === "pubmed" ? "Cadena de PubMed (acepta [tiab], [MeSH Terms], AND, OR)" : "Búsqueda en OpenAlex (todas las disciplinas e idiomas)"}</span>
        <textarea name="consulta" rows="3" spellcheck="false" placeholder="Escribe conceptos en Idea o una búsqueda aquí">${escapar(cadena)}</textarea></label>
      <div class="fila-filtros">
        ${fuente === "pubmed"
          ? `<label class="campo campo-corto"><span>Orden</span><select name="orden"><option value="relevance" ${orden === "relevance" ? "selected" : ""}>Relevancia</option><option value="pub_date" ${orden === "pub_date" ? "selected" : ""}>Más recientes</option></select></label>`
          : `<label class="campo campo-corto"><span>Desde el año</span><input type="text" inputmode="numeric" name="desde" value="${escapar(p.filtros.desde)}"></label>
             <label class="check"><input type="checkbox" name="abiertos" ${soloAbiertos ? "checked" : ""}> Solo de acceso abierto</label>`}
        <div class="espaciador"></div>
        <button type="submit" class="boton primario" ${r.cargando ? "disabled" : ""}>${r.cargando ? "Buscando…" : "Buscar"}</button>
      </div>
      ${r.traduccion && r.fuente === "pubmed" && fuente === "pubmed" ? `<details class="ayuda-chica"><summary>Cómo la entendió PubMed</summary><code>${escapar(r.traduccion)}</code></details>` : ""}
    </form>
    ${r.error ? `<div class="aviso alerta"><p>${escapar(r.error)}</p></div>` : ""}
    ${r.fuente === fuente && r.busqueda ? `<p class="resumen-chico">${r.total.toLocaleString("es-CO")} resultados · viendo ${r.resultados.length}</p>` : ""}
    <div class="lista-resultados">${r.fuente === fuente ? r.resultados.map((x, i) => tarjeta(x, i, p)).join("") : ""}</div>
    ${hayMas ? `<div class="botones-fila centrado"><button type="button" class="boton" data-buscar="mas" ${r.cargando ? "disabled" : ""}>Ver ${POR_PAGINA} más</button></div>` : ""}
    ${quizas.length ? `<h2 class="titulo-seccion">Quizás <span class="contador">${quizas.length}</span></h2>
      <div class="lista-quizas">${quizas.map(({ v }) => `<div class="fila-quizas mv-aparece" data-quizas="${escapar(v.id)}"><div><b>${escapar(v.titulo)}</b><small>${escapar([v.datos.autores?.[0]?.apellido, v.datos.anio].filter(Boolean).join(", "))}</small></div>
        <button type="button" class="boton chico primario" data-quizas-decidir="incluir">Incluir</button><button type="button" class="boton chico" data-quizas-decidir="descartar">Descartar</button></div>`).join("")}</div>` : ""}
    <h2 class="titulo-seccion">Registro de búsquedas</h2>
    ${registro(p)}`;
}

async function buscar({ mas = false } = {}) {
  const p = proyectoActivo();
  const f = $("#form-busqueda");
  const consulta = f.consulta.value.trim();
  if (!consulta) { toast("Escribe una búsqueda o conceptos en Idea"); return; }
  if (fuente === "openalex") { soloAbiertos = !!f.abiertos?.checked; }
  else orden = f.orden?.value || "relevance";
  if (!mas) r = { fuente, consulta, total: 0, pagina: 1, resultados: [], busqueda: null, traduccion: "", cargando: true, error: "" };
  else { r.cargando = true; r.pagina += 1; }
  pintarBuscar();
  try {
    const res = fuente === "pubmed"
      ? await buscarPubMed(consulta, { max: POR_PAGINA, desde: (r.pagina - 1) * POR_PAGINA, orden })
      : await buscarOpenAlex(consulta, { max: POR_PAGINA, pagina: r.pagina, desdeAnio: (f.desde?.value || "").trim(), soloAbiertos });
    r.total = res.total;
    r.traduccion = res.traduccion || "";
    r.resultados.push(...res.resultados);
    if (!mas) {
      const b = { id: nuevoId(), proyecto: p.id, fuente, consulta, fecha: new Date().toISOString(), total: res.total, vistos: [] };
      estado.datos.busquedas.push(b);
      r.busqueda = b.id;
      guardar();
    }
  } catch (e) {
    r.error = `${e.message || e} Puedes copiar la cadena y buscar en la web de ${fuente === "pubmed" ? "PubMed" : "OpenAlex"}, o pedírselo a Claude.`;
    if (mas) r.pagina -= 1;
  }
  r.cargando = false;
  pintarBuscar();
}

function anotar(p, x, decision, motivo = "") {
  let b = estado.datos.busquedas.find((y) => y.id === r.busqueda) || busquedasDe(p)[0];
  if (!b) return;
  const k = claveDe(x);
  // Si ya se decidió en otra búsqueda, se cambia allá (cada artículo cuenta una vez)
  for (const y of busquedasDe(p)) if (y.vistos.some((v) => v.id === k)) { b = y; break; }
  b.vistos = b.vistos.filter((v) => v.id !== k);
  const v = { id: k, titulo: x.titulo, decision, motivo, en: new Date().toISOString() };
  if (decision === "quizas") v.datos = x;
  b.vistos.push(v);
  guardar();
}

async function incluir(p, x) {
  try {
    const res = await incluirEnBiblioteca(x, p, { fuente: x._fuente || (fuente === "pubmed" ? "PubMed" : "OpenAlex") });
    anotar(p, x, "incluir");
    toast(`${res.nueva ? "Agregada a tu Biblioteca" : "Ya estaba en tu Biblioteca: la sumé al proyecto"} como @${res.ref.clave}.${res.aviso ? ` Por ahora ${res.aviso}.` : ""}`);
  } catch (e) {
    toast(e.code === "SIN_APP" ? "Abre tu Biblioteca una vez en este dispositivo y vuelve a intentarlo" : `No pude guardarla: ${e.message || e}`);
  }
  pintarBuscar();
}

function mostrarMotivos(caja, alElegir) {
  const p = proyectoActivo();
  const motivos = [...new Set([...p.criterios.exclusion, ...MOTIVOS_BASE])];
  caja.innerHTML = `<span class="ayuda-chica">¿Por qué la descartas?</span><div class="chips">${motivos.map((m) => `<button type="button" class="chip chico" data-motivo="${escapar(m)}">${escapar(m)}</button>`).join("")}<button type="button" class="chip chico" data-motivo="">Sin motivo</button></div>`;
  caja.classList.remove("oculto");
  caja.onclick = (e) => { const b = e.target.closest("[data-motivo]"); if (b) alElegir(b.dataset.motivo); };
}

function resumenMetodo(p) {
  const bs = [...busquedasDe(p)].reverse();
  if (!bs.length) return "";
  const bases = [...new Set(bs.map((b) => (b.fuente === "pubmed" ? "PubMed" : b.fuente === "openalex" ? "OpenAlex" : b.fuente)))];
  const total = bs.reduce((n, b) => n + (b.total || 0), 0);
  const vistos = bs.flatMap((b) => b.vistos);
  const inc = vistos.filter((v) => v.decision === "incluir").length;
  const desc = vistos.filter((v) => v.decision === "descartar");
  const porMotivo = {};
  for (const v of desc) porMotivo[v.motivo || "sin motivo anotado"] = (porMotivo[v.motivo || "sin motivo anotado"] || 0) + 1;
  const fechas = [fechaCorta(bs[0].fecha), fechaCorta(bs.at(-1).fecha)];
  const listaMotivos = Object.entries(porMotivo).sort((a, b) => b[1] - a[1]).map(([m, n]) => `${m.charAt(0).toLowerCase() + m.slice(1)} (n = ${n})`).join(", ");
  return `Se hicieron ${bs.length} ${bs.length === 1 ? "búsqueda" : "búsquedas"} en ${bases.join(" y ")} ${fechas[0] === fechas[1] ? `el ${fechas[0]}` : `entre el ${fechas[0]} y el ${fechas[1]}`}, con la cadena: ${bs[0].consulta}. `
    + `Las búsquedas arrojaron ${total.toLocaleString("es-CO")} registros. Se revisaron por título y resumen ${vistos.length}; se incluyeron ${inc} y se excluyeron ${desc.length}${listaMotivos ? ` (${listaMotivos})` : ""}.`
    + (p.criterios.inclusion.length ? ` Los criterios de inclusión fueron: ${p.criterios.inclusion.join("; ").toLowerCase()}.` : "")
    + (p.criterios.exclusion.length ? ` Se excluyeron: ${p.criterios.exclusion.join("; ").toLowerCase()}.` : "");
}

export function iniciarBuscar() {
  const el = $("#vista-buscar");
  el.addEventListener("submit", (e) => { if (e.target.id === "form-busqueda") { e.preventDefault(); buscar(); } });
  el.addEventListener("input", (e) => {
    if (e.target.name !== "consulta") return;
    const p = proyectoActivo();
    p.cadenas[fuente] = e.target.value;
    p.cadenas.manual = true;
    clearTimeout(el._espera);
    el._espera = setTimeout(guardar, 600);
  });
  el.addEventListener("click", async (e) => {
    const p = proyectoActivo();
    if (!p) return;
    const fu = e.target.closest("[data-fuente]");
    const ac = e.target.closest("[data-buscar]");
    const de = e.target.closest("[data-decidir]");
    const qd = e.target.closest("[data-quizas-decidir]");
    if (fu) { fuente = fu.dataset.fuente; pintarBuscar(); }
    else if (ac?.dataset.buscar === "mas") buscar({ mas: true });
    else if (ac?.dataset.buscar === "claude") abrirClaude("buscar");
    else if (ac?.dataset.buscar === "resumen-metodo") toast((await copiar(resumenMetodo(p))) ? "Resumen copiado: pégalo en el Método y ajústalo" : "No pude copiar");
    else if (de) {
      const tarjetaEl = de.closest(".resultado");
      const x = r.resultados[Number(tarjetaEl.dataset.i)];
      const d = de.dataset.decidir;
      if (d === "incluir") { de.disabled = true; await incluir(p, x); }
      else if (d === "quizas") { anotar(p, x, "quizas"); pintarBuscar(); }
      else mostrarMotivos($(".motivos", tarjetaEl), (m) => { anotar(p, x, "descartar", m); pintarBuscar(); });
    } else if (qd) {
      const fila = qd.closest("[data-quizas]");
      const item = pendientesQuizas(p).find(({ v }) => v.id === fila.dataset.quizas);
      if (!item) return;
      if (qd.dataset.quizasDecidir === "incluir") {
        const prev = r.busqueda; r.busqueda = item.b.id;
        await incluir(p, item.v.datos);
        r.busqueda = prev;
      } else {
        let caja = $(".motivos", fila);
        if (!caja) { caja = document.createElement("div"); caja.className = "motivos"; fila.append(caja); }
        mostrarMotivos(caja, (m) => { const prev = r.busqueda; r.busqueda = item.b.id; anotar(p, item.v.datos, "descartar", m); r.busqueda = prev; pintarBuscar(); });
      }
    }
  });
}
