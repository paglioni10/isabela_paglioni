# Marca Isa Paglioni: guia de uso

**A ideia:** o P de Paglioni feito de uma faixa que dobra no alto e volta para encostar na haste, como uma peça bem dobrada. A dobra é o detalhe que faz a marca ser só dela.

## Arquivos

| Arquivo | Quando usar |
|---|---|
| `isa-paglioni-horizontal.svg` | Padrão: site, PDF, assinatura de e-mail, cartão |
| `isa-paglioni-vertical.svg` | Espaços quadrados ou estreitos: capa de destaque, adesivo, avental |
| `isa-paglioni-simbolo.svg` | Só o P: foto de perfil, carimbo, marca d'água nas fotos |
| `isa-paglioni-simbolo-pequeno.svg` | O P para 32 px ou menos (vãos mais abertos para não sumirem) |
| `*-branco.svg` | Sobre fundo escuro ou sobre o rosa (o desenho branco é um pouco mais fino de propósito) |
| `isa-paglioni-simbolo-preto.svg`, `web/isa-paglioni-black.svg` | Impressão em uma cor (nota fiscal, carimbo, fax) |
| `isa-paglioni-icone-app.svg` | P branco no quadrado rosa: ícone de app |
| `web/` | Favicon, ícones do celular e PNGs prontos (gerados por `export_variants.py`) |

O site também tem cópias em `public/marca/`, e os traçados ficam em `src/lib/marca.ts`, usado pelo cabeçalho do site, pelo painel, pelo PDF do orçamento e pela imagem de compartilhamento.

## Cores

| | HEX | RGB | CMYK (aproximado) |
|---|---|---|---|
| Rosa (símbolo) | `#DB2777` | 219 39 119 | 0 82 46 14 |
| Rosa escuro (PERSONAL ORGANIZER) | `#BE185D` | 190 24 93 | 0 87 51 25 |
| Tinta (nome) | `#111827` | 17 24 39 | 56 38 0 85 |
| Fundo claro | `#FFF5F7` | 255 245 247 | 0 4 3 0 |

O CMYK é uma conversão: na gráfica, peça para casar com o HEX numa prova impressa.

## Fontes

- Nome: **Playfair Display** peso 500. Já está convertido em desenho nos arquivos, então não precisa instalar.
- PERSONAL ORGANIZER: **Inter** peso 500, letras bem espaçadas.
- As duas são livres (licença OFL), podem ser usadas em logo.

## Regras

- **Área de respiro:** em volta da marca, deixe livre pelo menos a largura da haste do P.
- **Tamanho mínimo:** símbolo com 16 px (use a versão pequena até 32 px); assinatura horizontal com 160 px de largura na tela ou 35 mm no papel.
- **Fundos aprovados:** branco, o fundo claro `#FFF5F7` e fotos claras (versão colorida); rosa, preto e fotos escuras (versão branca).
- **Não fazer:** mudar as cores, esticar ou girar, tirar o vão da dobra, contornar, pôr sombra ou degradê, trocar a fonte do nome, ou usar o P colorido sobre o rosa.

## Para gerar de novo

1. Rode `npm run build` uma vez: as fontes saem do cache do `next/font`.
2. Rode `node marca/build.cjs` para refazer os SVGs e o `src/lib/marca.ts`.
3. Os ícones da web saem do script `export_variants.py` da skill logo-design, com a versão pequena do símbolo como fonte.

## Observações

- Não há garantia de registro: antes de registrar a marca no INPI, vale uma busca de anterioridade.
- Os testes feitos: 16, 32 e 48 px, uma cor, invertida, borrada, espelhada, sobre o rosa e sobre foto.
