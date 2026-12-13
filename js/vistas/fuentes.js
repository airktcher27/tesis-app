// Fuentes: las referencias del proyecto (la colección «Tesis: …» de tu Biblioteca), su matriz y lo que propuso Claude.
import { estado, $, escapar, toast, proyectoActivo, fuentesDe, copiar, descargar, recargarRefs } from "../nucleo.js";
import { apaHTML, apaTexto, matrizLlena, MATRIZ, RELEVANCIA, COLUMNAS_MATRIZ, filaMatriz, bibtex, ris, listaReferencias, ordenarAPA, queEs, citaParentetica } from "../referencias.js";
import { porDOI, porPMID } from "../academico.js";
import { xlsx } from "../oficina.js";
import { urlApp } from "../otras-apps.js";
import { buscarEnEco, abrirEnEco, ecoPosible, NOMBRES_ECO } from "../eco.js";
import { incluirEnBiblioteca, quitarDelProyecto, guardarRefEnBiblioteca } from "../biblio.js";
import { nombreArchivo } from "../tesis.js";
import { vacioSinProyecto } from "./idea.js";
import { avisoBiblioteca } from "./buscar.js";
import { abrirClaude } from "./claude.js";

let pestana = "lista";
let filtro = "todas";
let ecoResultados = null;

// Lo que propone Claude queda escrito en la matriz y marcado en `propuesto` ({ campo: "claude" }) hasta que lo revises
// (el mismo formato que usa la Biblioteca). → [[campo, valor]]
const propuestas = (r) => Object.keys(r.propuesto || {}).filter((k) => r.propuesto[k]).map((k) => [k, (r.matriz || {})[k] ?? ""]).filter(([, v]) => String(v ?? "").trim());

function tarjeta(r) {
  const m = r.matriz || {};
  const llena = Math.round(matrizLlena(r) * 4);
  const prop = propuestas(r);
  const resumen = [m.diseno, m.muestra && `n = ${String(m.muestra).replace(/^n\s*=\s*/i, "")}`, m.pais].filter(Boolean).join(" · ");
  return `<article class="ref mv-aparece" data-ref="${escapar(r.id)}">
    <p class="ref-apa">${apaHTML(r)}</p>
    ${resumen || m.hallazgo ? `<p class="fuente-matriz">${resumen ? `<span>${escapar(resumen)}</span>` : ""}${m.hallazgo ? `<span class="hallazgo">${escapar(m.hallazgo)}</span>` : ""}</p>` : ""}
    ${prop.length ? `<div class="propuesta"><b>Claude propone para la matriz:</b><ul>${prop.map(([k, v]) => `<li><span>${escapar(MATRIZ.find(([c]) => c === k)?.[1] || k)}:</span> ${escapar(k === "relevancia" ? RELEVANCIA[v] || v : v)}</li>`).join("")}</ul>
      <div class="botones-fila"><button type="button" class="boton chico primario" data-fuente="aceptar">Aceptar</button><button type="button" class="boton chico" data-fuente="rechazar">Descartar</button></div></div>` : ""}
    <div class="ref-pie">
      <code class="clave">@${escapar(r.clave)}</code>
      <span class="insignias">
        ${r.verificado ? `<span class="insignia bien">✓ Comprobada</span>` : `<span class="insignia cuidado">Sin comprobar</span>`}
        <span class="insignia ${llena === 4 ? "bien" : ""}">Matriz ${llena}/4</span>
        ${m.relevancia && RELEVANCIA[m.relevancia] && m.relevancia !== "0" ? `<span class="insignia">Relevancia ${escapar(RELEVANCIA[m.relevancia].toLowerCase())}</span>` : ""}
        ${r.origen === "claude" ? `<span class="insignia">Propuesta por Claude</span>` : ""}
      </span>
      <div class="espaciador"></div>
      <button type="button" class="boton chico" data-fuente="cita">Copiar cita</button>
      <a class="boton chico" href="${escapar(urlApp("biblioteca", `#ref/${encodeURIComponent(r.id)}`))}" target="_blank" rel="noopener">Abrir en Biblioteca</a>
      <button type="button" class="boton chico fantasma" data-fuente="quitar" title="Sale del proyecto; sigue en tu Biblioteca">Quitar</button>
    </div>
  </article>`;
}

function tablaMatriz(refs) {
  const cols = [["poblacion", "Población"], ["muestra", "Muestra"], ["diseno", "Diseño"], ["instrumentos", "Instrumentos"], ["hallazgo", "Hallazgo principal"], ["limitaciones", "Limitaciones"], ["relevancia", "Relevancia"]];
  return `<div class="tabla-matriz-caja"><table class="tabla-matriz solo-lectura">
    <thead><tr><th class="fija">Fuente</th>${cols.map(([, t]) => `<th>${t}</th>`).join("")}</tr></thead>
    <tbody>${ordenarAPA(refs).map((r) => {
      const m = r.matriz || {};
      return `<tr><th class="fija">${escapar(citaParentetica([{ ref: r }]).replace(/^\(|\)$/g, ""))}<small>${escapar(r.titulo.length > 70 ? r.titulo.slice(0, 70) + "…" : r.titulo)}</small></th>
        ${cols.map(([k]) => { const v = k === "relevancia" ? (m[k] && m[k] !== "0" ? RELEVANCIA[m[k]] : "") : m[k]; const pv = (r.propuesto || {})[k] && v; return `<td class="${pv ? "propuesto" : ""}">${escapar(v ? `${v}${pv ? " (propuesto)" : ""}` : "")}</td>`; }).join("")}</tr>`;
    }).join("")}</tbody></table></div>
    <p class="ayuda-chica">Para editarla, ábrela en tu Biblioteca → Referencias → Matriz. Lo que dice «(propuesto)» lo sugirió Claude y aún no lo aceptas.</p>`;
}

export function pintarFuentes() {
  const el = $("#vista-fuentes");
  const p = proyectoActivo();
  if (!p) { el.innerHTML = vacioSinProyecto("Las fuentes que incluyas quedan en tu Biblioteca, agrupadas por proyecto."); return; }
  const todas = fuentesDe(p);
  const lista = todas.filter((r) => filtro === "todas" || (filtro === "matriz" && matrizLlena(r) < 1) || (filtro === "comprobar" && !r.verificado) || (filtro === "propuestas" && propuestas(r).length));
  const comprobadas = todas.filter((r) => r.verificado).length;
  const conMatriz = todas.filter((r) => matrizLlena(r) === 1).length;
  const conProp = todas.filter((r) => propuestas(r).length).length;
  el.innerHTML = `
    <div class="cabeza">
      <h1>Fuentes</h1><span class="contador">${todas.length}</span>
      <div class="segmentado" role="group">
        <button type="button" data-pestana="lista" aria-pressed="${pestana === "lista"}">Lista</button>
        <button type="button" data-pestana="matriz" aria-pressed="${pestana === "matriz"}">Matriz</button>
      </div>
      <div class="espaciador"></div>
      <button type="button" class="boton" data-fuentes="claude">Llenar la matriz con Claude</button>
      <details class="desplegable">
        <summary class="boton">Exportar ▾</summary>
        <div class="desplegable-panel">
          <button type="button" class="boton fantasma" data-exportar="apa">Copiar lista APA 7</button>
          <button type="button" class="boton fantasma" data-exportar="excel">Matriz en Excel</button>
          <button type="button" class="boton fantasma" data-exportar="bib">BibTeX (.bib)</button>
          <button type="button" class="boton fantasma" data-exportar="ris">RIS (Zotero, Mendeley)</button>
        </div>
      </details>
    </div>
    ${avisoBiblioteca()}
    <form class="fila-agregar" id="form-agregar-fuente">
      <input type="text" name="entrada" class="buscador" placeholder="Agregar por DOI o PMID (por ejemplo 10.1037/… o 31234567)" autocomplete="off" spellcheck="false">
      <button type="submit" class="boton primario">Agregar</button>
    </form>
    ${todas.length ? `<p class="resumen-chico">${comprobadas} de ${todas.length} comprobadas en una base · ${conMatriz} con la matriz completa${conProp ? ` · ${conProp} con propuestas de Claude` : ""}</p>
    <div class="chips">
      ${[["todas", "Todas"], ["matriz", "Falta matriz"], ["comprobar", "Sin comprobar"], ["propuestas", "Propuestas de Claude"]].map(([k, t]) => `<button type="button" class="chip" data-filtro="${k}" aria-pressed="${filtro === k}">${t}</button>`).join("")}
      <button type="button" class="chip" data-fuentes="recargar" title="Releer tu Biblioteca">↻</button>
    </div>` : ""}
    ${!todas.length ? `<div class="vacio-grande"><b>Aún no hay fuentes en este proyecto</b><p>Incluye artículos desde Buscar, agrégalos aquí por DOI o PMID, o pídele a Claude que busque en Consensus y PubMed.</p></div>`
      : pestana === "matriz" ? tablaMatriz(lista) : `<div class="lista-refs">${lista.map(tarjeta).join("") || `<p class="vacio">Nada con ese filtro.</p>`}</div>`}
    ${ecoPosible() ? `<section class="tarjeta tarjeta-eco">
      <h2>En tus notas y lecturas</h2>
      <form id="form-eco" class="fila-agregar"><input type="search" name="q" class="buscador" placeholder="Busca por idea en tus PDF, subrayados, clases y notas (Eco)" autocomplete="off"><button class="boton" type="submit">Buscar</button></form>
      <div id="eco-resultados">${pintarEco()}</div>
    </section>` : ""}`;
}

function pintarEco() {
  if (ecoResultados === null) return "";
  if (ecoResultados === "cerrado") return `<p class="vacio">Eco no está abierto en este PC.</p>`;
  if (!ecoResultados.length) return `<p class="vacio">Nada parecido.</p>`;
  return `<ul class="eco-lista">${ecoResultados.map((x) => `<li><button type="button" class="enlace" data-eco="${escapar(String(x.id))}">${escapar(x.titulo)}</button> <small>${escapar([NOMBRES_ECO[x.fuente] || x.fuente, x.donde].filter(Boolean).join(" · "))}</small><br><small>${escapar(x.texto.length > 220 ? x.texto.slice(0, 220) + "…" : x.texto)}</small></li>`).join("")}</ul>`;
}

async function exportar(tipo, p) {
  const refs = fuentesDe(p);
  if (!refs.length) { toast("Aún no hay fuentes en este proyecto"); return; }
  const nombre = nombreArchivo(p.titulo);
  if (tipo === "apa") {
    const items = listaReferencias(refs);
    const texto = items.map(({ partes }) => partes.map((x) => x.t).join("")).join("\n");
    const html = items.map(({ partes }) => `<p style="padding-left:0.5in;text-indent:-0.5in;margin:0 0 0 0;line-height:2">${partes.map((x) => (x.i ? `<i>${escapar(x.t)}</i>` : escapar(x.t))).join("")}</p>`).join("");
    toast((await copiar(texto, html)) ? `Lista de ${items.length} referencias copiada (con cursivas y sangría francesa)` : "No pude copiar");
  } else if (tipo === "excel") {
    const filas = ordenarAPA(refs).map((r) => filaMatriz(r));
    descargar(xlsx([{ nombre: "Matriz", columnas: COLUMNAS_MATRIZ.map(([, t]) => t), filas: filas.map((f) => COLUMNAS_MATRIZ.map(([k]) => f[k] ?? "")) }]), `matriz-${nombre}.xlsx`);
  } else if (tipo === "bib") descargar(new Blob([bibtex(refs)], { type: "application/x-bibtex" }), `${nombre}.bib`);
  else if (tipo === "ris") descargar(new Blob([ris(refs)], { type: "application/x-research-info-systems" }), `${nombre}.ris`);
}

export function iniciarFuentes() {
  const el = $("#vista-fuentes");
  el.addEventListener("click", async (e) => {
    const p = proyectoActivo();
    if (!p) return;
    const pe = e.target.closest("[data-pestana]");
    const fi = e.target.closest("[data-filtro]");
    const ex = e.target.closest("[data-exportar]");
    const ac = e.target.closest("[data-fuentes]");
    const fu = e.target.closest("[data-fuente]");
    const eco = e.target.closest("[data-eco]");
    if (pe) { pestana = pe.dataset.pestana; pintarFuentes(); }
    else if (fi) { filtro = fi.dataset.filtro; pintarFuentes(); }
    else if (ex) { ex.closest("details").open = false; exportar(ex.dataset.exportar, p); }
    else if (ac?.dataset.fuentes === "claude") abrirClaude("matriz");
    else if (ac?.dataset.fuentes === "recargar") { await recargarRefs({ remoto: true }); toast("Biblioteca releída"); }
    else if (eco) { try { toast(await abrirEnEco(eco.dataset.eco)); } catch (err) { toast(err.message || "Eco no respondió"); } }
    else if (fu) {
      const r = estado.refs.find((x) => x.id === fu.closest("[data-ref]").dataset.ref);
      if (!r) return;
      const a = fu.dataset.fuente;
      if (a === "cita") toast((await copiar(`[@${r.clave}]`)) ? `Copiado [@${r.clave}]: pégalo en el borrador` : "No pude copiar");
      else if (a === "quitar") {
        if (!confirm(`¿Quitar «${apaTexto(r).slice(0, 90)}…» de este proyecto? Sigue en tu Biblioteca.`)) return;
        await quitarDelProyecto(r, p);
        pintarFuentes();
      } else if (a === "aceptar" || a === "rechazar") {
        const nueva = { ...r, matriz: { ...(r.matriz || {}) }, propuesto: {} };
        if (a === "rechazar") for (const [k] of propuestas(r)) delete nueva.matriz[k];
        const res = await guardarRefEnBiblioteca(nueva);
        toast(a === "aceptar" ? `Matriz actualizada${res.subido ? "" : " en este dispositivo"}` : "Propuesta descartada");
        pintarFuentes();
      }
    }
  });
  el.addEventListener("submit", async (e) => {
    e.preventDefault();
    const p = proyectoActivo();
    if (e.target.id === "form-eco") {
      const q = e.target.q.value.trim();
      if (!q) return;
      const res = await buscarEnEco(q, 8);
      ecoResultados = res === null ? "cerrado" : res;
      $("#eco-resultados").innerHTML = pintarEco();
      return;
    }
    if (e.target.id !== "form-agregar-fuente") return;
    const entrada = e.target.entrada.value;
    const q = queEs(entrada);
    if (q.clase !== "doi" && q.clase !== "pmid") { toast("Escribe un DOI o un PMID. Para buscar por tema, usa Buscar."); return; }
    const boton = e.target.querySelector("button");
    boton.disabled = true;
    boton.textContent = "Buscando…";
    try {
      const datos = q.clase === "doi" ? await porDOI(q.valor) : await porPMID(q.valor);
      if (!datos) { toast(`No encontré ese ${q.clase === "doi" ? "DOI" : "PMID"} en las bases. Revisa que esté bien escrito.`); return; }
      const res = await incluirEnBiblioteca(datos, p, { fuente: datos._fuente || "" });
      toast(`${res.nueva ? "Agregada" : "Ya estaba en tu Biblioteca: la sumé al proyecto"} como @${res.ref.clave}.${res.aviso ? ` Por ahora ${res.aviso}.` : ""}`);
      pintarFuentes();
    } catch (err) {
      toast(err.code === "SIN_APP" ? "Abre tu Biblioteca una vez en este dispositivo y vuelve a intentarlo" : err.message || String(err));
    } finally {
      boton.disabled = false;
      boton.textContent = "Agregar";
    }
  });
}
