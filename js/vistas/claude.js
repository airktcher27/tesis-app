// Textos listos para pegarle a Claude. Con los conectores de Consensus y PubMed, y Eco abierto en el PC (con Tesis
// conectada en Eco), Claude lee el proyecto, busca, comprueba y deja sus aportes en tu Biblioteca o como comentarios.
// Nada queda «hecho» sin ti: las fuentes llegan marcadas «Propuesta por Claude» y la matriz como propuesta.
import { $, toast, proyectoActivo, seccionesDe, fuentesDe, copiar } from "../nucleo.js";
import { NOMBRES_TIPO, preguntaPICO } from "../tesis.js";

const REGLAS = `Reglas:
- No cites ni agregues nada que no hayas comprobado en Consensus o PubMed con su DOI o PMID real. Si no encuentras la fuente, dilo.
- Para guardar fuentes usa la herramienta de Eco «referencia_agregar» (solo acepta DOI o PMID que existan) con proyecto="{ID}".
- Escribe en español, en tono académico y claro. Sigue APA 7.`;

function cabecera(p) {
  return `Proyecto en mi app Tesis: «${p.titulo}» (${NOMBRES_TIPO[p.tipo] || p.tipo}, id ${p.id}).
Pregunta: ${p.pregunta || preguntaPICO(p) || "(aún sin escribir)"}
${p.objetivos.general ? `Objetivo general: ${p.objetivos.general}\n` : ""}${p.criterios.inclusion.length ? `Incluyo: ${p.criterios.inclusion.join("; ")}\n` : ""}${p.criterios.exclusion.length ? `Excluyo: ${p.criterios.exclusion.join("; ")}\n` : ""}`;
}

const PROMPTS = {
  idea: {
    titulo: "Afinar la pregunta con Claude",
    texto: "Claude te ayuda a acotar la pregunta y a encontrar los términos que usan los artículos (y sus MeSH).",
    armar: (p) => `${cabecera(p)}
Conceptos que tengo: ${p.conceptos.map((c) => c.nombre).join(", ") || "(ninguno)"}

Ayúdame a afinar esta pregunta de investigación:
1. Dime si es demasiado amplia o estrecha y propón 2 o 3 versiones mejores (con el formato PICO o, si es cualitativa, población, fenómeno y contexto).
2. Busca en Consensus y PubMed cuánto se ha estudiado: dime en 3 líneas qué se sabe y dónde parece haber un vacío, con 3 a 5 citas reales (autor, año y DOI o PMID).
3. Dame los conceptos con sinónimos en inglés y términos MeSH, en este formato, uno por línea:
concepto: sinónimo, sinónimo | MeSH: término
No guardes nada todavía; solo propón.`,
  },
  buscar: {
    titulo: "Buscar con Claude (Consensus y PubMed)",
    texto: "Claude busca con Consensus y PubMed, comprueba cada artículo y deja los que cumplan tus criterios en la colección del proyecto.",
    armar: (p) => `${cabecera(p)}
Cadena de PubMed: ${p.cadenas.pubmed || "(arma una con la pregunta)"}
Ya tengo ${fuentesDe(p).length} fuentes en el proyecto (míralas con «referencias_listar» antes de empezar, para no repetir).

Haz una búsqueda de literatura:
1. Busca en Consensus y en PubMed con la pregunta y la cadena (ajústala si hace falta y dime cómo).
2. Elige hasta 10 estudios que cumplan mis criterios, priorizando revisiones sistemáticas, metaanálisis y estudios empíricos recientes.
3. Por cada uno: autor y año, diseño, muestra, hallazgo principal en una línea, y por qué sirve para mi pregunta.
4. Guarda los que elegiste con «referencia_agregar» (proyecto="${p.id}") y llena su matriz con «matriz_proponer» (población, muestra, diseño, instrumentos, hallazgo y limitaciones).
5. Al final, dime qué no encontraste y qué buscarías después.

${REGLAS.replaceAll("{ID}", p.id)}`,
  },
  matriz: {
    titulo: "Llenar la matriz con Claude",
    texto: "Claude lee los resúmenes de tus fuentes y propone la matriz. Tú aceptas o descartas cada propuesta en Fuentes.",
    armar: (p) => {
      const faltan = fuentesDe(p).filter((r) => !(r.matriz?.hallazgo && r.matriz?.diseno));
      return `${cabecera(p)}
Llena la matriz de literatura de este proyecto. Lista las fuentes con «referencias_listar» (proyecto="${p.id}"). ${faltan.length ? `Faltan sobre todo: ${faltan.slice(0, 15).map((r) => "@" + r.clave).join(", ")}.` : ""}
Para cada fuente sin matriz completa:
1. Lee el resumen (y, si hace falta, el artículo en PubMed o Consensus).
2. Propón con «matriz_proponer»: país, población, muestra (n), diseño, instrumentos, variables, hallazgo principal (una oración), limitaciones y relevancia para mi pregunta (1 baja, 2 media, 3 alta).
3. Si un dato no aparece, déjalo vacío: no lo inventes.
Al final, dame en 5 líneas los patrones que ves (en qué coinciden y en qué no los estudios).`;
    },
  },
  seccion: {
    titulo: "Comentarios de Claude en esta sección",
    texto: "Claude lee la sección y te deja comentarios en el borrador (los ves al lado del texto y los resuelves tú).",
    armar: (p, { seccion } = {}) => {
      const s = seccionesDe(p).find((x) => x.id === seccion) || seccionesDe(p)[0];
      return `${cabecera(p)}
Lee la sección «${s?.titulo || ""}» con «tesis_leer» (proyecto="${p.id}") y déjame comentarios con «tesis_comentar» en esa sección (sección="${s?.id || ""}"):
- Claridad y orden del argumento, párrafo por párrafo.
- Afirmaciones que necesitan cita: para cada una, busca en Consensus o PubMed una fuente real y propónla (guárdala con «referencia_agregar» si de verdad respalda la idea).
- Citas que no dicen lo que el texto afirma: compruébalas con «verificar_cita».
- APA 7: formato de citas, et al., páginas en citas textuales.
No reescribas la sección: comenta citando el fragmento exacto, y sé concreto.`;
    },
  },
  revisar: {
    titulo: "Revisión por pares con Claude",
    texto: "Claude lee todo el borrador como lo haría un evaluador de revista o tu director, y deja comentarios por sección.",
    armar: (p) => `${cabecera(p)}
Haz una revisión por pares de mi borrador. Léelo completo con «tesis_leer» (proyecto="${p.id}") y revisa las fuentes con «referencias_listar».
Actúa como dos evaluadores: uno metodológico y uno experto en el tema. Para cada uno:
1. Resumen del trabajo en 3 líneas.
2. Fortalezas principales.
3. Problemas importantes (argumento, método, coherencia entre pregunta, objetivos y conclusiones).
4. Problemas menores (redacción, APA 7).
5. Literatura importante que falta: búscala en Consensus y PubMed y nómbrala con DOI o PMID reales.
Deja cada comentario concreto en su sección con «tesis_comentar», citando el fragmento. Al final, dame la decisión que tomarías (aceptar, cambios menores, cambios mayores) y las 3 cosas que yo debería arreglar primero.
${REGLAS.replaceAll("{ID}", p.id)}`,
  },
};

export function abrirClaude(tipo, extra = {}) {
  const p = proyectoActivo();
  const def = PROMPTS[tipo];
  if (!p || !def) return;
  $("#claude-titulo").textContent = def.titulo;
  $("#claude-texto").textContent = def.texto;
  $("#claude-prompt").value = def.armar(p, extra);
  $("#dialogo-claude").showModal();
}

export function iniciarClaude() {
  $("#boton-copiar-prompt").addEventListener("click", async () => {
    toast((await copiar($("#claude-prompt").value)) ? "Copiado: pégalo en Claude" : "No pude copiar; selecciónalo a mano");
  });
}
export const _prompts = PROMPTS;
