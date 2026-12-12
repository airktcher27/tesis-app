// Markdown sencillo → HTML, para la vista previa del borrador (lo mismo que entiende el Word: títulos, negrita,
// cursiva, citas en bloque con «> » y listas con «- »). El texto se escapa antes: nada de HTML del usuario pasa tal cual.
const esc = (t) => String(t ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const enLinea = (t) => esc(t)
  .replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>")
  .replace(/(^|[^*])\*([^*\n]+)\*/g, "$1<i>$2</i>")
  .replace(/⟨@([^⟩]+)\?⟩/g, '<mark class="cita-falta">@$1?</mark>');

export function marcadoHTML(md) {
  const bloques = String(md || "").replace(/\r/g, "").split(/\n{2,}/).map((b) => b.trim()).filter(Boolean);
  return bloques.map((b) => {
    const h = b.match(/^(#{1,4})\s+(.*)$/s);
    if (h) { const n = Math.min(4, h[1].length + 2); return `<h${n}>${enLinea(h[2])}</h${n}>`; }
    if (/^>\s?/.test(b)) return `<blockquote>${enLinea(b.replace(/^>\s?/gm, "").replace(/\n/g, " "))}</blockquote>`;
    const lineas = b.split("\n");
    if (lineas.every((l) => /^\s*[-*•]\s+/.test(l))) return `<ul>${lineas.map((l) => `<li>${enLinea(l.replace(/^\s*[-*•]\s+/, ""))}</li>`).join("")}</ul>`;
    if (lineas.every((l) => /^\s*\d+[.)]\s+/.test(l))) return `<ol>${lineas.map((l) => `<li>${enLinea(l.replace(/^\s*\d+[.)]\s+/, ""))}</li>`).join("")}</ol>`;
    return `<p>${enLinea(b.replace(/\n/g, " "))}</p>`;
  }).join("\n");
}
