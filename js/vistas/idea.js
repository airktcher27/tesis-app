// Idea: la pregunta (PICO o su versión cualitativa), objetivos, conceptos → cadenas de búsqueda, y criterios.
import { $, escapar, guardar, toast, irA, proyectoActivo, copiar, ENFOQUES, LETRAS } from "../nucleo.js";
import { preguntaPICO, conceptosDesdeTexto, conceptosATexto, cadenaPubMed, cadenaOpenAlex, NOMBRES_TIPO } from "../tesis.js";
import { abrirClaude } from "./claude.js";

export function vacioSinProyecto(donde = "") {
  return `<div class="vacio-grande">
    <b>Empieza con un proyecto</b>
    <p>Un proyecto es un trabajo que vas a escribir: una revisión, tu tesis, un anteproyecto o un ensayo. ${escapar(donde)}</p>
    <button class="boton primario" data-accion-app="proyectos">Crear tu primer proyecto</button>
  </div>`;
}

const lineas = (t) => String(t || "").split("\n").map((x) => x.trim()).filter(Boolean);
const IDIOMAS = { english: "Inglés", spanish: "Español", portuguese: "Portugués" };

export function regenerarCadenas(p) {
  if (p.cadenas.manual) return;
  p.cadenas.pubmed = cadenaPubMed(p.conceptos, p.filtros);
  p.cadenas.openalex = cadenaOpenAlex(p.conceptos);
}

export function pintarIdea() {
  const v = $("#vista-idea");
  const p = proyectoActivo();
  if (!p) { v.innerHTML = vacioSinProyecto("Aquí defines la pregunta y de ahí salen las búsquedas, las fuentes y el borrador."); return; }
  const L = LETRAS[p.enfoque] || LETRAS.intervencion;
  const sugerida = preguntaPICO(p);
  v.innerHTML = `
    <div class="cabeza">
      <h1>${escapar(p.titulo)}</h1>
      <span class="chip estatico chico">${escapar(NOMBRES_TIPO[p.tipo] || p.tipo)}</span>
      <div class="espaciador"></div>
      <button class="boton" data-idea="claude">Afinarla con Claude</button>
    </div>
    <div class="rejilla-idea" id="form-idea">
      <section class="tarjeta">
        <h2>La pregunta</h2>
        <div class="segmentado segmentado-ancho" role="group" aria-label="Enfoque">
          ${Object.entries(ENFOQUES).map(([k, t]) => `<button type="button" data-enfoque="${k}" aria-pressed="${p.enfoque === k}" title="${escapar(t)}">${escapar(t.split(" (")[1]?.replace(")", "") || t)}</button>`).join("")}
        </div>
        <p class="ayuda-chica">${escapar(ENFOQUES[p.enfoque])}</p>
        <div class="fila-campos">
          <label class="campo"><span>${L.p}</span><input type="text" data-campo="pico.p" value="${escapar(p.pico.p)}" placeholder="adolescentes de 12 a 17 años"></label>
          <label class="campo"><span>${L.i}</span><input type="text" data-campo="pico.i" value="${escapar(p.pico.i)}" placeholder="${p.enfoque === "cualitativo" ? "el duelo migratorio" : "el estilo de apego inseguro"}"></label>
          ${L.c ? `<label class="campo"><span>${L.c}</span><input type="text" data-campo="pico.c" value="${escapar(p.pico.c)}" placeholder="apego seguro"></label>` : ""}
          <label class="campo"><span>${L.o}</span><input type="text" data-campo="pico.o" value="${escapar(p.pico.o)}" placeholder="${p.enfoque === "cualitativo" ? "sus estrategias de afrontamiento" : "la regulación emocional"}"></label>
          <label class="campo"><span>Contexto (opcional)</span><input type="text" data-campo="pico.contexto" value="${escapar(p.pico.contexto)}" placeholder="Colombia · contextos escolares"></label>
        </div>
        <div class="sugerida ${sugerida ? "" : "oculto"}" id="pregunta-sugerida">
          <span class="ayuda-chica">Así quedaría:</span>
          <p id="texto-sugerida">${escapar(sugerida)}</p>
          <button type="button" class="boton chico" data-idea="usar-sugerida">Usar esta</button>
        </div>
        <label class="campo"><span>Tu pregunta de investigación</span><textarea data-campo="pregunta" rows="3" placeholder="Escríbela con tus palabras">${escapar(p.pregunta)}</textarea></label>
      </section>

      <section class="tarjeta">
        <h2>Objetivos</h2>
        <label class="campo"><span>Objetivo general</span><textarea data-campo="objetivos.general" rows="2" placeholder="Analizar… / Describir… / Comprender…">${escapar(p.objetivos.general)}</textarea></label>
        <label class="campo"><span>Objetivos específicos <span class="sutil">(uno por línea)</span></span><textarea data-campo="objetivos.especificos" data-lista rows="4">${escapar(p.objetivos.especificos.join("\n"))}</textarea></label>
        ${p.tipo === "ensayo" ? "" : `<label class="campo"><span>${p.tipo === "revision" ? "Lo que esperas encontrar (opcional)" : "Hipótesis (si aplica)"}</span><textarea data-campo="hipotesis" rows="2">${escapar(p.hipotesis || "")}</textarea></label>`}
      </section>

      <section class="tarjeta">
        <h2>Conceptos para buscar</h2>
        <p class="ayuda-chica">Uno por línea. Después de los dos puntos, sinónimos (mejor en inglés: así está casi todo en PubMed). Después de «| MeSH:», los términos MeSH si los sabes.</p>
        <textarea data-campo="conceptos" rows="5" placeholder="apego: attachment, attachment style&#10;regulación emocional: emotion regulation, emotional regulation | MeSH: Emotional Regulation&#10;adolescentes: adolescents, adolescence | MeSH: Adolescent">${escapar(conceptosATexto(p.conceptos))}</textarea>
        <div class="fila-filtros">
          <label class="campo campo-corto"><span>Desde el año</span><input type="text" inputmode="numeric" data-campo="filtros.desde" value="${escapar(p.filtros.desde)}" placeholder="2015"></label>
          <label class="check"><input type="checkbox" data-campo="filtros.humanos" ${p.filtros.humanos ? "checked" : ""}> Solo estudios en humanos</label>
          <div class="chips sin-margen">${Object.entries(IDIOMAS).map(([k, t]) => `<button type="button" class="chip chico" data-idioma="${k}" aria-pressed="${p.filtros.idiomas.includes(k)}">${t}</button>`).join("")}</div>
        </div>
        <div class="cadena-caja">
          <div class="cadena-cabeza"><b>PubMed</b><button type="button" class="enlace" data-copiar="pubmed">Copiar</button></div>
          <code id="cadena-pubmed">${escapar(p.cadenas.pubmed) || "<span class='sutil'>Escribe conceptos arriba.</span>"}</code>
          <div class="cadena-cabeza"><b>OpenAlex y Google Académico</b><button type="button" class="enlace" data-copiar="openalex">Copiar</button></div>
          <code id="cadena-openalex">${escapar(p.cadenas.openalex) || "<span class='sutil'>…</span>"}</code>
          ${p.cadenas.manual ? `<p class="ayuda-chica">Editaste las cadenas a mano en Buscar. <button type="button" class="enlace" data-idea="regenerar">Volver a generarlas</button></p>` : ""}
        </div>
        <button type="button" class="boton primario" data-idea="buscar">Buscar con esto</button>
      </section>

      <section class="tarjeta">
        <h2>Criterios para elegir fuentes</h2>
        <label class="campo"><span>Incluyo <span class="sutil">(uno por línea)</span></span><textarea data-campo="criterios.inclusion" data-lista rows="4" placeholder="Estudios empíricos con adolescentes&#10;Publicados desde 2015&#10;En inglés o español">${escapar(p.criterios.inclusion.join("\n"))}</textarea></label>
        <label class="campo"><span>Excluyo</span><textarea data-campo="criterios.exclusion" data-lista rows="3" placeholder="Muestras clínicas&#10;Estudios de caso único">${escapar(p.criterios.exclusion.join("\n"))}</textarea></label>
        <p class="ayuda-chica">Al descartar un artículo en Buscar, eliges uno de estos motivos: así puedes contar después cuántos quedaron fuera y por qué (lo pide APA en una revisión).</p>
      </section>
    </div>`;
}

function asignar(p, ruta, valor) {
  const partes = ruta.split(".");
  let o = p;
  for (const k of partes.slice(0, -1)) o = o[k];
  o[partes.at(-1)] = valor;
}

let espera;
function guardarPronto(p) {
  p.actualizado = new Date().toISOString();
  clearTimeout(espera);
  espera = setTimeout(guardar, 500);
}
function refrescarDerivados(p) {
  const s = preguntaPICO(p);
  $("#pregunta-sugerida")?.classList.toggle("oculto", !s);
  if ($("#texto-sugerida")) $("#texto-sugerida").textContent = s;
  if ($("#cadena-pubmed")) $("#cadena-pubmed").textContent = p.cadenas.pubmed;
  if ($("#cadena-openalex")) $("#cadena-openalex").textContent = p.cadenas.openalex;
}

export function iniciarIdea() {
  const v = $("#vista-idea");
  v.addEventListener("input", (e) => {
    const el = e.target.closest("[data-campo]");
    const p = proyectoActivo();
    if (!el || !p) return;
    const ruta = el.dataset.campo;
    let valor = el.type === "checkbox" ? el.checked : el.value;
    if (ruta === "conceptos") valor = conceptosDesdeTexto(valor);
    else if (el.hasAttribute("data-lista")) valor = lineas(valor);
    asignar(p, ruta, valor);
    if (ruta === "conceptos" || ruta.startsWith("filtros")) regenerarCadenas(p);
    refrescarDerivados(p);
    guardarPronto(p);
  });
  v.addEventListener("change", (e) => { if (e.target.type === "checkbox") e.target.dispatchEvent(new Event("input", { bubbles: true })); });
  v.addEventListener("click", async (e) => {
    const p = proyectoActivo();
    if (!p) return;
    const enf = e.target.closest("[data-enfoque]");
    const idi = e.target.closest("[data-idioma]");
    const acc = e.target.closest("[data-idea]");
    const cop = e.target.closest("[data-copiar]");
    if (enf) { p.enfoque = enf.dataset.enfoque; guardarPronto(p); pintarIdea(); }
    else if (idi) {
      const k = idi.dataset.idioma;
      p.filtros.idiomas = p.filtros.idiomas.includes(k) ? p.filtros.idiomas.filter((x) => x !== k) : [...p.filtros.idiomas, k];
      idi.setAttribute("aria-pressed", String(p.filtros.idiomas.includes(k)));
      regenerarCadenas(p); refrescarDerivados(p); guardarPronto(p);
    } else if (cop) {
      toast((await copiar(p.cadenas[cop.dataset.copiar] || "")) ? "Cadena copiada" : "No pude copiar");
    } else if (acc) {
      const a = acc.dataset.idea;
      if (a === "usar-sugerida") { p.pregunta = preguntaPICO(p); guardarPronto(p); pintarIdea(); }
      else if (a === "buscar") { clearTimeout(espera); guardar(); irA("buscar"); }
      else if (a === "regenerar") { p.cadenas.manual = false; regenerarCadenas(p); guardarPronto(p); pintarIdea(); }
      else if (a === "claude") abrirClaude("idea");
    }
  });
}
