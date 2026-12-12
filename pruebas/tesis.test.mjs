import { test } from "node:test";
import assert from "node:assert/strict";
import * as T from "../js/tesis.js";

test("cadenas", () => {
  const cs = T.conceptosDesdeTexto("apego: attachment, attachment style | MeSH: Object Attachment\nadolescentes: adolescent");
  assert.equal(cs.length, 2);
  assert.deepEqual(cs[0].mesh, ["Object Attachment"]);
  assert.equal(T.cadenaPubMed(cs, { desde: "2015" }), '(apego[tiab] OR attachment[tiab] OR "attachment style"[tiab] OR "Object Attachment"[MeSH Terms]) AND (adolescentes[tiab] OR adolescent[tiab]) AND ("2015"[dp] : "3000"[dp])');
  assert.equal(T.cadenaOpenAlex(cs), '(apego OR attachment OR "attachment style") AND (adolescentes OR adolescent)');
  assert.equal(T.conceptosDesdeTexto(T.conceptosATexto(cs))[0].sinonimos.length, 2);
});
test("palabras", () => {
  assert.equal(T.palabras("Hola mundo [@a, p. 3], según @b. ## Título"), 4);
});
const refs = [
  { id: "1", clave: "ruiz2021", tipo: "articulo", titulo: "A", autores: [{ apellido: "Ruiz", nombres: "Ana" }], anio: "2021", revista: "R", doi: "10.1234/x", verificado: { por: "Crossref" }, colecciones: ["c"] },
  { id: "2", clave: "paz2019", tipo: "libro", titulo: "B", autores: [{ apellido: "Paz", nombres: "Luis" }], anio: "2019", colecciones: ["c"] },
];
test("armarBorrador", () => {
  const b = T.armarBorrador([{ id: "s", titulo: "Intro", md: "Algo [@ruiz2021]. Otro [@nadie]." }], refs);
  assert.equal(b.secciones[0].md, "Algo (Ruiz, 2021). Otro ⟨@nadie?⟩.");
  assert.equal(b.referencias.length, 1);
  assert.deepEqual(b.faltan, ["nadie"]);
});
test("revisar", () => {
  const largo = Array(45).fill("palabra").join(" ");
  const s = [{ id: "s", titulo: "Intro", md: `Los estudios muestran que ${Array(40).fill("x").join(" ")} sí.\n\nComo dijo (Pérez, 2020) y “${largo}” [@ruiz2021].\n\nVer [@x] y Gómez et al (2001).` }];
  const a = T.revisar({ secciones: s, refs, coleccion: "c", proyecto: {} });
  const textos = a.map((x) => x.texto).join("\n");
  assert.match(textos, /no hay ninguna referencia con esa clave/);
  assert.match(textos, /escrita a mano/);
  assert.match(textos, /sin página/);
  assert.match(textos, /40 palabras/);
  assert.match(textos, /et al\.» lleva punto/);
  assert.match(textos, /sin citar ninguno/);
  assert.match(textos, /no está citada/);
  assert.equal(a[0].tipo, "error");
});
test("preguntaPICO", () => {
  assert.equal(T.preguntaPICO({ pico: { p: "adolescentes", i: "el apego seguro", o: "la ansiedad" }, enfoque: "exposicion" }), "En adolescentes, ¿se asocia el apego seguro con la ansiedad?");
});
