import { test } from "node:test";
import assert from "node:assert/strict";
import * as R from "../js/referencias.js";

const art = {
  id: "a1", tipo: "articulo", titulo: "Attachment and loss: a review", anio: "2019",
  autores: R.autoresDesdeTexto("Bowlby, John; Ainsworth, Mary D. Salter"),
  revista: "Journal of Child Psychology", volumen: "12", numero: "3", paginas: "45-67", doi: "https://doi.org/10.1234/ABC.5",
};

test("partirNombre", () => {
  assert.deepEqual(R.partirNombre("Donald Woods Winnicott"), { apellido: "Winnicott", nombres: "Donald Woods" });
  assert.deepEqual(R.partirNombre("Ludwig van Beethoven"), { apellido: "van Beethoven", nombres: "Ludwig" });
  assert.equal(R.partirNombre("American Psychological Association").grupo, true);
  assert.equal(R.partirNombre("Pérez, Ana").apellido, "Pérez");
});

test("iniciales", () => {
  assert.equal(R.iniciales("Jean-Paul"), "J.-P.");
  assert.equal(R.iniciales("Mary D. Salter"), "M. D. S.");
});

test("APA artículo", () => {
  assert.equal(R.apaTexto(art), "Bowlby, J. y Ainsworth, M. D. S. (2019). Attachment and loss: a review. Journal of Child Psychology, 12(3), 45–67. https://doi.org/10.1234/abc.5");
  const p = R.partesAPA(art);
  assert.ok(p.some((x) => x.i && x.t.includes("Journal of Child Psychology, ")));
  assert.match(R.apaHTML(art), /<i>Journal of Child Psychology, 12<\/i>\(3\)/);
});

test("APA artículo con número de artículo y sin fecha", () => {
  const r = { ...art, anio: "", paginas: "", articulo: "e0123" };
  assert.match(R.apaTexto(r), /\(s\. f\.\)\. .*Artículo e0123\./);
});

test("APA libro, edición y editorial", () => {
  const r = { tipo: "libro", titulo: "Playing and reality", autores: [R.partirNombre("Donald Woods Winnicott")], anio: 1971, edicion: 2, editorial: "Tavistock" };
  assert.equal(R.apaTexto(r), "Winnicott, D. W. (1971). Playing and reality (2.ª ed.). Tavistock.");
});

test("APA libro editado y capítulo", () => {
  const ed = { tipo: "libro", titulo: "Manual", editores: R.autoresDesdeTexto("Gómez, Luis; Ruiz, Ana"), anio: "2020", editorial: "Paidós" };
  assert.equal(R.apaTexto(ed), "Gómez, L. y Ruiz, A. (Eds.). (2020). Manual. Paidós.");
  const cap = { tipo: "capitulo", titulo: "El juego", autores: R.autoresDesdeTexto("Klein, Melanie"), anio: "1932", libro: "Obras", editores: R.autoresDesdeTexto("Gómez, Luis"), paginas: "10-20", editorial: "Paidós" };
  assert.equal(R.apaTexto(cap), "Klein, M. (1932). El juego. En L. Gómez (Ed.), Obras (pp. 10–20). Paidós.");
});

test("APA tesis", () => {
  const t = { tipo: "tesis", titulo: "Apego en Bogotá", autores: R.autoresDesdeTexto("Ramírez, Juan"), anio: "2021", grado: "Tesis de maestría", institucion: "Universidad Nacional de Colombia", editorial: "Repositorio UNAL" };
  assert.equal(R.apaTexto(t), "Ramírez, J. (2021). Apego en Bogotá [Tesis de maestría, Universidad Nacional de Colombia]. Repositorio UNAL.");
});

test("más de 20 autores", () => {
  const autores = Array.from({ length: 23 }, (_, i) => ({ apellido: `A${i + 1}`, nombres: "B" }));
  const t = R.listaAutoresAPA(autores);
  assert.match(t, /A19, B\., … A23, B\.$/);
  assert.ok(!t.includes("A20,"));
});

test("cita en el texto", () => {
  const una = { ...art, autores: [art.autores[0]] };
  const tres = { ...art, id: "a3", autores: R.autoresDesdeTexto("Uno, A; Dos, B; Tres, C"), anio: "2001" };
  assert.equal(R.citaParentetica([{ ref: una }]), "(Bowlby, 2019)");
  assert.equal(R.citaParentetica([{ ref: art, pagina: "23" }]), "(Bowlby y Ainsworth, 2019, p. 23)");
  assert.equal(R.citaNarrativa({ ref: tres }), "Uno et al. (2001)");
  assert.equal(R.citaParentetica([{ ref: tres }, { ref: una, pagina: "4-5" }]), "(Bowlby, 2019, pp. 4–5; Uno et al., 2001)");
});

test("orden y sufijos a/b", () => {
  const a = { id: "x", tipo: "libro", titulo: "Zeta", autores: [{ apellido: "Freud", nombres: "S" }], anio: "1915" };
  const b = { id: "y", tipo: "libro", titulo: "Alfa", autores: [{ apellido: "Freud", nombres: "S" }], anio: "1915" };
  const c = { id: "z", tipo: "libro", titulo: "Otro", autores: [{ apellido: "Adler", nombres: "A" }], anio: "1920" };
  const lista = R.listaReferencias([a, b, c]);
  assert.deepEqual(lista.map((x) => x.ref.id), ["z", "y", "x"]);
  assert.match(lista[1].partes.map((p) => p.t).join(""), /\(1915a\)/);
  assert.equal(R.citaParentetica([{ ref: b, sufijo: "a" }, { ref: a, sufijo: "b" }]), "(Freud, 1915a, 1915b)");
});

test("claves únicas", () => {
  const k = R.claveBase(art);
  assert.equal(k, "bowlby2019attachment");
  assert.equal(R.claveUnica(art, [k]), k + "a");
  assert.equal(R.claveBase({ titulo: "Él niño", autores: [{ apellido: "Núñez" }] }), "nunezsfnino");
});

test("queEs", () => {
  assert.equal(R.queEs("https://doi.org/10.1037/0003-066X.59.1.29").clase, "doi");
  assert.equal(R.queEs("PMID: 31452104").valor, "31452104");
  assert.equal(R.queEs("978-84-376-0494-7").clase, "isbn");
  assert.equal(R.queEs("apego seguro adolescentes").clase, "texto");
});

test("duplicados", () => {
  assert.ok(R.duplicadoDe({ id: "n", doi: "10.1234/abc.5" }, [art]));
  assert.equal(R.duplicadoDe({ id: "n", doi: "10.1/otro" }, [art]), null);
});

test("desdeCrossref", () => {
  const r = R.desdeCrossref({
    type: "journal-article", title: ["Hello <i>world</i>"], author: [{ given: "Ana María", family: "López" }, { name: "WHO" }],
    issued: { "date-parts": [[2020, 5]] }, "container-title": ["Psicología"], volume: "3", issue: "1", page: "1-9", DOI: "10.5555/X",
  });
  assert.equal(r.titulo, "Hello world");
  assert.equal(r.autores[1].grupo, true);
  assert.equal(R.apaTexto(r), "López, A. M. y WHO. (2020). Hello world. Psicología, 3(1), 1–9. https://doi.org/10.5555/x");
});

test("desdePubMed y OpenAlex", () => {
  const p = R.desdePubMed({ uid: "123456", title: "Sleep and mood.", authors: [{ name: "Smith JA", authtype: "Author" }], pubdate: "2018 Mar", fulljournalname: "Sleep", volume: "4", issue: "2", pages: "10-2", articleids: [{ idtype: "doi", value: "10.9/s" }] });
  assert.equal(p.autores[0].nombres, "J A");
  assert.match(R.apaTexto(p), /^Smith, J\. A\. \(2018\)\. Sleep and mood\. Sleep, 4\(2\), 10–2\./);
  const o = R.desdeOpenAlex({ type: "article", title: "T", publication_year: 2022, doi: "https://doi.org/10.1/z", authorships: [{ author: { display_name: "Carlos Pérez" } }], abstract_inverted_index: { hola: [0], mundo: [1] }, primary_location: { source: { display_name: "Rev" } }, biblio: { volume: "1" } });
  assert.equal(o.resumen, "hola mundo");
  assert.equal(o.autores[0].apellido, "Pérez");
});

test("BibTeX y RIS", () => {
  const b = R.entradaBib({ ...art, clave: "bowlby2019" });
  assert.match(b, /^@article\{bowlby2019,/);
  assert.match(b, /pages = \{45--67\}/);
  assert.match(b, /author = \{Bowlby, John and Ainsworth, Mary D\. Salter\}/);
  const r = R.entradaRIS(art);
  assert.match(r, /TY  - JOUR/);
  assert.match(r, /SP  - 45\r\nEP  - 67/);
});

test("matriz CSV", () => {
  const r = { ...art, matriz: { pais: "Colombia", relevancia: 3, hallazgo: "Más apego, menos ansiedad" } };
  const csv = R.csvMatriz([r]);
  assert.ok(csv.startsWith("﻿Clave,Autor"));
  assert.match(csv, /Colombia/);
  assert.match(csv, /Alta/);
  assert.equal(R.matrizLlena(r), 0.25);
});

test("citas en un borrador", () => {
  const ref = { ...art, clave: "bowlby2019" };
  const m = new Map([["bowlby2019", ref]]);
  assert.deepEqual(R.clavesCitadas("Como dice @bowlby2019 y [@otro; @bowlby2019, p. 3]."), ["otro", "bowlby2019"]);
  assert.equal(R.renderCitas("Hallazgo [@bowlby2019, p. 3].", m), "Hallazgo (Bowlby y Ainsworth, 2019, p. 3).");
  assert.equal(R.renderCitas("Según @bowlby2019 [p. 9], sí.", m), "Según Bowlby y Ainsworth (2019, p. 9), sí.");
  assert.equal(R.renderCitas("Ver [@nada].", m), "Ver ⟨@nada?⟩.");
  assert.equal(R.renderCitas("correo ana@bowlby2019.com", m), "correo ana@bowlby2019.com");
});

test("parecido", () => {
  assert.ok(R.parecido("Attachment and loss: a review", "attachment loss review") > 0.9);
  assert.ok(R.parecido("Apego", "Sueño y memoria") < 0.1);
});
