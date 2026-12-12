// Excel (.xlsx) y Word (.docx) sin librerías: son carpetas de XML dentro de un .zip.
// xlsx(hojas) → Blob · docx(documento) → Blob. Este archivo va IDÉNTICO en Biblioteca y en Tesis.
import { zip } from "./zip.js";

const esc = (t) => String(t ?? "").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';

// ---------- Excel ----------
function columna(n) {
  let s = "";
  for (n++; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
  return s;
}

// hojas: [{ nombre, columnas: ["Autor", ...], filas: [["Pérez", 2020, ...]], anchos?: [20, 8, ...] }]
export function xlsx(hojas) {
  const archivos = [];
  const tipos = hojas.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("");
  archivos.push({ nombre: "[Content_Types].xml", contenido: `${XML}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${tipos}</Types>` });
  archivos.push({ nombre: "_rels/.rels", contenido: `${XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>` });
  const nombres = new Set();
  const hojasXML = hojas.map((h, i) => {
    let n = String(h.nombre || `Hoja ${i + 1}`).replace(/[\\/?*[\]:]/g, " ").slice(0, 31) || `Hoja ${i + 1}`;
    while (nombres.has(n)) n = `${n.slice(0, 28)} ${i + 1}`;
    nombres.add(n);
    return `<sheet name="${esc(n)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`;
  }).join("");
  archivos.push({ nombre: "xl/workbook.xml", contenido: `${XML}<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${hojasXML}</sheets></workbook>` });
  archivos.push({ nombre: "xl/_rels/workbook.xml.rels", contenido: `${XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${hojas.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}<Relationship Id="rId${hojas.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>` });
  // Estilos: 0 normal (ajustar texto, arriba), 1 encabezado en negrita con fondo.
  archivos.push({ nombre: "xl/styles.xml", contenido: `${XML}<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE8E6F7"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf></cellXfs></styleSheet>` });
  hojas.forEach((h, i) => {
    const filas = [h.columnas, ...(h.filas || [])];
    const celdas = filas.map((f, r) => `<row r="${r + 1}">${f.map((v, c) => {
      const ref = `${columna(c)}${r + 1}`;
      const s = r === 0 ? ' s="1"' : "";
      if (typeof v === "number" && Number.isFinite(v)) return `<c r="${ref}"${s}><v>${v}</v></c>`;
      if (v === null || v === undefined || v === "") return "";
      return `<c r="${ref}"${s} t="inlineStr"><is><t xml:space="preserve">${esc(String(v).slice(0, 32000))}</t></is></c>`;
    }).join("")}</row>`).join("");
    const anchos = (h.anchos || h.columnas.map(() => 18)).map((w, c) => `<col min="${c + 1}" max="${c + 1}" width="${w}" customWidth="1"/>`).join("");
    const ultima = `${columna(Math.max(0, h.columnas.length - 1))}${filas.length}`;
    archivos.push({ nombre: `xl/worksheets/sheet${i + 1}.xml`, contenido: `${XML}<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${anchos}</cols><sheetData>${celdas}</sheetData>${filas.length > 1 ? `<autoFilter ref="A1:${ultima}"/>` : ""}</worksheet>` });
  });
  return new Blob([zip(archivos)], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}

// ---------- Word (formato APA 7 de estudiante) ----------
// Texto con *cursiva*, _cursiva_ y **negrita** → trozos [{ t, i, b }]
export function enLinea(texto) {
  const out = [];
  const re = /(\*\*[^*]+\*\*|\*[^*\s][^*]*\*|_[^_\s][^_]*_)/g;
  let ultimo = 0;
  for (const m of String(texto).matchAll(re)) {
    if (m.index > ultimo) out.push({ t: texto.slice(ultimo, m.index) });
    const s = m[0];
    if (s.startsWith("**")) out.push({ t: s.slice(2, -2), b: true });
    else out.push({ t: s.slice(1, -1), i: true });
    ultimo = m.index + s.length;
  }
  if (ultimo < texto.length) out.push({ t: texto.slice(ultimo) });
  return out;
}
const corrida = ({ t, i, b }) => `<w:r>${i || b ? `<w:rPr>${b ? "<w:b/>" : ""}${i ? "<w:i/>" : ""}</w:rPr>` : ""}<w:t xml:space="preserve">${esc(t)}</w:t></w:r>`;
const parrafo = (trozos, { estilo = "", centrado = false, sangria = true, colgante = false, izquierda = 0, saltoAntes = false, negrita = false, cursiva = false } = {}) => {
  const pPr = [];
  if (estilo) pPr.push(`<w:pStyle w:val="${estilo}"/>`);
  if (saltoAntes) pPr.push("<w:pageBreakBefore/>");
  if (colgante) pPr.push('<w:ind w:left="720" w:hanging="720"/>');
  else if (izquierda) pPr.push(`<w:ind w:left="${izquierda}" w:firstLine="0"/>`);
  else if (!sangria || centrado) pPr.push('<w:ind w:firstLine="0"/>');
  if (centrado) pPr.push('<w:jc w:val="center"/>');
  const t = (Array.isArray(trozos) ? trozos : enLinea(trozos)).map((x) => corrida({ ...x, b: x.b || negrita, i: x.i || cursiva })).join("");
  return `<w:p>${pPr.length ? `<w:pPr>${pPr.join("")}</w:pPr>` : ""}${t}</w:p>`;
};

// Markdown sencillo de una sección → párrafos APA.
export function parrafosDesdeMarkdown(md) {
  const out = [];
  const bloques = String(md || "").replace(/\r/g, "").split(/\n{2,}/);
  for (const b of bloques) {
    const t = b.trim();
    if (!t) continue;
    const h = t.match(/^(#{1,5})\s+(.+)$/);
    if (h && !t.includes("\n")) {
      const n = h[1].length;
      out.push(n === 1 ? parrafo(h[2], { centrado: true, negrita: true }) : n === 2 ? parrafo(h[2], { sangria: false, negrita: true }) : n === 3 ? parrafo(h[2], { sangria: false, negrita: true, cursiva: true }) : parrafo(h[2] + ".", { negrita: true, cursiva: n === 5 }));
      continue;
    }
    if (/^>\s?/.test(t)) {
      out.push(parrafo(t.replace(/^>\s?/gm, "").replace(/\n/g, " "), { izquierda: 720 }));
      continue;
    }
    if (/^([-*]|\d+[.)])\s/.test(t)) {
      for (const l of t.split("\n")) out.push(parrafo(l.replace(/^[-*]\s/, "• ").trim(), { izquierda: 720 }));
      continue;
    }
    out.push(parrafo(t.replace(/\n/g, " ")));
  }
  return out;
}

// doc: { titulo, autor, institucion, curso, profesor, fecha, secciones: [{ titulo, md }], referencias: [[{ t, i }]], fuente }
export function docx(doc) {
  const fuente = doc.fuente || "Times New Roman";
  const cuerpo = [];
  // Portada (APA 7, trabajo de estudiante)
  cuerpo.push(...Array.from({ length: 3 }, () => parrafo("", { centrado: true })));
  cuerpo.push(parrafo(doc.titulo || "Sin título", { centrado: true, negrita: true }));
  cuerpo.push(parrafo("", { centrado: true }));
  for (const l of [doc.autor, doc.institucion, doc.curso, doc.profesor, doc.fecha]) if (l) cuerpo.push(parrafo(l, { centrado: true }));
  // Cuerpo: el título se repite arriba de la primera página
  cuerpo.push(parrafo(doc.titulo || "Sin título", { centrado: true, negrita: true, saltoAntes: true }));
  let primera = true;
  for (const s of doc.secciones || []) {
    if (s.titulo && !(primera && s.sinTitulo)) cuerpo.push(parrafo(s.titulo, { centrado: true, negrita: true }));
    primera = false;
    cuerpo.push(...parrafosDesdeMarkdown(s.md));
  }
  if (doc.referencias?.length) {
    cuerpo.push(parrafo(doc.tituloReferencias || "Referencias", { centrado: true, negrita: true, saltoAntes: true }));
    for (const partes of doc.referencias) cuerpo.push(parrafo(partes, { colgante: true }));
  }
  const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
  const sect = '<w:sectPr><w:headerReference w:type="default" r:id="rId2"/><w:pgSz w:w="12240" w:h="15840"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="720" w:footer="720" w:gutter="0"/></w:sectPr>';
  const archivos = [
    { nombre: "[Content_Types].xml", contenido: `${XML}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/header1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>` },
    { nombre: "_rels/.rels", contenido: `${XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>` },
    { nombre: "docProps/core.xml", contenido: `${XML}<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${esc(doc.titulo || "")}</dc:title><dc:creator>${esc(doc.autor || "")}</dc:creator><dc:language>${esc(doc.idioma || "es-CO")}</dc:language></cp:coreProperties>` },
    { nombre: "word/_rels/document.xml.rels", contenido: `${XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="header1.xml"/></Relationships>` },
    { nombre: "word/styles.xml", contenido: `${XML}<w:styles ${W}><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="${esc(fuente)}" w:hAnsi="${esc(fuente)}" w:cs="${esc(fuente)}" w:eastAsia="${esc(fuente)}"/><w:sz w:val="24"/><w:szCs w:val="24"/><w:lang w:val="${esc(doc.idioma || "es-CO")}"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:before="0" w:after="0" w:line="480" w:lineRule="auto"/><w:ind w:firstLine="720"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style></w:styles>` },
    { nombre: "word/header1.xml", contenido: `${XML}<w:hdr ${W}><w:p><w:pPr><w:jc w:val="right"/><w:ind w:firstLine="0"/></w:pPr><w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText xml:space="preserve"> PAGE </w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:t>1</w:t></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r></w:p></w:hdr>` },
    { nombre: "word/document.xml", contenido: `${XML}<w:document ${W}><w:body>${cuerpo.join("")}${sect}</w:body></w:document>` },
  ];
  return new Blob([zip(archivos)], { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" });
}
