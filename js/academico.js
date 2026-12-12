// Búsquedas en las bases académicas abiertas (Crossref, PubMed, OpenAlex, Open Library, Unpaywall).
// Todas son gratis y no piden cuenta. Este archivo va IDÉNTICO en Biblioteca y en Tesis.
import { desdeCrossref, desdePubMed, desdeOpenAlex, desdeOpenLibrary, normalizarDOI, normalizarPMID, normalizarISBN, parecido } from "./referencias.js";

// Correo opcional: Crossref, OpenAlex y Unpaywall atienden más rápido a quien lo da. Clave opcional de NCBI (PubMed).
const ajustes = { correo: "", ncbi: "" };
export function configurarAcademico({ correo = "", ncbi = "" } = {}) {
  ajustes.correo = String(correo || "").trim();
  ajustes.ncbi = String(ncbi || "").trim();
}

async function pedirJSON(url, { aceptar = "application/json", espera = 15000 } = {}) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), espera);
  try {
    const r = await fetch(url, { headers: { Accept: aceptar }, signal: ctl.signal });
    if (r.status === 404) return null;
    if (!r.ok) throw Object.assign(new Error(`La base respondió ${r.status}`), { code: r.status === 429 ? "MUCHAS" : "HTTP", status: r.status });
    return await r.json();
  } catch (e) {
    if (e.name === "AbortError") throw Object.assign(new Error("La base tardó demasiado en responder."), { code: "TIEMPO" });
    if (e instanceof TypeError) throw Object.assign(new Error("No pude conectar con la base (¿sin internet?)."), { code: "RED" });
    throw e;
  } finally {
    clearTimeout(t);
  }
}
async function pedirTexto(url) {
  const r = await fetch(url);
  if (!r.ok) return "";
  return r.text();
}
const conCorreo = (u, campo = "mailto") => (ajustes.correo ? `${u}${u.includes("?") ? "&" : "?"}${campo}=${encodeURIComponent(ajustes.correo)}` : u);
const conNCBI = (u) => (ajustes.ncbi ? `${u}&api_key=${encodeURIComponent(ajustes.ncbi)}` : u);
const EUTILS = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils";

// CSL-JSON (lo que da doi.org) se parece a Crossref; se adapta para usar el mismo lector.
function cslACrossref(c) {
  const tipo = { "article-journal": "journal-article", book: "book", chapter: "book-chapter", thesis: "dissertation", report: "report", "paper-conference": "proceedings-article" }[c.type] || c.type;
  const arr = (v) => (Array.isArray(v) ? v : v ? [v] : []);
  return { ...c, type: tipo, title: arr(c.title), "container-title": arr(c["container-title"]), ISBN: arr(c.ISBN), page: c.page, volume: c.volume, issue: c.issue, DOI: c.DOI };
}

// ---------- por identificador ----------
export async function porDOI(doi) {
  const d = normalizarDOI(doi);
  if (!d) return null;
  try {
    const j = await pedirJSON(conCorreo(`https://api.crossref.org/works/${encodeURIComponent(d)}`));
    if (j?.message) return { ...desdeCrossref(j.message), _fuente: "Crossref" };
  } catch (e) {
    if (e.code === "RED") throw e;
  }
  // Los DOI de DataCite, mEDRA y otros no están en Crossref: doi.org los describe todos.
  const c = await pedirJSON(`https://doi.org/${encodeURIComponent(d)}`, { aceptar: "application/vnd.citationstyles.csl+json" }).catch(() => null);
  return c ? { ...desdeCrossref(cslACrossref(c)), doi: d, _fuente: "doi.org" } : null;
}

function resumenDeXML(xml) {
  const partes = [...String(xml).matchAll(/<AbstractText([^>]*)>([\s\S]*?)<\/AbstractText>/g)].map((m) => {
    const etiqueta = m[1].match(/Label="([^"]+)"/)?.[1];
    return (etiqueta ? `${etiqueta.charAt(0)}${etiqueta.slice(1).toLowerCase()}: ` : "") + m[2];
  });
  return partes.join(" ");
}
function palabrasDeXML(xml) {
  return [...String(xml).matchAll(/<(?:DescriptorName|Keyword)[^>]*>([^<]+)<\/(?:DescriptorName|Keyword)>/g)].map((m) => m[1].trim());
}

export async function porPMID(pmid, { conResumen = true } = {}) {
  const id = normalizarPMID(pmid);
  if (!id) return null;
  const j = await pedirJSON(conNCBI(`${EUTILS}/esummary.fcgi?db=pubmed&retmode=json&id=${id}`));
  const s = j?.result?.[id];
  if (!s || s.error) return null;
  let resumen = "";
  let palabras = [];
  if (conResumen) {
    const xml = await pedirTexto(conNCBI(`${EUTILS}/efetch.fcgi?db=pubmed&retmode=xml&id=${id}`)).catch(() => "");
    resumen = resumenDeXML(xml);
    palabras = palabrasDeXML(xml).slice(0, 12);
  }
  return { ...desdePubMed(s, resumen), palabras, _fuente: "PubMed" };
}

export async function porISBN(isbn) {
  const i = normalizarISBN(isbn);
  if (!i) return null;
  const j = await pedirJSON(`https://openlibrary.org/api/books?bibkeys=ISBN:${i}&jscmd=data&format=json`);
  const b = j?.[`ISBN:${i}`];
  return b ? { ...desdeOpenLibrary(b, i), _fuente: "Open Library" } : null;
}

// ---------- búsquedas ----------
// PubMed: devuelve { total, resultados: [ref...] }. Acepta la sintaxis de PubMed (MeSH, AND/OR, [tiab], filtros).
export async function buscarPubMed(consulta, { max = 20, desde = 0, orden = "relevance" } = {}) {
  const u = conNCBI(`${EUTILS}/esearch.fcgi?db=pubmed&retmode=json&sort=${orden}&retmax=${max}&retstart=${desde}&term=${encodeURIComponent(consulta)}`);
  const j = await pedirJSON(u);
  const ids = j?.esearchresult?.idlist || [];
  const total = Number(j?.esearchresult?.count || 0);
  if (!ids.length) return { total, resultados: [], traduccion: j?.esearchresult?.querytranslation || "" };
  const s = await pedirJSON(conNCBI(`${EUTILS}/esummary.fcgi?db=pubmed&retmode=json&id=${ids.join(",")}`));
  // Resúmenes en un solo pedido
  const xml = await pedirTexto(conNCBI(`${EUTILS}/efetch.fcgi?db=pubmed&retmode=xml&id=${ids.join(",")}`)).catch(() => "");
  const porId = new Map();
  for (const art of String(xml).split("</PubmedArticle>")) {
    const id = art.match(/<PMID[^>]*>(\d+)<\/PMID>/)?.[1];
    if (id) porId.set(id, { resumen: resumenDeXML(art), palabras: palabrasDeXML(art).slice(0, 12) });
  }
  const resultados = ids.map((id) => {
    const r = desdePubMed(s?.result?.[id], porId.get(id)?.resumen || "");
    return r ? { ...r, palabras: porId.get(id)?.palabras || [], _fuente: "PubMed" } : null;
  }).filter(Boolean);
  return { total, resultados, traduccion: j?.esearchresult?.querytranslation || "" };
}

// OpenAlex: todas las disciplinas, en todos los idiomas (incluye mucho de América Latina).
export async function buscarOpenAlex(consulta, { max = 20, pagina = 1, desdeAnio = "", soloAbiertos = false, idioma = "" } = {}) {
  const filtros = ["type:article|review|book|book-chapter|dissertation"];
  if (desdeAnio) filtros.push(`from_publication_date:${desdeAnio}-01-01`);
  if (soloAbiertos) filtros.push("is_oa:true");
  if (idioma) filtros.push(`language:${idioma}`);
  const u = conCorreo(`https://api.openalex.org/works?search=${encodeURIComponent(consulta)}&per-page=${max}&page=${pagina}&filter=${filtros.join(",")}`);
  const j = await pedirJSON(u);
  return { total: j?.meta?.count || 0, resultados: (j?.results || []).map((w) => ({ ...desdeOpenAlex(w), _fuente: "OpenAlex" })) };
}

// Crossref por título (para ponerle DOI a un PDF). Devuelve candidatos con su parecido al título buscado.
export async function candidatosPorTitulo(titulo, { autor = "", anio = "", max = 5 } = {}) {
  const q = [titulo, autor].filter(Boolean).join(" ");
  const j = await pedirJSON(conCorreo(`https://api.crossref.org/works?query.bibliographic=${encodeURIComponent(q)}&rows=${max}&select=DOI,title,subtitle,author,issued,container-title,type,volume,issue,page,publisher,article-number,editor,ISBN`));
  return (j?.message?.items || []).map((m) => {
    const r = desdeCrossref(m);
    let p = parecido(titulo, r.titulo);
    if (anio && r.anio && String(anio) === r.anio) p = Math.min(1, p + 0.1);
    return { ...r, _fuente: "Crossref", parecido: Math.round(p * 100) / 100 };
  }).sort((a, b) => b.parecido - a.parecido);
}

// Versión gratis y legal de un artículo (Unpaywall pide un correo).
export async function versionAbierta(doi) {
  const d = normalizarDOI(doi);
  if (!d || !ajustes.correo) return null;
  const j = await pedirJSON(`https://api.unpaywall.org/v2/${encodeURIComponent(d)}?email=${encodeURIComponent(ajustes.correo)}`).catch(() => null);
  const l = j?.best_oa_location;
  return l ? { url: l.url_for_pdf || l.url, tipo: l.version || "", licencia: l.license || "" } : null;
}

// Lo que se pegue: DOI, PMID, ISBN o texto (texto → candidatos de Crossref).
export async function buscarIdentificador(clase, valor) {
  if (clase === "doi") return porDOI(valor);
  if (clase === "pmid") return porPMID(valor);
  if (clase === "isbn") return porISBN(valor);
  return null;
}

// ¿Existe de verdad? Revisa que el DOI o el PMID existan y que el título coincida. Devuelve { ok, motivo, datos }.
export async function verificar(ref) {
  const d = normalizarDOI(ref.doi);
  const p = normalizarPMID(ref.pmid);
  if (!d && !p) return { ok: false, motivo: "No tiene DOI ni PMID para comprobarla." };
  const datos = d ? await porDOI(d) : await porPMID(p, { conResumen: false });
  if (!datos) return { ok: false, motivo: d ? "Ese DOI no existe en Crossref ni en doi.org." : "Ese PMID no existe en PubMed." };
  const similitud = ref.titulo ? parecido(ref.titulo, datos.titulo) : 1;
  if (similitud < 0.5) return { ok: false, motivo: `El título no coincide con el registrado: «${datos.titulo}».`, datos, similitud };
  return { ok: true, motivo: `Comprobada en ${datos._fuente}.`, datos, similitud };
}
