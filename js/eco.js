// Eco: el buscador por significado que corre en el PC (127.0.0.1:47820). Solo en el PC: en el celular no hay Eco local.
// Este archivo va IDÉNTICO en Biblioteca y en Tesis.
const ECO = "http://127.0.0.1:47820";
export const NOMBRES_ECO = { pdf: "Lectura", subrayado: "Subrayado", clase: "Clase", nota: "Nota", paideia: "Paideia" };
let apagadoHasta = 0; // tras un fallo no se insiste durante un minuto

export const ecoPosible = () => !/Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);

async function pedir(ruta, opciones = {}, ms = 4000) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(ECO + ruta, { ...opciones, signal: ctl.signal, cache: "no-store" });
    if (!r.ok) throw new Error(`Eco respondió ${r.status}`);
    return await r.json();
  } finally {
    clearTimeout(t);
  }
}

// null = Eco no está abierto en este equipo; [] = no encontró nada.
export async function buscarEnEco(consulta, n = 8) {
  if (!ecoPosible() || Date.now() < apagadoHasta || String(consulta).trim().length < 3) return null;
  try {
    return (await pedir(`/buscar?q=${encodeURIComponent(consulta)}&n=${n}`)).resultados || [];
  } catch {
    apagadoHasta = Date.now() + 60000;
    return null;
  }
}

export async function abrirEnEco(id) {
  const j = await pedir("/abrir", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: Number(id) }) }, 8000);
  return j.mensaje || (j.ok ? "Abierto" : "No se pudo abrir");
}
