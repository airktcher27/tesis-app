// Referencias académicas: APA 7 (edición en español), cita en el texto, BibTeX, RIS, claves de cita y matriz de literatura.
// Lógica pura, sin red ni DOM (se prueba en Node). Este archivo va IDÉNTICO en Biblioteca y en Tesis.
//
// Una referencia es un registro de la colección "referencias" de Biblioteca:
// { id, tipo, titulo, autores: [{ apellido, nombres, grupo? }], anio, revista, volumen, numero, paginas, articulo,
//   editorial, edicion, editores: [...], libro, institucion, grado, informe, sitio, fecha, doi, pmid, pmcid, isbn, url,
//   resumen, idioma, palabras: [], clave, etiquetas: [], colecciones: [], huella, matriz: {...}, propuesto: {...},
//   verificado: { por, en }, origen, creada, actualizado }

export const TIPOS = {
  articulo: "Artículo de revista",
  libro: "Libro",
  capitulo: "Capítulo de libro",
  tesis: "Tesis",
  informe: "Informe",
  web: "Página web",
  ponencia: "Ponencia",
  otro: "Otro",
};

// Columnas de la matriz de literatura (en este orden en la tabla, el CSV y el Excel).
export const MATRIZ = [
  ["pais", "País"],
  ["poblacion", "Población"],
  ["muestra", "Muestra (n)"],
  ["diseno", "Diseño o método"],
  ["instrumentos", "Instrumentos"],
  ["variables", "Variables"],
  ["hallazgo", "Hallazgo principal"],
  ["limitaciones", "Limitaciones"],
  ["relevancia", "Relevancia"],
  ["notas", "Notas"],
];
export const RELEVANCIA = { 0: "Sin calificar", 1: "Baja", 2: "Media", 3: "Alta" };

// ---------- autores ----------
const PARTICULAS = new Set(["de", "del", "la", "las", "los", "da", "das", "do", "dos", "van", "von", "der", "den", "di", "du", "le", "ter", "ten", "zu"]);
const INSTITUCION = /\b(associat|asociaci|organi[sz]a|instit|universi|minist|societ|sociedad|fundaci|foundation|cent(er|re|ro)\b|council|consejo|comit|department|departamento|academ|gobierno|government|federaci|federation|colegio|college|agenc|oficina|office|naciones|nations|group|grupo|servicio|service|press\b|editorial|world|mundial)/i;

// «Donald Woods Winnicott» → { apellido: "Winnicott", nombres: "Donald Woods" }; con coma: «Apellido, Nombres».
export function partirNombre(texto) {
  let t = String(texto || "").replace(/\s+/g, " ").trim();
  if (/\.$/.test(t) && !/(^|[\s.-])\p{Lu}\.$/u.test(t)) t = t.slice(0, -1);
  if (!t) return null;
  if (/^\{.+\}$/.test(t)) return { apellido: t.slice(1, -1), nombres: "", grupo: true }; // {Organización} a propósito
  if (t.includes(",")) {
    const [apellido, ...resto] = t.split(",");
    return { apellido: apellido.trim(), nombres: resto.join(",").trim() };
  }
  const p = t.split(" ");
  if (p.length === 1 || INSTITUCION.test(t) || /^(\p{Lu}{2,}|\p{Lu}\.(\p{Lu}\.)+)$/u.test(t)) return { apellido: t, nombres: "", grupo: true };
  let i = p.length - 1;
  while (i > 1 && PARTICULAS.has(p[i - 1].toLowerCase()) && p[i - 1] === p[i - 1].toLowerCase()) i--;
  return { apellido: p.slice(i).join(" "), nombres: p.slice(0, i).join(" ") };
}

// Texto de autores separados por «;» (o por saltos de línea) → lista. «Pérez, Ana; Gómez, Luis».
export function autoresDesdeTexto(texto) {
  return String(texto || "").split(/\s*[;\n]\s*/).map(partirNombre).filter(Boolean);
}
export function autoresATexto(autores) {
  return (autores || []).map((a) => (a.grupo ? `{${a.apellido}}` : a.nombres ? `${a.apellido}, ${a.nombres}` : a.apellido)).join("; ");
}

// «Donald Woods» → «D. W.»; «Jean-Paul» → «J.-P.»; «D. W.» queda igual.
export function iniciales(nombres) {
  return String(nombres || "").split(/\s+/).filter(Boolean).map((n) => n.split("-").map((s) => {
    const letra = s.replace(/[.,]/g, "")[0];
    return letra ? `${letra.toUpperCase()}.` : "";
  }).join("-")).join(" ");
}
const autorAPA = (a) => (a.grupo || !a.nombres ? a.apellido : `${a.apellido}, ${iniciales(a.nombres)}`);
const autorInvertidoNo = (a) => (a.grupo || !a.nombres ? a.apellido : `${iniciales(a.nombres)} ${a.apellido}`); // editores: «A. B. Pérez»

const L = {
  es: { y: "y", sf: "s. f.", prensa: "en prensa", etal: "et al.", en: "En", ed: "Ed.", eds: "Eds.", pp: "pp.", p: "p.", art: "Artículo", edicion: (n) => `${n}.ª ed.`, recuperado: "", sinTitulo: "Sin título" },
  en: { y: "&", sf: "n.d.", prensa: "in press", etal: "et al.", en: "In", ed: "Ed.", eds: "Eds.", pp: "pp.", p: "p.", art: "Article", edicion: (n) => `${n}${["th", "st", "nd", "rd"][(n % 100 > 10 && n % 100 < 14) ? 0 : Math.min(n % 10, 4) % 4] || "th"} ed.`, recuperado: "", sinTitulo: "Untitled" },
};
const lengua = (idioma) => L[idioma] || L.es;

export function listaAutoresAPA(autores, idioma = "es") {
  const T = lengua(idioma);
  const n = (autores || []).map(autorAPA);
  if (!n.length) return "";
  if (n.length === 1) return n[0];
  const antes = idioma === "en" ? "," : "";
  if (n.length <= 20) return `${n.slice(0, -1).join(", ")}${antes} ${T.y} ${n.at(-1)}`;
  return `${n.slice(0, 19).join(", ")}, … ${n.at(-1)}`;
}
function listaEditores(editores, idioma) {
  const T = lengua(idioma);
  const n = (editores || []).map(autorInvertidoNo);
  if (!n.length) return "";
  if (n.length === 1) return n[0];
  if (n.length === 2) return `${n[0]} ${T.y} ${n[1]}`;
  return `${n.slice(0, -1).join(", ")}${idioma === "en" ? "," : ""} ${T.y} ${n.at(-1)}`;
}

// ---------- utilidades ----------
export function normalizarDOI(t) {
  const m = String(t || "").trim().match(/10\.\d{4,9}\/[^\s"<>]+/i);
  return m ? m[0].replace(/[.,;)\]]+$/, "").toLowerCase() : "";
}
export function normalizarPMID(t) {
  const s = String(t || "").trim();
  const m = s.match(/^(?:pmid[:\s]*)?(\d{5,9})$/i) || s.match(/pubmed\.ncbi\.nlm\.nih\.gov\/(\d{5,9})/i);
  return m ? m[1] : "";
}
export function normalizarISBN(t) {
  const s = String(t || "").toUpperCase().replace(/[^0-9X]/g, "");
  return s.length === 10 || s.length === 13 ? s : "";
}
// ¿Qué pegaste? doi | pmid | isbn | url | texto
export function queEs(entrada) {
  const t = String(entrada || "").trim();
  if (!t) return { clase: "vacio" };
  const doi = normalizarDOI(t);
  if (doi && (!/^https?:/i.test(t) || /doi\.org|\/doi\//i.test(t) || doi.length > 10)) return { clase: "doi", valor: doi };
  const pmid = normalizarPMID(t);
  if (pmid && !/^\d{10}$|^\d{13}$/.test(t.replace(/\D/g, ""))) return { clase: "pmid", valor: pmid };
  const isbn = /^(?:isbn[:\s]*)?[0-9][0-9\- ]{8,16}[0-9Xx]$/i.test(t) ? normalizarISBN(t) : "";
  if (isbn) return { clase: "isbn", valor: isbn };
  if (/^https?:\/\//i.test(t)) return { clase: "url", valor: t };
  return { clase: "texto", valor: t };
}

const plano = (s) => String(s ?? "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
export const textoPlano = plano;

// Parecido entre dos títulos (0 a 1), por palabras compartidas (Dice). Sirve para emparejar un PDF con su DOI.
const VACIAS = new Set("el la los las un una unos unas de del y e o u en a al por para con sin sobre the a an of and or in on for to with from at by is are".split(" "));
export function parecido(a, b) {
  const pa = plano(a).split(" ").filter((w) => w.length > 1 && !VACIAS.has(w));
  const pb = plano(b).split(" ").filter((w) => w.length > 1 && !VACIAS.has(w));
  if (!pa.length || !pb.length) return 0;
  const sb = new Map();
  for (const w of pb) sb.set(w, (sb.get(w) || 0) + 1);
  let comunes = 0;
  for (const w of pa) if (sb.get(w)) { comunes++; sb.set(w, sb.get(w) - 1); }
  return (2 * comunes) / (pa.length + pb.length);
}

const anioTexto = (r, T) => {
  const a = String(r.anio ?? "").trim();
  if (/prensa|press/i.test(a)) return T.prensa;
  const m = a.match(/\d{4}/);
  return m ? m[0] : T.sf;
};
const punto = (t) => (/[.?!]$/.test(t) ? t : `${t}.`);
const rango = (p) => String(p || "").trim().replace(/\s*[-–—]+\s*/g, "–");
const enlace = (r) => (r.doi ? `https://doi.org/${normalizarDOI(r.doi) || r.doi}` : r.url || "");

// ---------- APA 7 ----------
// Devuelve la referencia en partes [{ t, i }] (i = cursiva), para copiarla como texto, Markdown o HTML.
// `sufijo` es la letra para desambiguar (2020a, 2020b), que pone listaReferencias.
export function partesAPA(r, { idioma = "es", sufijo = "" } = {}) {
  const T = lengua(idioma);
  const tipo = r.tipo || "articulo";
  const autores = r.autores || [];
  const editores = r.editores || [];
  const anioBase = anioTexto(r, T);
  const anio = sufijo ? (anioBase === T.sf ? `${T.sf}-${sufijo}` : `${anioBase}${sufijo}`) : anioBase;
  const fechaWeb = tipo === "web" && r.fecha ? `, ${r.fecha}` : "";
  const titulo = String(r.titulo || "").trim() || T.sinTitulo;
  const out = [];
  const add = (t, i = false) => { if (t) out.push({ t, i }); };

  // Autor (o editores en un libro editado, o el título si no hay ninguno)
  let tituloArriba = false;
  if (autores.length) add(`${punto(listaAutoresAPA(autores, idioma))} (${anio}${fechaWeb}). `);
  else if (tipo === "libro" && editores.length) add(`${listaAutoresAPA(editores, idioma)} (${editores.length > 1 ? T.eds : T.ed}). (${anio}). `);
  else tituloArriba = true;

  const cursivaTitulo = ["libro", "tesis", "informe", "web", "otro"].includes(tipo);
  const tituloPartes = () => {
    if (cursivaTitulo) {
      add(titulo, true);
      const extra = [];
      if (tipo === "libro" && Number(r.edicion) > 1) extra.push(T.edicion(Number(r.edicion)));
      if (tipo === "informe" && r.informe) extra.push(r.informe);
      if (extra.length) add(` (${extra.join(", ")})`);
      if (tipo === "tesis") {
        const grado = r.grado || (idioma === "en" ? "Doctoral dissertation" : "Tesis doctoral");
        add(` [${[grado, r.institucion].filter(Boolean).join(", ")}]`);
      }
      add(/[.?!]$/.test(titulo) && !out.at(-1).t.endsWith("]") && !out.at(-1).t.endsWith(")") ? " " : ". ");
    } else {
      add(punto(titulo) + " ");
    }
  };
  if (tituloArriba) { tituloPartes(); add(`(${anio}${fechaWeb}). `); } else tituloPartes();

  if (tipo === "articulo") {
    if (r.revista) {
      add(r.revista, true);
      if (r.volumen) add(`, ${r.volumen}`, true);
      if (r.numero) add(`(${r.numero})`);
      if (r.articulo) add(`, ${T.art} ${r.articulo}`);
      else if (r.paginas) add(`, ${rango(r.paginas)}`);
      add(". ");
    }
  } else if (tipo === "capitulo") {
    const eds = editores.length ? `${listaEditores(editores, idioma)} (${editores.length > 1 ? T.eds : T.ed}), ` : "";
    add(`${T.en} ${eds}`);
    add(r.libro || (idioma === "en" ? "Untitled book" : "Libro sin título"), true);
    const extra = [Number(r.edicion) > 1 ? T.edicion(Number(r.edicion)) : "", r.paginas ? `${T.pp} ${rango(r.paginas)}` : ""].filter(Boolean);
    if (extra.length) add(` (${extra.join(", ")})`);
    add(". ");
    if (r.editorial) add(`${punto(r.editorial)} `);
  } else if (tipo === "ponencia") {
    if (r.revista) { add(r.revista, true); add(". "); }
    if (r.editorial) add(`${punto(r.editorial)} `);
  } else if (tipo === "web") {
    if (r.sitio && !autores.some((a) => a.apellido === r.sitio)) add(`${punto(r.sitio)} `);
  } else if (tipo === "tesis") {
    if (r.editorial) add(`${punto(r.editorial)} `); // repositorio o base de datos
  } else {
    // libro, informe, otro: la editorial (no se repite si es el mismo autor)
    if (r.editorial && !(autores.length === 1 && autores[0].apellido === r.editorial)) add(`${punto(r.editorial)} `);
  }
  add(enlace(r));
  const juntas = [];
  for (const p of out) { const u = juntas.at(-1); if (u && u.i === p.i) u.t += p.t; else juntas.push({ ...p }); }
  if (juntas.length) juntas[juntas.length - 1].t = juntas.at(-1).t.trimEnd();
  return juntas;
}

export const apaTexto = (r, op) => partesAPA(r, op).map((p) => p.t).join("");
export const apaMarkdown = (r, op) => partesAPA(r, op).map((p) => (p.i ? `*${p.t}*` : p.t)).join("");
const escaparHTML = (t) => String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
export const apaHTML = (r, op) => partesAPA(r, op).map((p) => (p.i ? `<i>${escaparHTML(p.t)}</i>` : escaparHTML(p.t))).join("");

// ---------- orden y desambiguación ----------
const autorOrden = (r) => plano((r.autores?.length ? r.autores : r.editores?.length ? r.editores : [{ apellido: r.titulo }]).map((a) => `${a.apellido} ${iniciales(a.nombres)}`).join(" "));
const anioOrden = (r) => {
  const a = String(r.anio ?? "");
  if (/prensa|press/i.test(a)) return 99999;
  const m = a.match(/\d{4}/);
  return m ? Number(m[0]) : 0; // s. f. va primero
};
export function ordenarAPA(refs) {
  return [...refs].sort((a, b) => autorOrden(a).localeCompare(autorOrden(b)) || anioOrden(a) - anioOrden(b) || plano(a.titulo).localeCompare(plano(b.titulo)));
}
// Mismos autores y mismo año → 2020a, 2020b (por título). Devuelve Map id → letra.
export function sufijos(refs) {
  const grupos = new Map();
  for (const r of refs) {
    const k = `${autorOrden(r)}|${anioOrden(r)}`;
    if (!grupos.has(k)) grupos.set(k, []);
    grupos.get(k).push(r);
  }
  const m = new Map();
  for (const g of grupos.values()) {
    if (g.length < 2) continue;
    g.sort((a, b) => plano(a.titulo).localeCompare(plano(b.titulo)));
    g.forEach((r, i) => m.set(r.id, String.fromCharCode(97 + i)));
  }
  return m;
}
// Lista de referencias ordenada, con letras donde hacen falta: [{ ref, partes }]
export function listaReferencias(refs, { idioma = "es" } = {}) {
  const suf = sufijos(refs);
  return ordenarAPA(refs).map((ref) => ({ ref, partes: partesAPA(ref, { idioma, sufijo: suf.get(ref.id) || "" }) }));
}

// ---------- cita en el texto ----------
function nombreCorto(r, idioma, narrativa) {
  const T = lengua(idioma);
  const a = r.autores?.length ? r.autores : r.tipo === "libro" ? r.editores || [] : [];
  if (!a.length) {
    const corto = String(r.titulo || T.sinTitulo).split(/[:.?]/)[0].split(" ").slice(0, 4).join(" ");
    return ["libro", "tesis", "informe", "web"].includes(r.tipo) ? `*${corto}*` : `«${corto}»`;
  }
  if (a.length === 1) return a[0].apellido;
  if (a.length === 2) return `${a[0].apellido} ${narrativa || idioma !== "en" ? T.y : "&"} ${a[1].apellido}`;
  return `${a[0].apellido} ${T.etal}`;
}
const pagina = (p, T) => {
  const s = String(p || "").trim();
  if (!s) return "";
  if (/^(p|pp|párr|parr|cap|para)\.?\s/i.test(s)) return `, ${s}`;
  return /[-–,]/.test(s) ? `, ${T.pp} ${rango(s)}` : `, ${T.p} ${s}`;
};

// Varias citas en un paréntesis: (Freud, 1915, 1923; Klein, 1946). Cada item: { ref, pagina, sufijo }.
export function citaParentetica(items, { idioma = "es" } = {}) {
  const T = lengua(idioma);
  const orden = [...items].sort((x, y) => plano(nombreCorto(x.ref, idioma)).localeCompare(plano(nombreCorto(y.ref, idioma))) || anioOrden(x.ref) - anioOrden(y.ref));
  const grupos = [];
  for (const it of orden) {
    const nombre = nombreCorto(it.ref, idioma, false);
    const anio = anioTexto(it.ref, T) + (it.sufijo || "");
    const u = grupos.at(-1);
    if (u && u.nombre === nombre && !u.conPagina && !it.pagina) u.anios.push(anio);
    else grupos.push({ nombre, anios: [anio + pagina(it.pagina, T)], conPagina: !!it.pagina });
  }
  return `(${grupos.map((g) => `${g.nombre}, ${g.anios.join(", ")}`).join("; ")})`;
}
export function citaNarrativa(item, { idioma = "es" } = {}) {
  const T = lengua(idioma);
  return `${nombreCorto(item.ref, idioma, true)} (${anioTexto(item.ref, T)}${item.sufijo || ""}${pagina(item.pagina, T)})`;
}

// ---------- claves de cita ----------
const ascii = (t) => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ß/g, "ss").replace(/[^A-Za-z0-9]/g, "").toLowerCase();
export function claveBase(r) {
  const a = (r.autores?.length ? r.autores : r.editores || [])[0];
  const palabra = String(r.titulo || "").split(/[\s:,.;¿?¡!()«»"'-]+/).find((w) => w && w.length > 2 && !VACIAS.has(w.toLowerCase())) || "obra";
  const ap = a ? ascii(a.grupo ? a.apellido.split(" ")[0] : a.apellido.split(" ").pop()) : "anonimo";
  return `${ap.slice(0, 20) || "anonimo"}${String(r.anio || "").match(/\d{4}/)?.[0] || "sf"}${ascii(palabra).slice(0, 16)}`;
}
// Una clave que no choque con las que ya existen (otras referencias).
export function claveUnica(r, existentes) {
  const usadas = new Set([...existentes].map((x) => String(x).toLowerCase()));
  const base = claveBase(r);
  if (!usadas.has(base)) return base;
  for (let i = 0; i < 26 * 27; i++) {
    const k = base + (i < 26 ? String.fromCharCode(97 + i) : String.fromCharCode(97 + Math.floor(i / 26) - 1) + String.fromCharCode(97 + (i % 26)));
    if (!usadas.has(k)) return k;
  }
  return `${base}${Date.now().toString(36)}`;
}

// ---------- duplicados ----------
export function duplicadoDe(r, lista) {
  const doi = normalizarDOI(r.doi);
  const pmid = normalizarPMID(r.pmid);
  return (lista || []).find((x) => x.id !== r.id && (
    (doi && normalizarDOI(x.doi) === doi) ||
    (pmid && normalizarPMID(x.pmid) === pmid) ||
    (r.isbn && x.isbn && normalizarISBN(r.isbn) === normalizarISBN(x.isbn) && r.tipo === x.tipo && !r.libro) ||
    (plano(r.titulo).length > 12 && plano(x.titulo) === plano(r.titulo) && anioOrden(x) === anioOrden(r))
  )) || null;
}

// ---------- desde las fuentes ----------
const limpiarHTML = (t) => String(t || "").replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/\s+/g, " ").trim();
const tipoCrossref = (t) => ({ "journal-article": "articulo", "book": "libro", "monograph": "libro", "edited-book": "libro", "reference-book": "libro",
  "book-chapter": "capitulo", "book-section": "capitulo", "book-part": "capitulo", "reference-entry": "capitulo", "dissertation": "tesis",
  "report": "informe", "report-component": "informe", "proceedings-article": "ponencia", "posted-content": "articulo" }[t] || "otro");
const persona = (a) => (a.family || a.given ? { apellido: String(a.family || a.given || "").trim(), nombres: a.family ? String(a.given || "").trim() : "" } : a.name ? { apellido: a.name, nombres: "", grupo: true } : null);

export function desdeCrossref(m) {
  if (!m) return null;
  const tipo = tipoCrossref(m.type);
  const fecha = m["published-print"] || m["published-online"] || m.issued || m.published || m.created;
  const anio = fecha?.["date-parts"]?.[0]?.[0] || "";
  const contenedor = (m["container-title"] || [])[0] || "";
  const r = {
    tipo,
    titulo: limpiarHTML([(m.title || [""])[0], (m.subtitle || [])[0]].filter(Boolean).join(": ")),
    autores: (m.author || []).map(persona).filter(Boolean),
    editores: (m.editor || []).map(persona).filter(Boolean),
    anio: anio ? String(anio) : "",
    doi: normalizarDOI(m.DOI),
    url: m.DOI ? `https://doi.org/${normalizarDOI(m.DOI)}` : m.URL || "",
    resumen: limpiarHTML(m.abstract || "").replace(/^(abstract|resumen)\s*/i, ""),
    idioma: m.language || "",
    isbn: normalizarISBN((m.ISBN || [])[0]),
  };
  if (tipo === "articulo" || tipo === "ponencia") {
    r.revista = limpiarHTML(contenedor);
    r.volumen = m.volume || "";
    r.numero = m.issue || "";
    r.paginas = m.page || "";
    if (!m.page && m["article-number"]) r.articulo = m["article-number"];
  } else if (tipo === "capitulo") {
    r.libro = limpiarHTML(contenedor);
    r.paginas = m.page || "";
    r.editorial = m.publisher || "";
  } else {
    r.editorial = m.publisher || "";
    if (tipo === "tesis") r.institucion = (m.institution || [])[0]?.name || "";
  }
  return r;
}

// PubMed: esummary (JSON) de un artículo. El resumen llega aparte (efetch); se pasa en `resumen`.
const MESES_EN = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
export function desdePubMed(s, resumen = "") {
  if (!s || s.error) return null;
  const ids = Object.fromEntries((s.articleids || []).map((x) => [x.idtype, x.value]));
  const autores = (s.authors || []).filter((a) => a.authtype === "Author" || !a.authtype).map((a) => {
    const m = String(a.name || "").match(/^(.+?)\s+([A-Z]{1,4})$/); // «Freud S» → apellido Freud, iniciales S
    return m ? { apellido: m[1], nombres: m[2].split("").join(" ") } : { apellido: a.name, nombres: "", grupo: true };
  });
  return {
    tipo: "articulo",
    titulo: limpiarHTML(s.title).replace(/\.$/, ""),
    autores,
    anio: String(s.pubdate || s.epubdate || "").match(/\d{4}/)?.[0] || "",
    revista: s.fulljournalname || s.source || "",
    volumen: s.volume || "",
    numero: s.issue || "",
    paginas: s.pages || "",
    doi: normalizarDOI(ids.doi || s.elocationid),
    pmid: String(s.uid || ids.pubmed || ""),
    pmcid: ids.pmc || ids.pmcid || "",
    idioma: (s.lang || [])[0] || "",
    resumen: limpiarHTML(resumen),
    url: ids.doi ? `https://doi.org/${normalizarDOI(ids.doi)}` : s.uid ? `https://pubmed.ncbi.nlm.nih.gov/${s.uid}/` : "",
  };
}
export const _mesesEn = MESES_EN;

// OpenAlex: resumen como índice invertido → texto.
export function resumenOpenAlex(indice) {
  if (!indice) return "";
  const pos = [];
  for (const [palabra, lugares] of Object.entries(indice)) for (const i of lugares) pos[i] = palabra;
  return pos.filter((x) => x !== undefined).join(" ");
}
export function desdeOpenAlex(w) {
  if (!w) return null;
  const tipo = { article: "articulo", review: "articulo", book: "libro", "book-chapter": "capitulo", dissertation: "tesis", report: "informe" }[w.type] || "articulo";
  const fuente = w.primary_location?.source || {};
  const b = w.biblio || {};
  const autores = (w.authorships || []).map((a) => partirNombre(a.author?.display_name)).filter(Boolean);
  const r = {
    tipo,
    titulo: limpiarHTML(w.title || w.display_name || ""),
    autores,
    anio: w.publication_year ? String(w.publication_year) : "",
    doi: normalizarDOI(w.doi),
    pmid: normalizarPMID(String(w.ids?.pmid || "").replace(/.*\//, "")),
    url: w.doi || w.primary_location?.landing_page_url || "",
    resumen: resumenOpenAlex(w.abstract_inverted_index),
    idioma: w.language || "",
    citas: w.cited_by_count ?? null,
    abierto: w.open_access?.oa_url || "",
    openalex: String(w.id || "").replace(/^https:\/\/openalex\.org\//, ""),
  };
  if (tipo === "articulo") Object.assign(r, { revista: fuente.display_name || "", volumen: b.volume || "", numero: b.issue || "", paginas: b.first_page ? [b.first_page, b.last_page].filter(Boolean).join("–") : "" });
  else if (tipo === "capitulo") Object.assign(r, { libro: fuente.display_name || "", paginas: b.first_page ? [b.first_page, b.last_page].filter(Boolean).join("–") : "" });
  else r.editorial = fuente.host_organization_name || fuente.display_name || "";
  return r;
}

export function desdeOpenLibrary(b, isbn) {
  if (!b) return null;
  return {
    tipo: "libro",
    titulo: [b.title, b.subtitle].filter(Boolean).join(": "),
    autores: (b.authors || []).map((a) => partirNombre(a.name)).filter(Boolean),
    anio: String(b.publish_date || "").match(/\d{4}/)?.[0] || "",
    editorial: (b.publishers || []).map((p) => p.name).join(", "),
    isbn: normalizarISBN(isbn),
    url: "",
  };
}

// Completa una referencia nueva con los campos de siempre.
export function nuevaReferencia(datos, { id, existentes = [], origen = "biblioteca", verificadoPor = "", ahora = new Date().toISOString() } = {}) {
  const r = {
    tipo: "articulo", titulo: "", autores: [], editores: [], anio: "", revista: "", volumen: "", numero: "", paginas: "", articulo: "",
    editorial: "", edicion: "", libro: "", institucion: "", grado: "", informe: "", sitio: "", fecha: "",
    doi: "", pmid: "", pmcid: "", isbn: "", url: "", resumen: "", idioma: "", palabras: [],
    etiquetas: [], colecciones: [], huella: "", matriz: {}, propuesto: {},
    ...datos,
  };
  r.id = id || r.id;
  r.doi = normalizarDOI(r.doi);
  r.clave = r.clave || claveUnica(r, existentes);
  r.origen = r.origen || origen;
  if (verificadoPor) r.verificado = { por: verificadoPor, en: ahora };
  r.creada = r.creada || ahora;
  r.actualizado = ahora;
  return r;
}

// ---------- BibTeX y RIS ----------
const TIPO_BIB = { articulo: "article", libro: "book", capitulo: "incollection", tesis: "phdthesis", informe: "techreport", web: "online", ponencia: "inproceedings", otro: "misc" };
const escBib = (t) => String(t).replace(/\\/g, "\\textbackslash{}").replace(/([&%$#_{}])/g, "\\$1").replace(/~/g, "\\textasciitilde{}").replace(/\^/g, "\\textasciicircum{}");
const autorBib = (a) => (a.grupo ? `{${escBib(a.apellido)}}` : a.nombres ? `${escBib(a.apellido)}, ${escBib(a.nombres)}` : escBib(a.apellido));
export function entradaBib(r) {
  const tipo = TIPO_BIB[r.tipo] || "misc";
  const c = [];
  const add = (k, v) => { if (String(v ?? "").trim()) c.push([k, v]); };
  add("author", (r.autores || []).map(autorBib).join(" and "));
  add("editor", (r.editores || []).map(autorBib).join(" and "));
  add("title", `{${escBib(r.titulo || "")}}`);
  add("year", String(r.anio || "").match(/\d{4}/)?.[0]);
  if (tipo === "article") { add("journal", escBib(r.revista || "")); add("volume", r.volumen); add("number", r.numero); add("pages", rango(r.paginas).replace("–", "--")); add("eid", r.articulo); }
  if (tipo === "incollection") { add("booktitle", escBib(r.libro || "")); add("pages", rango(r.paginas).replace("–", "--")); }
  if (tipo === "inproceedings") add("booktitle", escBib(r.revista || ""));
  if (tipo === "phdthesis") add("school", escBib(r.institucion || ""));
  if (["book", "incollection", "techreport", "misc", "inproceedings"].includes(tipo)) add("publisher", escBib(r.editorial || ""));
  if (Number(r.edicion) > 1) add("edition", r.edicion);
  add("isbn", r.isbn);
  add("doi", normalizarDOI(r.doi));
  if (!r.doi) add("url", r.url);
  add("pmid", r.pmid);
  return `@${tipo}{${r.clave || claveBase(r)},\n${c.map(([k, v]) => `  ${k} = {${v}}`).join(",\n")}\n}`;
}
export const bibtex = (refs) => refs.map(entradaBib).join("\n\n") + "\n";

const TIPO_RIS = { articulo: "JOUR", libro: "BOOK", capitulo: "CHAP", tesis: "THES", informe: "RPRT", web: "ELEC", ponencia: "CONF", otro: "GEN" };
export function entradaRIS(r) {
  const l = [`TY  - ${TIPO_RIS[r.tipo] || "GEN"}`];
  const add = (k, v) => { if (String(v ?? "").trim()) l.push(`${k}  - ${v}`); };
  for (const a of r.autores || []) add("AU", a.nombres ? `${a.apellido}, ${a.nombres}` : a.apellido);
  for (const a of r.editores || []) add("ED", a.nombres ? `${a.apellido}, ${a.nombres}` : a.apellido);
  add("TI", r.titulo);
  add("PY", String(r.anio || "").match(/\d{4}/)?.[0]);
  add(r.tipo === "capitulo" ? "BT" : "T2", r.tipo === "capitulo" ? r.libro : r.revista);
  add("VL", r.volumen); add("IS", r.numero);
  const [sp, ep] = rango(r.paginas).split("–");
  add("SP", sp); add("EP", ep);
  add("PB", r.editorial); add("SN", r.isbn); add("DO", normalizarDOI(r.doi)); add("UR", r.url);
  add("AB", r.resumen); add("LA", r.idioma);
  for (const k of r.palabras || []) add("KW", k);
  l.push("ER  - ");
  return l.join("\r\n");
}
export const ris = (refs) => refs.map(entradaRIS).join("\r\n\r\n") + "\r\n";

// ---------- matriz ----------
export function filaMatriz(r, { idioma = "es" } = {}) {
  const m = r.matriz || {};
  const a = r.autores || [];
  const autor = !a.length ? "" : a.length === 1 ? a[0].apellido : a.length === 2 ? `${a[0].apellido} y ${a[1].apellido}` : `${a[0].apellido} et al.`;
  return {
    clave: r.clave || "", autor, anio: anioTexto(r, lengua(idioma)), titulo: r.titulo || "", revista: r.revista || r.libro || r.editorial || "",
    ...Object.fromEntries(MATRIZ.map(([k]) => [k, k === "relevancia" ? (RELEVANCIA[m[k]] && m[k] ? RELEVANCIA[m[k]] : "") : String(m[k] ?? "")])),
    doi: normalizarDOI(r.doi), referencia: apaTexto(r, { idioma }),
  };
}
export const COLUMNAS_MATRIZ = [["clave", "Clave"], ["autor", "Autor"], ["anio", "Año"], ["titulo", "Título"], ["revista", "Revista o fuente"], ...MATRIZ, ["doi", "DOI"], ["referencia", "Referencia APA 7"]];
export function csvMatriz(refs, op) {
  const esc = (v) => (/[",\n;]/.test(v) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
  const filas = refs.map((r) => filaMatriz(r, op));
  return "\uFEFF" + [COLUMNAS_MATRIZ.map(([, n]) => esc(n)).join(","), ...filas.map((f) => COLUMNAS_MATRIZ.map(([k]) => esc(f[k] ?? "")).join(","))].join("\r\n") + "\r\n";
}
// ¿Cuántos campos de la matriz tiene llenos? (para «sin matriz» y la barra de avance)
export function matrizLlena(r) {
  const m = r.matriz || {};
  const claves = ["poblacion", "muestra", "diseno", "hallazgo"];
  return claves.filter((k) => String(m[k] ?? "").trim()).length / claves.length;
}

// ---------- citas en un borrador ----------
// Sintaxis (como Pandoc): [@clave], [@clave, p. 23], [@a; @b, pp. 4-5], y narrativa: @clave o @clave [p. 4].
const RE_GRUPO = /\[((?:[^\[\]]*?@[\w:.-]+[^\[\]]*?))\]/g;
const RE_NARRATIVA = /(^|[\s(«"'¿¡])@(\w(?:[\w:.-]*\w)?)(?:\s\[([^\]]+)\])?/g;
function partirGrupo(texto) {
  return texto.split(";").map((t) => {
    const m = t.trim().match(/^-?@(\w(?:[\w:.-]*\w)?)\s*,?\s*(.*)$/);
    return m ? { clave: m[1], pagina: m[2].trim() } : null;
  }).filter(Boolean);
}
// Todas las claves citadas en un texto (en orden, sin repetir).
export function clavesCitadas(texto) {
  const s = new Set();
  String(texto || "").replace(RE_GRUPO, (_, g) => { for (const it of partirGrupo(g)) s.add(it.clave); return ""; })
    .replace(RE_NARRATIVA, (_, __, k) => { s.add(k); return ""; });
  return [...s];
}
// Cambia las citas por su forma APA. `porClave`: Map clave → ref. Las claves que no existen quedan marcadas «⟨@clave?⟩».
export function renderCitas(texto, porClave, { idioma = "es", sufijo = new Map(), faltante = (k) => `⟨@${k}?⟩` } = {}) {
  const item = (it) => {
    const ref = porClave.get(it.clave);
    return ref ? { ref, pagina: it.pagina, sufijo: sufijo.get(ref.id) || "" } : null;
  };
  let out = String(texto || "").replace(RE_GRUPO, (todo, g) => {
    const its = partirGrupo(g);
    if (!its.length) return todo;
    const faltan = its.filter((it) => !porClave.get(it.clave));
    const hay = its.map(item).filter(Boolean);
    return (hay.length ? citaParentetica(hay, { idioma }) : "") + faltan.map((f) => faltante(f.clave)).join("");
  });
  out = out.replace(RE_NARRATIVA, (todo, antes, clave, pag) => {
    if (/[\w.-]$/.test(antes)) return todo; // un correo, no una cita
    const it = item({ clave, pagina: pag || "" });
    return antes + (it ? citaNarrativa(it, { idioma }) : faltante(clave));
  });
  return out;
}
