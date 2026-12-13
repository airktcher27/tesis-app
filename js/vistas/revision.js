// Revisión: el revisor APA 7 (citas que no existen, citas a mano, páginas en citas textuales, fuentes sin comprobar,
// metas de palabras…) y la revisión por pares simulada con Claude.
import { estado, $, escapar, irA, proyectoActivo, seccionesDe, fuentesDe } from "../nucleo.js";
import { revisar, palabras } from "../tesis.js";
import { vacioSinProyecto } from "./idea.js";
import { abrirClaude } from "./claude.js";

const NOMBRES = { error: "Para corregir", aviso: "Revisa", idea: "Ideas" };
const LISTA_APA = [
  "Portada de estudiante: título, tu nombre, institución, curso, profesor y fecha (el Word la arma con tus Ajustes).",
  "Times New Roman 12, doble espacio, márgenes de 2,54 cm y sangría de 1,27 cm en la primera línea (el Word ya sale así).",
  "Cada cita del texto está en la lista de referencias y al revés (la app arma la lista solo con lo que citas).",
  "Citas textuales con página o párrafo; las de 40 palabras o más, en bloque y sin comillas.",
  "Dos autores: «Ruiz y Pérez (2020)» en narrativa y «(Ruiz & Pérez, 2020)» entre paréntesis en inglés; en español va «y» en ambas.",
  "Tres o más autores: solo el primero y «et al.» desde la primera cita.",
  "DOI como enlace https://doi.org/… al final de cada referencia que lo tenga.",
];

export function pintarRevision() {
  const el = $("#vista-revision");
  const p = proyectoActivo();
  if (!p) { el.innerHTML = vacioSinProyecto("Aquí reviso tus citas y el formato APA 7 antes de entregar."); return; }
  const secciones = seccionesDe(p);
  const avisos = revisar({ secciones, refs: estado.refs, proyecto: p, coleccion: p.coleccion });
  const total = secciones.reduce((n, s) => n + palabras(s.md), 0);
  const grupos = ["error", "aviso", "idea"].map((t) => [t, avisos.filter((a) => a.tipo === t)]).filter(([, l]) => l.length);
  el.innerHTML = `
    <div class="cabeza">
      <h1>Revisión</h1>
      <div class="espaciador"></div>
      <button type="button" class="boton primario" data-revision="claude">Revisión por pares con Claude</button>
    </div>
    <div class="cifras">
      <div><b>${total.toLocaleString("es-CO")}</b><span>palabras</span></div>
      <div><b>${fuentesDe(p).length}</b><span>fuentes en el proyecto</span></div>
      <div><b class="${avisos.some((a) => a.tipo === "error") ? "riesgo" : ""}">${avisos.filter((a) => a.tipo === "error").length}</b><span>para corregir</span></div>
      <div><b>${avisos.filter((a) => a.tipo === "aviso").length}</b><span>para revisar</span></div>
    </div>
    ${estado.biblioteca.estado === "sin-app" ? `<div class="aviso alerta"><p>No puedo comprobar tus citas: abre tu Biblioteca una vez en este dispositivo.</p></div>` : ""}
    ${grupos.length ? grupos.map(([t, l]) => `<h2 class="titulo-seccion">${NOMBRES[t]} <span class="contador">${l.length}</span></h2>
      <div class="lista-avisos">${l.map((a) => `<div class="aviso-revision mv-aparece" data-tipo="${t}">
        <div><p>${escapar(a.texto)}</p>${a.detalle ? `<small>${escapar(a.detalle)}</small>` : ""}</div>
        ${a.seccion ? `<button type="button" class="boton chico" data-ir-seccion="${escapar(a.seccion)}">${escapar(a.nombreSeccion || "Ir")}</button>` : ""}
      </div>`).join("")}</div>`).join("")
      : `<div class="vacio-grande"><b>Todo en orden</b><p>No encontré problemas con las citas ni con las referencias. Aun así, léelo en voz alta una vez y pídele a Claude una revisión por pares.</p></div>`}
    <h2 class="titulo-seccion">Antes de entregar</h2>
    <ul class="lista-apa">${LISTA_APA.map((x) => `<li>${escapar(x)}</li>`).join("")}</ul>`;
}

export function iniciarRevision() {
  $("#vista-revision").addEventListener("click", (e) => {
    const ir = e.target.closest("[data-ir-seccion]");
    if (ir) irA("borrador", ir.dataset.irSeccion);
    else if (e.target.closest("[data-revision='claude']")) abrirClaude("revisar");
  });
}
