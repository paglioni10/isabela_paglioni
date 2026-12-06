// uso: node texto.cjs <fonte.woff2> <wght> <tamanho> <tracking em unidades/1000> "texto"
const { createRequire } = require('module');
const r = createRequire(require('path').join(__dirname, '..', 'package.json'));
const fk = r('fontkit');
const [,, arq, wght, tam, track, texto] = process.argv;
let f = fk.openSync(arq);
if (f.variationAxes && f.variationAxes.wght) f = f.getVariation({ wght: Number(wght) });
const run = f.layout(texto);
const esc = Number(tam) / f.unitsPerEm;
let x = 0, d = '';
run.glyphs.forEach((g, i) => {
  const p = g.path.scale(esc, -esc).translate(x, 0);
  d += p.toSVG();
  x += run.positions[i].xAdvance * esc + (i < run.glyphs.length - 1 ? Number(track) * Number(tam) / 1000 : 0);
});
const cap = f.capHeight * esc, asc = f.ascent * esc, desc = f.descent * esc;
console.log(JSON.stringify({ d, largura: +x.toFixed(2), cap: +cap.toFixed(2), asc: +asc.toFixed(2), desc: +desc.toFixed(2) }));
