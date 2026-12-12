import { test } from "node:test";
import assert from "node:assert/strict";
import { xlsx, docx, enLinea, parrafosDesdeMarkdown } from "../js/oficina.js";
import { writeFileSync, mkdirSync } from "node:fs";
import { execSync } from "node:child_process";

test("enLinea", () => {
  assert.deepEqual(enLinea("a *b* **c** d"), [{ t: "a " }, { t: "b", i: true }, { t: " " }, { t: "c", b: true }, { t: " d" }]);
});
test("párrafos", () => {
  const p = parrafosDesdeMarkdown("## Método\n\nTexto *uno*.\n\n> cita larga\n\n- a\n- b");
  assert.equal(p.length, 5);
});
test("xlsx y docx se abren como zip válido", async () => {
  mkdirSync("/tmp/ofi", { recursive: true });
  const x = xlsx([{ nombre: "Matriz", columnas: ["Autor", "Año"], filas: [["Pérez & <Gómez>", 2020]] }]);
  writeFileSync("/tmp/ofi/m.xlsx", Buffer.from(await x.arrayBuffer()));
  const d = docx({ titulo: "Apego", autor: "Mateo", secciones: [{ titulo: "Introducción", md: "Hola *mundo*." }], referencias: [[{ t: "Pérez, A. (2020). " }, { t: "Libro", i: true }, { t: "." }]] });
  writeFileSync("/tmp/ofi/t.docx", Buffer.from(await d.arrayBuffer()));
  const lx = execSync("python3 -c \"import zipfile;z=zipfile.ZipFile('/tmp/ofi/m.xlsx');print(z.testzip());import xml.dom.minidom as m;[m.parseString(z.read(n)) for n in z.namelist()]\"").toString().trim();
  assert.equal(lx, "None");
  const ld = execSync("python3 -c \"import zipfile;z=zipfile.ZipFile('/tmp/ofi/t.docx');print(z.testzip());import xml.dom.minidom as m;[m.parseString(z.read(n)) for n in z.namelist()]\"").toString().trim();
  assert.equal(ld, "None");
});
