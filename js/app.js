// Tesis · arranque, pestañas, sincronización, conexión con la Biblioteca y ajustes.
import { crearDocumento, ESTADOS } from "./comun/documento.js";
import { aRegistros, desdeRegistros } from "./registros.js";
import { VERSION, ESQUEMA, estado, ganchos, $, escapar, clonar, preferencia, guardarPreferencia, correoAcademico, proyectoActivo } from "./nucleo.js";
import { configurarAcademico } from "./academico.js";
import { registrosDe, estadoDe, alCambiarOtraApp } from "./otras-apps.js";
import { pintarIdea, iniciarIdea } from "./vistas/idea.js";
import { pintarBuscar, iniciarBuscar } from "./vistas/buscar.js";
import { pintarFuentes, iniciarFuentes } from "./vistas/fuentes.js";
import { pintarBorrador, iniciarBorrador, irASeccion } from "./vistas/borrador.js";
import { pintarRevision, iniciarRevision } from "./vistas/revision.js";
import { abrirProyectos, iniciarProyectos } from "./vistas/proyectos.js";
import { iniciarClaude } from "./vistas/claude.js";

// Estilos del sistema de diseño "Apps de Mateo" (los colores están en css/temas.css).
const ESTILOS = [
  { id: "sereno", nombre: "Sereno", muestra: ["#f2ede3", "#33452f", "#dce3d0", "#fbf8f2"],
    letra: "Fraunces, Georgia, serif", peso: 400,
    fuentes: "family=Fraunces:opsz,wght@9..144,400;9..144,500&family=Manrope:wght@400;500;600;700" },
  { id: "daylight", nombre: "Daylight", muestra: ["#f7f5f0", "#7c84d6", "#f7de7e", "#1d2252"],
    letra: "Outfit, system-ui, sans-serif", peso: 500,
    fuentes: "family=Outfit:wght@300;400;500;600" },
  { id: "panel", nombre: "Panel", muestra: ["#161714", "#ee6b2f", "#d6d9c2", "#2e2f29"],
    letra: "'Space Grotesk', system-ui, sans-serif", peso: 600,
    fuentes: "family=Space+Grotesk:wght@400;500;600;700&family=DotGothic16" },
  { id: "gatitos", nombre: "Gatitos", muestra: ["#fbf7f0", "#1e1b33", "#f9c393", "#ffffff"],
    letra: "Fredoka, Nunito, sans-serif", peso: 600,
    fuentes: "family=Fredoka:wght@400;500;600;700&family=Nunito:wght@400;600;700;800" },
  { id: "tinta", nombre: "Tinta", muestra: ["#ffffff", "#111111", "#e4e3de", "#111111"],
    letra: "Montserrat, Nunito, sans-serif", peso: 800,
    fuentes: "family=Montserrat:wght@500;600;700;800&family=Nunito:wght@400;600;700;800" },
];
// Sobrio (base común "diseno-apps"): su letra va dentro de la app, por eso fuentes: null.
if (window.Apariencia) ESTILOS.push(window.Apariencia.ESTILO_SOBRIO);
const Mv = () => window.Movimiento || null;
function estiloCompartido() {
  try { const e = localStorage.getItem("apps:estilo"); if (ESTILOS.some((x) => x.id === e)) return e; } catch {}
  return "sereno";
}

const AJUSTES = () => ({ proyectoActivo: null, autor: "", institucion: "", curso: "", profesor: "" });
const datosIniciales = () => ({ esquema: ESQUEMA, ajustes: AJUSTES(), proyectos: [], secciones: [], comentarios: [], busquedas: [], otros: [] });

function normalizar(d) {
  if (!d || typeof d !== "object") return datosIniciales();
  d.ajustes = { ...AJUSTES(), ...(d.ajustes || {}) };
  for (const k of ["proyectos", "secciones", "comentarios", "busquedas", "otros"]) if (!Array.isArray(d[k])) d[k] = [];
  for (const p of d.proyectos) {
    p.titulo ??= "Sin título";
    p.tipo ||= "revision";
    p.enfoque ||= "intervencion";
    p.pico = { p: "", i: "", c: "", o: "", contexto: "", ...(p.pico || {}) };
    p.objetivos = { general: "", especificos: [], ...(p.objetivos || {}) };
    if (!Array.isArray(p.objetivos.especificos)) p.objetivos.especificos = [];
    if (!Array.isArray(p.conceptos)) p.conceptos = [];
    p.cadenas = { pubmed: "", openalex: "", ...(p.cadenas || {}) };
    p.criterios = { inclusion: [], exclusion: [], ...(p.criterios || {}) };
    p.filtros = { desde: "", humanos: false, idiomas: [], ...(p.filtros || {}) };
  }
  for (const s of d.secciones) { s.md ??= ""; s.estado ||= "idea"; }
  for (const b of d.busquedas) if (!Array.isArray(b.vistos)) b.vistos = [];
  d.esquema = ESQUEMA;
  return d;
}

let listo = false;
const sync = await crearDocumento({
  app: "tesis",
  version: VERSION,
  inicial: datosIniciales,
  aRegistros,
  desdeRegistros,
  pedirContrasena,
  alCambiar: ({ estado: e, mensaje, datosCambiaron }) => {
    if (!listo) return;
    if (datosCambiaron) {
      estado.datos = normalizar(clonar(sync.datos));
      aplicarApariencia();
      if (!escribiendo()) pintar();
    }
    pintarEstadoSync(e, mensaje);
  },
});

function guardar() {
  sync.guardar(clonar(estado.datos));
}
const escribiendo = () => !!document.activeElement?.matches?.("input, textarea, select");

// ---------- las referencias (viven en la Biblioteca) ----------
let cargandoRefs = null;
async function recargarRefs({ remoto = true } = {}) {
  if (cargandoRefs) return cargandoRefs;
  cargandoRefs = (async () => {
    try {
      const regs = await registrosDe("biblioteca", { cols: ["referencias", "colecciones"], remoto });
      const limpio = (r) => { const c = { ...r }; delete c.col; delete c.updatedAt; delete c.dev; delete c.deleted; return c; };
      estado.refs = regs.filter((r) => r.col === "referencias").map(limpio).map((r) => ({ autores: [], editores: [], colecciones: [], etiquetas: [], matriz: {}, propuesto: {}, ...r }));
      estado.colecciones = regs.filter((r) => r.col === "colecciones").map(limpio);
      const e = await estadoDe("biblioteca");
      estado.biblioteca = { estado: e.conectada && e.conClave ? "lista" : e.conectada ? "sin-clave" : "sin-conectar", version: e.version || "" };
    } catch (err) {
      estado.biblioteca = { estado: err.code === "SIN_APP" ? "sin-app" : "error", motivo: err.message || String(err) };
    }
  })();
  try { await cargandoRefs; } finally { cargandoRefs = null; }
  if (listo && !escribiendo()) pintar();
}
// Al volver a la pestaña (quizás editaste la matriz en la Biblioteca) se releen las referencias.
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") recargarRefs({ remoto: false }); });
alCambiarOtraApp("biblioteca", () => recargarRefs({ remoto: false }));
alCambiarOtraApp("tesis", async () => {
  // Otra app (o Eco por medio de otra pestaña) escribió en Tesis en este dispositivo.
  await sync.sincronizar?.({ interactivo: false });
});

// ---------- apariencia ----------
// El tema es de cada dispositivo; el estilo se comparte con tus otras apps ("apps:estilo") y se sincroniza.
const K_TEMA = "tesis:tema";
const TEMAS = ["auto", "claro", "oscuro", "negro"];
function temaDispositivo() {
  try {
    const t = localStorage.getItem(K_TEMA);
    if (TEMAS.includes(t)) return t;
  } catch {}
  return "auto";
}
function aplicarApariencia() {
  if (!ESTILOS.some((x) => x.id === estado.datos.ajustes.estilo)) estado.datos.ajustes.estilo = estiloCompartido();
  const estilo = ESTILOS.find((x) => x.id === estado.datos.ajustes.estilo);
  const tema = temaDispositivo();
  const modo = tema !== "auto" ? tema : matchMedia("(prefers-color-scheme: light)").matches ? "claro" : "oscuro";
  const raiz = document.documentElement;
  raiz.dataset.estilo = estilo.id;
  raiz.dataset.modo = modo;
  raiz.dataset.tema = modo === "claro" ? "claro" : "oscuro";
  const enlace = $("#fuentes-estilo");
  if (enlace) {
    if (estilo.fuentes) {
      const href = `https://fonts.googleapis.com/css2?${estilo.fuentes}&display=swap`;
      if (enlace.href !== href) enlace.href = href;
    } else enlace.removeAttribute("href");
  }
  const fondo = getComputedStyle(raiz).getPropertyValue("--bg").trim() || "#1a1d18";
  $('meta[name="theme-color"]').setAttribute("content", fondo);
  try {
    localStorage.setItem("tesis:apariencia", JSON.stringify({ tema, estilo: estilo.id, fondo }));
    localStorage.setItem("apps:estilo", estilo.id);
  } catch {}
}
matchMedia("(prefers-color-scheme: light)").addEventListener("change", () => estado.datos && aplicarApariencia());
// Cambió el tono de Sobrio (aquí o en otra app): actualiza el color de la barra del navegador.
document.addEventListener("apariencia:cambio", () => estado.datos && aplicarApariencia());

// ---------- pestañas ----------
const VISTAS = ["idea", "buscar", "fuentes", "borrador", "revision"];
const vistaDeHash = () => {
  const h = location.hash.slice(1).split("/")[0];
  return VISTAS.includes(h) ? h : null;
};
let vista = vistaDeHash() || preferencia("vista", "idea");

let entrando = true; // la próxima pintada es una vista recién abierta: sus tarjetas entran escalonadas
function cambiarVista(nueva) {
  if (!VISTAS.includes(nueva)) return;
  const cambio = nueva !== vista;
  const atras = VISTAS.indexOf(nueva) < VISTAS.indexOf(vista);
  vista = nueva;
  guardarPreferencia("vista", vista);
  if (location.hash.split("/")[0] !== `#${vista}`) history.replaceState(null, "", `#${vista}`);
  if (!cambio) { pintar(); return; }
  entrando = true;
  const hacer = () => { pintar(); window.scrollTo(0, 0); };
  if (Mv()) Mv().transicion(hacer, atras ? { direccion: "atras" } : undefined);
  else hacer();
}
window.addEventListener("hashchange", () => {
  const sec = location.hash.match(/^#borrador\/(.+)$/);
  if (sec) { cambiarVista("borrador"); irASeccion(decodeURIComponent(sec[1])); }
  else cambiarVista(location.hash.slice(1));
});

function irA(nueva, extra) {
  cambiarVista(nueva);
  if (nueva === "borrador" && extra) irASeccion(extra);
}

function pintar() {
  for (const v of VISTAS) $(`#vista-${v}`).classList.toggle("oculto", v !== vista);
  document.querySelectorAll("[data-vista]").forEach((b) => b.setAttribute("aria-current", b.dataset.vista === vista ? "page" : "false"));
  const p = proyectoActivo();
  $("#boton-proyecto .texto").textContent = p ? p.titulo : "Proyectos";
  document.title = p ? `${p.titulo} · Tesis` : "Tesis";
  if (vista === "idea") pintarIdea();
  else if (vista === "buscar") pintarBuscar();
  else if (vista === "fuentes") pintarFuentes();
  else if (vista === "borrador") pintarBorrador();
  else pintarRevision();
  const raiz = $(`#vista-${vista}`);
  marcarMovimiento(raiz);
  if (entrando) {
    entrando = false;
    // Solo la vista recién abierta entra escalonada; lo que se repinta después no se vuelve a mover.
    const piezas = [...raiz.querySelectorAll(":scope > .cabeza, :scope > .cifras, :scope > .tarjeta, :scope > .rejilla-idea > .tarjeta, :scope > .borrador > *, :scope > .vacio-grande")].slice(0, 8);
    piezas.forEach((el, i) => { el.classList.add("mv-entra"); el.style.setProperty("--i", String(i)); });
  }
}

// Clases de movimiento que van en piezas repetidas (botones que se hunden al presionar).
function marcarMovimiento(base = document) {
  base.querySelectorAll(".boton:not(.mv-presiona), .chip:not(.estatico):not(.mv-presiona), .segmentado button:not(.mv-presiona)")
    .forEach((b) => b.classList.add("mv-presiona"));
}

// ---------- estado de sincronización ----------
const TEXTO_SYNC = {
  [ESTADOS.SIN_CONFIGURAR]: "Sin conectar",
  [ESTADOS.BLOQUEADO]: "Falta contraseña",
  [ESTADOS.SINCRONIZADO]: "Sincronizado",
  [ESTADOS.PENDIENTE]: "Guardando…",
  [ESTADOS.SINCRONIZANDO]: "Sincronizando…",
  [ESTADOS.ERROR]: "Error",
  [ESTADOS.SIN_CONEXION]: "Sin conexión",
};

function pintarEstadoSync(e, mensaje) {
  const b = $("#boton-sync");
  b.dataset.estado = e;
  $(".texto", b).textContent = TEXTO_SYNC[e] || e;
  b.title = mensaje || TEXTO_SYNC[e] || "";
  const avisos = $("#avisos");
  let html = "";
  if (e === ESTADOS.ERROR) {
    html = `<div class="aviso mv-aviso alerta"><p><b>No se pudo sincronizar.</b> ${escapar(mensaje)} Tus cambios siguen guardados en este dispositivo.</p>
      <button class="boton" data-accion-app="reintentar">Reintentar</button></div>`;
  } else if (e === ESTADOS.BLOQUEADO) {
    html = `<div class="aviso mv-aviso alerta"><p>${escapar(mensaje || "Escribe tu contraseña de cifrado para sincronizar en este dispositivo.")}</p>
      <button class="boton primario" data-accion-app="desbloquear">Escribir contraseña</button></div>`;
  } else if (e === ESTADOS.SIN_CONFIGURAR && !preferencia("aviso-sync-oculto", false)) {
    html = `<div class="aviso mv-aviso"><p>Conecta tu repo privado de GitHub (tesis-datos) para tener tus proyectos en el PC y el celular, y para que Claude pueda leerlos y dejarte comentarios.</p>
      <button class="boton primario" data-accion-app="conectar">Conectar</button>
      <button class="boton fantasma" data-accion-app="ocultar-aviso-sync">Después</button></div>`;
  }
  // Solo se repinta si cambió: así el aviso no vuelve a entrar cada vez que se revisa el estado.
  if (avisos.dataset.html !== html) { avisos.dataset.html = html; avisos.innerHTML = html; marcarMovimiento(avisos); }
  if ($("#dialogo-ajustes").open) pintarAjustesSync();
}

// ---------- toast ----------
let temporizadorToast;
function mostrarToast(texto) {
  document.querySelector(".toast")?.remove();
  const t = document.createElement("div");
  t.className = "toast mv-aviso";
  t.setAttribute("role", "status");
  t.textContent = texto;
  (document.querySelector("dialog[open]") || document.body).append(t);
  clearTimeout(temporizadorToast);
  temporizadorToast = setTimeout(() => (Mv() ? Mv().quitar(t) : t.remove()), 3800);
}

ganchos.guardar = guardar;
ganchos.pintar = pintar;
ganchos.toast = mostrarToast;
ganchos.irA = irA;
ganchos.recargarRefs = recargarRefs;

// ---------- clics generales ----------
document.addEventListener("click", (e) => {
  const nav = e.target.closest("[data-vista]");
  if (nav) { e.preventDefault(); cambiarVista(nav.dataset.vista); return; }
  const b = e.target.closest("[data-accion-app]");
  if (b) {
    switch (b.dataset.accionApp) {
      case "conectar": abrirConectar(); break;
      case "desbloquear": sync.sincronizar({ interactivo: true }); break;
      case "reintentar": case "sincronizar-ya": sync.sincronizar({ interactivo: true }); break;
      case "proyectos": abrirProyectos(); break;
      case "olvidar-clave":
        if (confirm("¿Olvidar la contraseña en este dispositivo? Se pedirá otra vez al sincronizar.")) sync.olvidarContrasena();
        break;
      case "ocultar-aviso-sync": {
        guardarPreferencia("aviso-sync-oculto", true);
        const a = $("#avisos .aviso");
        $("#avisos").dataset.html = "";
        if (a && Mv()) Mv().quitar(a); else $("#avisos").innerHTML = "";
        break;
      }
      case "desconectar":
        if (confirm("¿Desconectar este dispositivo de GitHub? Los datos siguen aquí y en GitHub; solo deja de sincronizar.")) sync.desconectar();
        break;
    }
  }
  if (e.target.matches("[data-cerrar]")) e.target.closest("dialog").close();
});

document.querySelectorAll("dialog").forEach((d) =>
  d.addEventListener("click", (e) => {
    if (e.target !== d) return;
    const r = d.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) d.close();
  })
);

// ---------- ajustes ----------
$("#boton-ajustes").addEventListener("click", abrirAjustes);
$("#boton-proyecto").addEventListener("click", abrirProyectos);
$("#boton-sync").addEventListener("click", () => {
  if (sync.estado === ESTADOS.SIN_CONFIGURAR) abrirConectar();
  else sync.sincronizar({ interactivo: true });
});

function abrirAjustes() {
  $("#version").textContent = VERSION;
  pintarAjustesApariencia();
  pintarAjustesSync();
  const f = $("#form-portada");
  for (const k of ["autor", "institucion", "curso", "profesor"]) f[k].value = estado.datos.ajustes[k] || "";
  $("#correo-academico").value = correoAcademico();
  $("#clave-ncbi").value = preferencia("ncbi", "");
  pintarOtrasApps();
  marcarMovimiento($("#dialogo-ajustes"));
  $("#dialogo-ajustes").showModal();
}

function pintarAjustesApariencia() {
  const a = estado.datos.ajustes;
  for (const b of $("#opciones-tema").children) b.setAttribute("aria-pressed", String(b.dataset.tema === temaDispositivo()));
  $("#opciones-estilo").innerHTML = ESTILOS.map((x) => `<button type="button" class="estilo-opcion" data-estilo="${x.id}" aria-pressed="${x.id === a.estilo}">
    <span class="mini" style="background:${x.muestra[0]}" aria-hidden="true"><i style="background:${x.muestra[1]}"></i><i style="background:${x.muestra[2]}"></i><i style="background:${x.muestra[3]}"></i></span>
    <span class="nombre-estilo" style="font-family:${x.letra};font-weight:${x.peso}">${x.nombre}</span></button>`).join("");
  marcarMovimiento($("#opciones-estilo"));
  const ap = window.Apariencia;
  $("#fila-tono").hidden = !ap || a.estilo !== "sobrio";
  if (ap) {
    if (a.estilo === "sobrio") ap.pintarTonos($("#opciones-tono"));
    ap.pintarMovimiento($("#opciones-movimiento"));
  }
}
// El color nuevo se extiende desde el botón que tocaste (si el movimiento está en Completo).
function conCambioDeTema(evento, cambio) {
  if (Mv()) Mv().cambiarTema(evento, cambio); else cambio();
}

$("#opciones-tema").addEventListener("click", (e) => {
  const b = e.target.closest("[data-tema]");
  if (!b) return;
  try { localStorage.setItem(K_TEMA, b.dataset.tema); } catch {}
  conCambioDeTema(e, aplicarApariencia);
  pintarAjustesApariencia();
});
$("#opciones-estilo").addEventListener("click", (e) => {
  const b = e.target.closest("[data-estilo]");
  if (!b) return;
  estado.datos.ajustes.estilo = b.dataset.estilo;
  conCambioDeTema(e, aplicarApariencia);
  pintarAjustesApariencia();
  $(`#opciones-estilo [data-estilo="${b.dataset.estilo}"]`)?.focus();
  guardar();
});
$("#form-portada").addEventListener("change", (e) => {
  const k = e.target.name;
  if (!k) return;
  estado.datos.ajustes[k] = e.target.value.trim();
  guardar();
});
$("#form-portada").addEventListener("submit", (e) => e.preventDefault());
$("#correo-academico").addEventListener("change", (e) => { guardarPreferencia("correo-academico", e.target.value.trim()); configurarBases(); });
$("#clave-ncbi").addEventListener("change", (e) => { guardarPreferencia("ncbi", e.target.value.trim()); configurarBases(); });
function configurarBases() { configurarAcademico({ correo: correoAcademico(), ncbi: preferencia("ncbi", "") }); }

function pintarAjustesSync() {
  const c = sync.config;
  const info = $("#info-sync");
  const botones = $("#botones-sync");
  if (!c) {
    info.textContent = "No está conectada. Tus proyectos viven solo en este dispositivo.";
    botones.innerHTML = `<button class="boton primario" data-accion-app="conectar">Conectar con GitHub</button>`;
    return;
  }
  const cuando = sync.ultimaSincronizacion ? new Date(sync.ultimaSincronizacion).toLocaleString("es-CO") : "aún no";
  info.innerHTML = `Conectada a <code>${escapar(c.usuario)}/${escapar(c.repo)}</code> · ${escapar(TEXTO_SYNC[sync.estado])} · última revisión: ${escapar(cuando)}`;
  botones.innerHTML = `
    <button class="boton" data-accion-app="sincronizar-ya">Sincronizar ahora</button>
    ${sync.estado === ESTADOS.BLOQUEADO ? `<button class="boton" data-accion-app="desbloquear">Escribir contraseña</button>` : ""}
    <button class="boton" data-accion-app="conectar">Cambiar conexión</button>
    <button class="boton" data-accion-app="olvidar-clave">Olvidar contraseña aquí</button>
    <button class="boton peligro" data-accion-app="desconectar">Desconectar</button>`;
}

async function pintarOtrasApps() {
  const el = $("#info-otras");
  el.textContent = "Revisando…";
  const linea = async (id, nombre) => {
    try {
      const e = await estadoDe(id);
      if (!e.existe) return `<b>${nombre}:</b> nunca se ha abierto en este dispositivo.`;
      const v = e.version ? ` (versión ${escapar(e.version)})` : "";
      if (!e.conectada) return `<b>${nombre}:</b> abierta${v}, pero sin conectar a GitHub: lo que agregues desde aquí se queda en este dispositivo hasta que la conectes.`;
      if (!e.conClave) return `<b>${nombre}:</b> conectada${v}; falta escribir su contraseña allá una vez.`;
      return `<b>${nombre}:</b> lista${v}.`;
    } catch (err) {
      return `<b>${nombre}:</b> ${escapar(err.message)}`;
    }
  };
  const viejaBib = (v) => v && v.localeCompare("0.5.0", undefined, { numeric: true }) < 0;
  const eb = await estadoDe("biblioteca").catch(() => ({}));
  el.innerHTML = [await linea("biblioteca", "Biblioteca"), await linea("notas", "Notas")].join("<br>")
    + (viejaBib(eb.version) ? `<br><span class="error-form">Tu Biblioteca en este dispositivo es anterior a la 0.5.0: ábrela una vez para que se actualice antes de agregar fuentes desde aquí.</span>` : "");
}

// ---------- conectar / contraseña ----------
function abrirConectar() {
  const f = $("#form-conectar");
  const c = sync.config;
  if (c) { f.usuario.value = c.usuario; f.repo.value = c.repo; }
  $("#error-conectar").textContent = "";
  $("#dialogo-conectar").showModal();
}

$("#form-conectar").addEventListener("submit", async (e) => {
  e.preventDefault();
  const f = e.target;
  const boton = $("#boton-conectar-ok");
  boton.disabled = true;
  boton.textContent = "Probando…";
  $("#error-conectar").textContent = "";
  try {
    $("#dialogo-conectar").close();
    await sync.configurar({ usuario: f.usuario.value, repo: f.repo.value, token: f.token.value });
    f.token.value = "";
    if (sync.estado === ESTADOS.SINCRONIZADO) mostrarToast("Conectado con GitHub");
  } catch (err) {
    $("#error-conectar").textContent = err.message || String(err);
    $("#dialogo-conectar").showModal();
  } finally {
    boton.disabled = false;
    boton.textContent = "Conectar";
  }
});

function pedirContrasena({ isNew }) {
  return new Promise((resolver) => {
    const dlg = $("#dialogo-desbloquear");
    const f = $("#form-desbloquear");
    f.reset();
    $("#titulo-contrasena").textContent = isNew ? "Crea una contraseña de cifrado" : "Escribe tu contraseña de cifrado";
    $("#texto-contrasena").textContent = isNew
      ? "Cifra tus datos antes de subirlos a GitHub. Usa la misma en el PC y en el celular (y en Eco, si conectas Tesis allá). Si la pierdes, no se pueden recuperar."
      : "Es la contraseña con la que cifraste Tesis en tu otro dispositivo.";
    $("#repetir-contrasena").classList.toggle("oculto", !isNew);
    f.repetir.required = !!isNew;
    $("#error-desbloquear").textContent = "";
    const terminar = (valor) => {
      f.removeEventListener("submit", enviar);
      dlg.removeEventListener("close", cerrar);
      if (dlg.open) dlg.close();
      resolver(valor);
    };
    const enviar = (e) => {
      e.preventDefault();
      if (isNew && f.contrasena.value.length < 8) { $("#error-desbloquear").textContent = "Usa al menos 8 caracteres."; return; }
      if (isNew && f.contrasena.value !== f.repetir.value) { $("#error-desbloquear").textContent = "Las contraseñas no coinciden."; return; }
      terminar(f.contrasena.value);
    };
    const cerrar = () => terminar(null);
    f.addEventListener("submit", enviar);
    dlg.addEventListener("close", cerrar);
    dlg.showModal();
    f.contrasena.focus();
  });
}

// ---------- respaldo ----------
$("#boton-exportar").addEventListener("click", () => {
  const blob = new Blob([JSON.stringify({ app: "tesis", version: VERSION, exportado: new Date().toISOString(), datos: estado.datos }, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `tesis-respaldo-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
});

$("#archivo-importar").addEventListener("change", async (e) => {
  const archivo = e.target.files[0];
  e.target.value = "";
  if (!archivo) return;
  try {
    const json = JSON.parse(await archivo.text());
    const nuevos = json.app === "tesis" ? json.datos : json;
    if (!nuevos || !Array.isArray(nuevos.proyectos)) throw new Error("formato");
    if (!confirm("Esto reemplaza todos los datos de Tesis por los del respaldo. ¿Seguir?")) return;
    estado.datos = normalizar(nuevos);
    guardar();
    aplicarApariencia();
    pintar();
    $("#dialogo-ajustes").close();
    mostrarToast("Respaldo restaurado");
  } catch {
    mostrarToast("Ese archivo no es un respaldo de Tesis.");
  }
});

// ---------- arranque ----------
estado.datos = normalizar(clonar(sync.datos));
configurarBases();
aplicarApariencia();
iniciarProyectos();
iniciarIdea();
iniciarBuscar();
iniciarFuentes();
iniciarBorrador();
iniciarRevision();
iniciarClaude();
const secInicial = location.hash.match(/^#borrador\/(.+)$/);
if (secInicial) vista = "borrador";
else history.replaceState(null, "", `#${vista}`);
pintar();
marcarMovimiento(document);
listo = true;
pintarEstadoSync(sync.estado, sync.mensaje);
if (secInicial) irASeccion(decodeURIComponent(secInicial[1]));
sync.iniciar();
recargarRefs({ remoto: true });

if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) {
  navigator.serviceWorker.register("sw.js").catch(() => {});
}

