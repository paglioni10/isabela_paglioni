const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const RAIZ = path.join(__dirname, '..');
const OUT = __dirname + '/';
// Fontes: as que o next/font baixa no build (rode 'npm run build' antes; os nomes mudam se a fonte mudar)
const M = path.join(RAIZ, '.next/static/media/');
const PLAYFAIR = path.join(M, '9d036f80216c14ee-s.p.3u4lli0-axodc.woff2'), INTER = path.join(M, '07c7676b89ed2778-s.p.2bn3s6zvc0dyp.woff2');
const ROSA = '#DB2777', ROSA_ESCURO = '#BE185D', TINTA = '#111827', BRANCO = '#FFFFFF', FUNDO = '#FFF5F7';
const txt = (f, w, s, tr, t) => JSON.parse(execFileSync('node', [path.join(__dirname, 'texto.cjs'), f, String(w), String(s), String(tr), t]).toString());

// P dobrado: haste com topo em 45° + faixa que dobra e volta encostando na haste
function P({ x0 = 52, w = 52, top = 24, bottom = 232, R = 72, t = 48, shift = 20, tuck = 14, cxoff = 28 } = {}) {
  const cx = x0 + w + cxoff, r = R - t, iTop = top + t, iBot = top + 2 * R - t, oBot = top + 2 * R;
  const haste = `M${x0} ${bottom}H${x0 + w}V${top + w}L${x0} ${top}Z`;
  const faixa = `M${x0 + shift} ${top}H${cx}A${R} ${R} 0 0 1 ${cx} ${oBot}H${x0 + w + tuck}V${iBot}H${cx}A${r} ${r} 0 0 0 ${cx} ${iTop}H${x0 + shift + t}Z`;
  return haste + faixa;
}
const NORMAL = P();
const BRANCA = P({ shift: 23, tuck: 17, t: 46 });           // versão invertida mais fina (irradiação)
const PEQUENO = P({ x0: 40, w: 60, top: 16, bottom: 240, R: 80, t: 56, shift: 31, tuck: 22, cxoff: 36 }); // ≤ 32 px

const svg = (vb, corpo, titulo = 'Isa Paglioni') =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" role="img" aria-label="${titulo}"><title>${titulo}</title>${corpo}</svg>\n`;
const salvar = (n, s) => fs.writeFileSync(OUT + n, s);

salvar('isa-paglioni-simbolo.svg', svg('0 0 256 256', `<path fill="${ROSA}" d="${NORMAL}"/>`));
salvar('isa-paglioni-simbolo-pequeno.svg', svg('0 0 256 256', `<path fill="${ROSA}" d="${PEQUENO}"/>`));
salvar('isa-paglioni-simbolo-branco.svg', svg('0 0 256 256', `<path fill="${BRANCO}" d="${BRANCA}"/>`));
salvar('isa-paglioni-simbolo-preto.svg', svg('0 0 256 256', `<path fill="#000" d="${NORMAL}"/>`));
salvar('isa-paglioni-icone-app.svg', svg('0 0 512 512',
  `<rect width="512" height="512" rx="112" fill="${ROSA}"/><g transform="translate(108 100) scale(1.15625)"><path fill="${BRANCO}" d="${PEQUENO}"/></g>`));

// textos em curvas
const nome = txt(PLAYFAIR, 500, 120, 0, 'Isa Paglioni');
const lema = txt(INTER, 500, 28, 220, 'PERSONAL ORGANIZER');
const nomeV = txt(PLAYFAIR, 500, 104, 0, 'Isa Paglioni');
const lemaV = txt(INTER, 500, 24, 220, 'PERSONAL ORGANIZER');

// horizontal: símbolo (bbox 52–204 × 24–232) + nome; bloco de texto centrado no símbolo
function horizontal(corP, corNome, corLema, d) {
  const k = 0.8, xT = 152 * k + 46, base1 = 138, base2 = 192;
  const W = Math.ceil(xT + Math.max(nome.largura, lema.largura) + 6);
  return svg(`0 34 ${W} 178`,
    `<path fill="${corP}" transform="translate(${-52 * k} ${40 - 24 * k}) scale(${k})" d="${d}"/>` +
    `<path fill="${corNome}" transform="translate(${xT} ${base1})" d="${nome.d}"/>` +
    `<path fill="${corLema}" transform="translate(${xT + 3} ${base2})" d="${lema.d}"/>`);
}
salvar('isa-paglioni-horizontal.svg', horizontal(ROSA, TINTA, ROSA_ESCURO, NORMAL));
salvar('isa-paglioni-horizontal-branco.svg', horizontal(BRANCO, BRANCO, BRANCO, BRANCA));

// vertical: símbolo em cima, nome e lema centrados embaixo
function vertical(corP, corNome, corLema, d) {
  const W = Math.ceil(Math.max(nomeV.largura, lemaV.largura) + 8);
  const sx = W / 2 - 128, b1 = 208 + 40 + 74, b2 = b1 + 52;
  return svg(`0 0 ${W} ${b2 + 6}`,
    `<path fill="${corP}" transform="translate(${sx} -24)" d="${d}"/>` +
    `<path fill="${corNome}" transform="translate(${(W - nomeV.largura) / 2} ${b1})" d="${nomeV.d}"/>` +
    `<path fill="${corLema}" transform="translate(${(W - lemaV.largura) / 2} ${b2})" d="${lemaV.d}"/>`);
}
salvar('isa-paglioni-vertical.svg', vertical(ROSA, TINTA, ROSA_ESCURO, NORMAL));
salvar('isa-paglioni-vertical-branco.svg', vertical(BRANCO, BRANCO, BRANCO, BRANCA));

const W = Math.ceil(nome.largura + 4);
salvar('isa-paglioni-nome.svg', svg(`0 0 ${W} 120`, `<path fill="${TINTA}" transform="translate(0 92)" d="${nome.d}"/>`));
console.log('ok', nome.largura, lema.largura, nomeV.largura);

// ---- módulo TS com os traçados, para o site, o painel, o PDF e a imagem de compartilhamento
const k = 0.8, xT = 152 * k + 46;
const Wh = Math.ceil(xT + Math.max(nome.largura, lema.largura) + 6);
const ts = `// GERADO por marca/build.cjs: não editar à mão. Traçados da marca da Isa Paglioni.
// Símbolo: o P de Paglioni feito de uma faixa que dobra no alto e volta encostando na haste.
export const MARCA_CORES = { rosa: '${ROSA}', rosaEscuro: '${ROSA_ESCURO}', tinta: '${TINTA}', fundo: '${FUNDO}' } as const

/** Símbolo com recorte justo (use com viewBox = SIMBOLO_VIEWBOX) */
export const SIMBOLO_VIEWBOX = '52 24 152 208'
export const SIMBOLO = '${NORMAL}'
/** Versão mais fina para fundo escuro (o branco "engorda" o desenho) */
export const SIMBOLO_BRANCO = '${BRANCA}'
/** Desenho para 32 px ou menos: vãos mais abertos (viewBox 0 0 256 256) */
export const SIMBOLO_PEQUENO = '${PEQUENO}'

/** Assinatura horizontal (símbolo + nome + PERSONAL ORGANIZER) */
export const HORIZONTAL = {
  viewBox: '0 34 ${Wh} 178',
  largura: ${Wh},
  altura: 178,
  partes: [
    { d: SIMBOLO, cor: 'simbolo', transform: 'translate(${-52 * k} ${40 - 24 * k}) scale(${k})' },
    { d: '${nome.d}', cor: 'nome', transform: 'translate(${xT} 138)' },
    { d: '${lema.d}', cor: 'lema', transform: 'translate(${xT + 3} 192)' },
  ],
} as const
`;
fs.writeFileSync(path.join(RAIZ, 'src/lib/marca.ts'), ts);
console.log('marca.ts', ts.length);
