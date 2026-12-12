import { test } from "node:test";
import assert from "node:assert/strict";
import * as A from "../js/academico.js";

function simular(rutas) {
  globalThis.fetch = async (url, op = {}) => {
    for (const [patron, res] of rutas) if (url.includes(patron)) {
      const v = typeof res === "function" ? res(url, op) : res;
      if (v === 404) return { ok: false, status: 404 };
      return { ok: true, status: 200, json: async () => v, text: async () => (typeof v === "string" ? v : JSON.stringify(v)) };
    }
    return { ok: false, status: 404 };
  };
}

test("porDOI usa Crossref y si no doi.org", async () => {
  simular([["api.crossref.org/works/10.1000%2Fabc", { message: { type: "journal-article", title: ["T"], DOI: "10.1000/abc", issued: { "date-parts": [[2001]] } } }]]);
  const r = await A.porDOI("https://doi.org/10.1000/ABC");
  assert.equal(r.titulo, "T"); assert.equal(r._fuente, "Crossref");
  simular([["api.crossref.org", 404], ["doi.org/10.5281", (u, op) => { assert.match(op.headers.Accept, /csl/); return { type: "article-journal", title: "Dato", "container-title": "Zenodo", author: [{ family: "Ruiz", given: "Ana" }], issued: { "date-parts": [[2022]] } }; }]]);
  const z = await A.porDOI("10.5281/zenodo.1");
  assert.equal(z.revista, "Zenodo"); assert.equal(z._fuente, "doi.org"); assert.equal(z.doi, "10.5281/zenodo.1");
});

test("buscarPubMed junta resúmenes", async () => {
  simular([
    ["esearch", { esearchresult: { count: "2", idlist: ["11", "22"], querytranslation: "q" } }],
    ["esummary", { result: { 11: { uid: "11", title: "Uno.", authors: [{ name: "Paz A" }], pubdate: "2020", articleids: [] }, 22: { uid: "22", title: "Dos", authors: [], pubdate: "2019", articleids: [{ idtype: "doi", value: "10.1234/d" }] } } }],
    ["efetch", "<PubmedArticle><PMID Version=\"1\">11</PMID><AbstractText Label=\"BACKGROUND\">Algo.</AbstractText><Keyword>sleep</Keyword></PubmedArticle>"],
  ]);
  const r = await A.buscarPubMed("sleep");
  assert.equal(r.total, 2);
  assert.equal(r.resultados[0].resumen, "Background: Algo.");
  assert.deepEqual(r.resultados[0].palabras, ["sleep"]);
  assert.equal(r.resultados[1].doi, "10.1234/d");
});

test("verificar", async () => {
  simular([["api.crossref.org", { message: { type: "journal-article", title: ["Attachment in adolescence"], DOI: "10.1234/x" } }]]);
  assert.equal((await A.verificar({ doi: "10.1234/x", titulo: "Attachment in adolescence" })).ok, true);
  assert.equal((await A.verificar({ doi: "10.1234/x", titulo: "Something totally else here" })).ok, false);
  assert.equal((await A.verificar({ titulo: "x" })).ok, false);
});
