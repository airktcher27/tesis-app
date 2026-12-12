// Leer y escribir en tus otras apps (Biblioteca, Notas, Tesis) sin pedir contraseñas otra vez.
// Todas viven en airktcher27.github.io: comparten «origen», así que desde aquí se puede abrir la base local de cada una.
// Se escriben registros con el formato y el id de dispositivo de esa app, y se suben a SU repo con SU token y la clave
// que esa app ya guardó en este dispositivo (lo mismo que hace Inicio). Este archivo va IDÉNTICO en Biblioteca y en Tesis.
import { openStore } from "./comun/store.js";
import { createGithub } from "./comun/github.js";
import { runSync } from "./comun/sync.js";
import { decryptJson } from "./comun/crypto.js";
import { mergeRecords } from "./comun/merge.js";

export const APPS = {
  biblioteca: { nombre: "Biblioteca", carpeta: "biblioteca-app", db: "biblioteca", cfg: "biblioteca:sync" },
  notas: { nombre: "Notas", carpeta: "notas-app", db: "notas", cfg: "notas:sync" },
  tesis: { nombre: "Tesis", carpeta: "tesis-app", db: "tesis", cfg: "tesis:sync" },
};
export const urlApp = (id, hash = "") => new URL(`../${APPS[id].carpeta}/${hash}`, location.href).href;

// Aviso entre pestañas: «cambié tus datos». La app avisada recarga lo suyo sin perder nada.
const canal = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel("apps-mateo") : null;
export function alCambiarOtraApp(miApp, fn) {
  canal?.addEventListener("message", (e) => { if (e.data?.app === miApp) fn(e.data); });
}
const avisar = (app, cols) => canal?.postMessage({ app, cols, at: Date.now() });

function leerConfig(id) {
  try {
    const c = JSON.parse(localStorage.getItem(APPS[id].cfg));
    return c && c.owner && c.repo && c.token ? c : null;
  } catch {
    return null;
  }
}
async function existe(id) {
  if (!indexedDB.databases) return true;
  try { return (await indexedDB.databases()).some((d) => d.name === APPS[id].db); } catch { return true; }
}
const abiertas = {};
async function abrir(id) {
  if (!(await existe(id))) throw Object.assign(new Error(`Abre ${APPS[id].nombre} una vez en este dispositivo.`), { code: "SIN_APP" });
  return (abiertas[id] ||= openStore(APPS[id].db));
}

export async function estadoDe(id) {
  const hay = await existe(id);
  if (!hay) return { existe: false, conectada: false, conClave: false };
  const store = await abrir(id);
  return { existe: true, conectada: !!leerConfig(id), conClave: !!(await store.getMeta("syncKey")), version: await versionDe(store) };
}
async function versionDe(store) {
  const dev = await store.getMeta("deviceId");
  const yo = (await store.getAllRecords()).find((r) => r.col === "dispositivos" && r.id === dev);
  return yo?.version || "";
}

// Registros vivos de una app (de este dispositivo). Con `remoto`, mezcla además lo último de su repo (solo en memoria).
export async function registrosDe(id, { cols = null, remoto = false } = {}) {
  const store = await abrir(id);
  let regs = await store.getAllRecords();
  if (remoto) {
    const cfg = leerConfig(id);
    const clave = await store.getMeta("syncKey");
    if (cfg && clave && navigator.onLine !== false) {
      try {
        const gh = createGithub({ owner: cfg.owner, repo: cfg.repo, branch: cfg.branch || "main", path: cfg.path || "datos.enc.json", token: cfg.token });
        const r = await gh.get();
        if (r) {
          const archivo = JSON.parse(r.text);
          if (archivo.salt === clave.salt && archivo.iter === clave.iter) regs = mergeRecords(regs, (await decryptJson(clave.key, archivo)).records || []).merged;
        }
      } catch {}
    }
  }
  return regs.filter((r) => !r.deleted && (!cols || cols.includes(r.col)));
}

// Escribe y trata de subir. Devuelve { subido, motivo }.
export async function escribirEn(id, registros) {
  const store = await abrir(id);
  const dev = (await store.getMeta("deviceId")) || "otra-app";
  const ahora = Date.now();
  await store.putRecords(registros.map((r) => ({ deleted: false, ...r, updatedAt: ahora, dev })));
  await store.setMeta("cambioLocal", ahora);
  avisar(id, [...new Set(registros.map((r) => r.col))]);
  return subir(id, store);
}

async function subir(id, store) {
  const cfg = leerConfig(id);
  if (!cfg) return { subido: false, motivo: "sin-conexion-github" };
  const clave = await store.getMeta("syncKey");
  if (!clave) return { subido: false, motivo: "sin-clave" };
  if (navigator.onLine === false) return { subido: false, motivo: "sin-internet" };
  const gh = createGithub({ owner: cfg.owner, repo: cfg.repo, branch: cfg.branch || "main", path: cfg.path || "datos.enc.json", token: cfg.token });
  try {
    const remoto = await gh.get();
    if (remoto) {
      const archivo = JSON.parse(remoto.text);
      if (!archivo || archivo.formato || !archivo.salt || archivo.salt !== clave.salt || archivo.iter !== clave.iter) return { subido: false, motivo: "abre-la-app" };
    }
    await runSync({ store, gh, getPassphrase: async () => { throw Object.assign(new Error("Falta la contraseña"), { code: "NEEDS_PASSPHRASE" }); } });
    return { subido: true };
  } catch (e) {
    return { subido: false, motivo: e.code || (e instanceof TypeError ? "sin-internet" : "error"), mensaje: e.message };
  }
}

export const TEXTO_SUBIDA = {
  "sin-conexion-github": "queda en este dispositivo (esa app no está conectada a GitHub aquí)",
  "sin-clave": "se subirá cuando abras esa app y escribas la contraseña",
  "sin-internet": "se subirá cuando haya conexión",
  "abre-la-app": "se subirá cuando abras esa app",
};
