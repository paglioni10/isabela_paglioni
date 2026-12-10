# Produtora: gerador das peças do Instagram

Transforma fotos de trabalho em peças prontas para o Instagram da Isa, seguindo o guia visual "Identidade Isa Paglioni" (design system no Claude). As cores e medidas vêm de `tokens.json`, cópia do guia: mudou o guia, copie o `tokens.json` de novo.

## Uso

```bash
pip install pillow
python tools/produtora/gerar.py roteiro.json
```

O roteiro é uma lista de peças em JSON (veja `exemplo.json`). Caminhos relativos partem da pasta do roteiro. Destaque em rosa: marque o trecho com asteriscos, como em `"Cada coisa no *seu lugar.*"`.

## Modelos

| Modelo | Campos | Sai |
|---|---|---|
| `story_frase` | `foto`, `frase`, `saida` | Story 1080×1920: frase numa faixa rosada, foto embaixo |
| `story_antes_depois` | `antes`, `depois`, `saida` | Story dividido ao meio com os selos ANTES e DEPOIS |
| `story_dica` | `titulo`, `texto`, `foto`, `saida` | Story com selo DICA, título, até 3 linhas e foto em cartão |
| `capa_reel` | `foto`, `titulo`, `saida`, `apoio`? | Capa 1080×1920 com o título no recorte que a grade mostra |
| `carrossel` | `capa`, `passos`, `final`, `pasta` | Slides 1080×1350: capa, um slide por passo e o chamado final |
| `capa_destaque` | `letra`, `saida` | Capa de destaque com a inicial em Playfair itálico |

Opcional em qualquer foto: `foco` (`[x, y]` de 0 a 1) diz que parte da foto preservar no recorte. O padrão é o centro.

## Regras que o gerador garante

- Fotos de borda a borda, sem filtro, recortadas sem distorcer.
- Títulos reduzem a fonte até caber no número de linhas do guia (2 no story e na capa, 3 no texto).
- O texto do story respeita as áreas seguras (250px no topo, 340px na base). Se não couber, o gerador para com erro em vez de gerar uma peça cortada.
- As peças saem sem os metadados da foto original, inclusive a localização GPS.

## Fontes

O guia usa **Playfair Display** e **Inter** (Google Fonts, licença OFL). Coloque os arquivos em `fonts/`:

- `PlayfairDisplay[wght].ttf` e `PlayfairDisplay-Italic[wght].ttf`
- `Inter[opsz,wght].ttf`

Sem eles, o gerador usa Georgia e Segoe UI do Windows e avisa no final. Num servidor Linux, os arquivos em `fonts/` são obrigatórios.

## Reels (vídeo)

`reel.py` transforma um vídeo bruto da Isa falando num reel 1080×1920 com a marca, usando o Concat (editor com MCP) e o modelo "Isa" (`Videos\isa\projetos\modelo-isa`, guia em `Videos\isa\modelo\LEIA-ME.md`).

```bash
pip install faster-whisper   # e FFmpeg no PATH
python tools/produtora/reel.py analisar "C:/Users/Nicolas/Videos/isa/brutos/video.mp4" --nome "2026-12-11 calcas"
python tools/produtora/reel.py cortar "2026-12-11 calcas" --inicio 15.8 --fim 51.4
# preencher o título e revisar as legendas em projetos/<nome>/roteiro.json
python tools/produtora/reel.py montar "2026-12-11 calcas"
```

| Passo | O que faz |
|---|---|
| `analisar` | Transcreve a fala (Whisper medium com o vocabulário da Isa), aplica as correções já aprendidas, acha os silêncios e sugere ganchos: o começo de cada frase com pergunta, número ou palavra-gatilho ("sabe", "dica", "nunca"…), com o segundo exato |
| `cortar` | Troca o trecho à mão (`--inicio`, `--fim`) e refaz as legendas só com a fala dele. Guarda a versão anterior em `roteiro.anterior.json` |
| `montar` | Aprende as correções da revisão, copia o modelo, encaixa o bruto, tira silêncios maiores que `cortar_silencios_de`, põe título e legendas, gera 3 prévias em `previas/` e exporta para `Videos\isa\editados\<nome>.mp4`. `--sem-exportar` só monta; `--refazer` monta de novo |

### Como os erros são reduzidos

1. **Transcrição.** O Whisper roda no modelo medium e recebe o vocabulário de `reel-glossario.json` (closet, calceiro, colmeias…). No vídeo de teste, isso corrigiu "coméias" e eliminou uma palavra sem sentido, e o texto passou a vir pontuado.
2. **Correções que se acumulam.** As trocas do glossário (`"correcoes"`) são aplicadas a cada vídeo. Ao rodar `montar`, o script compara as legendas revisadas com as da máquina e acrescenta ao glossário as palavras trocadas (só trocas de 1 ou 2 palavras de 4 letras ou mais). Cada erro só precisa ser corrigido uma vez. O arquivo pode ser editado à mão.

Escolher o trecho e escrever o título continuam manuais. Uma versão em que o Claude sugere trecho, títulos e correções está guardada na branch `reel-claude`, ainda em avaliação por causa do custo.

Regras:
- O bruto nunca é alterado.
- O roteiro não monta sem título.
- "50 reais" vira "R$ 50" com espaço que não quebra.
- A legenda sai com até 2 linhas de 24 caracteres.
- Vídeo sem som é recusado.
- **Conferir as prévias e as legendas continua obrigatório antes de postar.**
