"""Reel da Isa a partir de um vídeo bruto, em dois passos.

    python tools/produtora/reel.py analisar <bruto.mp4> [--nome "2026-12-11 calcas"]
    (revisar projetos/<nome>/roteiro.json: título, início/fim, legendas)
    python tools/produtora/reel.py montar <nome> [--refazer]

`analisar` transcreve a fala (faster-whisper), acha os silêncios (FFmpeg),
sugere o corte e os ganchos e escreve o roteiro. `montar` copia o modelo
"Isa" do Concat, encaixa o bruto, corta os silêncios, põe título e
legendas, tira 3 prévias e exporta 1080×1920 para `editados`.
O bruto original nunca é alterado.
"""

import argparse
import json
import re
import shutil
import subprocess
import sys
import time
import unicodedata
from datetime import date
from pathlib import Path

BASE = Path.home() / "Videos" / "isa"
PROJETOS = BASE / "projetos"
EDITADOS = BASE / "editados"
MODELO = PROJETOS / "modelo-isa"
CONCAT = Path.home() / "AppData/Local/Programs/Concat/concat.exe"

# Ids fixos do projeto modelo-isa (ver Videos/isa/modelo/LEIA-ME.md).
SLOT, CLIPE_EXEMPLO, ENCERRAMENTO, TITULO = "m6", "c8", "c9", "c10"
LEGENDAS_EXEMPLO, LANE_LEGENDA, LANE_VIDEO = ["c12", "c13"], "t11", "t2"

LEGENDA_ESTILO = {"fontFamily": "Inter", "fontSize": 0.034, "maxWidth": 0.82,
                  "shadow": False, "background": "#1a1a1acc", "textCase": "original"}
TITULO_ESTILO = {"fontFamily": "Playfair Display", "fontSize": 0.044, "maxWidth": 0.9,
                 "shadow": False, "background": "#db2777", "textCase": "original"}

LINHA_MAX = 24          # caracteres por linha (cabe na largura 0,82 da legenda)
BLOCO_MAX_S = 3.2       # duração máxima de um bloco de legenda
SILENCIO_DB, SILENCIO_MIN = -35, 0.4
MARGEM = 0.15           # fala preservada antes e depois de cada silêncio cortado
GANCHO = re.compile(r"\?|\d|r\$|\b(sabe|dica|erro|segredo|nunca|sempre|ninguém|olha|antes|depois)\b", re.I)


# ---------------------------------------------------------------- analisar

def slug(texto):
    t = unicodedata.normalize("NFKD", texto).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", t.lower()).strip("-")[:40] or "reel"


def silencios(bruto):
    r = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", str(bruto), "-af",
                        f"silencedetect=noise={SILENCIO_DB}dB:d={SILENCIO_MIN}", "-f", "null", "-"],
                       capture_output=True, text=True, encoding="utf-8", errors="replace")
    ini = [float(x) for x in re.findall(r"silence_start: ([\d.]+)", r.stderr)]
    fim = [float(x) for x in re.findall(r"silence_end: ([\d.]+)", r.stderr)]
    return [[round(a, 2), round(b, 2)] for a, b in zip(ini, fim)]


def transcrever(bruto, modelo):
    import numpy as np
    from faster_whisper import WhisperModel
    # O áudio vai como array: a versão do `av` instalada não abre o arquivo direto.
    pcm = subprocess.run(["ffmpeg", "-v", "error", "-i", str(bruto), "-ac", "1", "-ar", "16000",
                          "-f", "f32le", "-"], capture_output=True, check=True).stdout
    audio = np.frombuffer(pcm, np.float32)
    w = WhisperModel(modelo, device="cpu", compute_type="int8")
    segs, _ = w.transcribe(audio, language="pt", word_timestamps=True, beam_size=5)
    frases, palavras = [], []
    for s in segs:
        frases.append({"ini": round(s.start, 2), "fim": round(s.end, 2), "texto": s.text.strip()})
        palavras += [{"ini": round(p.start, 2), "fim": round(p.end, 2), "p": p.word.strip()}
                     for p in s.words if p.word.strip()]
    return frases, palavras


def quebrar(texto):
    if len(texto) <= LINHA_MAX:
        return texto
    pal = texto.split()
    melhor = min(range(1, len(pal)), key=lambda i: abs(len(" ".join(pal[:i])) - len(" ".join(pal[i:]))))
    return " ".join(pal[:melhor]) + "\n" + " ".join(pal[melhor:])


def blocos(palavras):
    saida, atual = [], []
    for i, p in enumerate(palavras):
        atual.append(p)
        texto = " ".join(x["p"] for x in atual)
        prox = palavras[i + 1] if i + 1 < len(palavras) else None
        fecha = (prox is None
                 or len(texto + " " + prox["p"]) > 2 * LINHA_MAX
                 or prox["fim"] - atual[0]["ini"] > BLOCO_MAX_S
                 or prox["ini"] - p["fim"] > 0.5
                 or (prox["ini"] - p["fim"] > 0.25 and len(texto) >= 20)
                 or (p["p"][-1] in ".?!" and len(texto) >= 12))
        if fecha:
            fim = min(p["fim"] + 0.3, prox["ini"]) if prox else p["fim"] + 0.3
            # "50 reais" vira "R$ 50" com espaço que não quebra (o R$ não fica sozinho na linha).
            texto = re.sub(r"\b(\d+) reais\b", "R$\u00a0\\1", texto)
            saida.append({"ini": atual[0]["ini"], "fim": round(fim, 2), "texto": quebrar(texto)})
            atual = []
    return saida


def analisar(a):
    bruto = Path(a.bruto).resolve()
    if not bruto.exists():
        sys.exit(f"Não achei o bruto: {bruto}")
    nome = a.nome or f"{date.today().isoformat()} {slug(bruto.stem)}"
    pasta = PROJETOS / nome
    roteiro_path = pasta / "roteiro.json"
    if roteiro_path.exists() and not a.refazer:
        sys.exit(f"Já existe {roteiro_path}. Use --refazer para analisar de novo.")
    tem_som = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "a", "-show_entries",
                              "stream=index", "-of", "csv=p=0", str(bruto)],
                             capture_output=True, text=True).stdout.strip()
    if not tem_som:
        sys.exit("Este vídeo não tem som. O fluxo do reel precisa da fala da Isa para cortar e legendar.")
    pasta.mkdir(parents=True, exist_ok=True)

    t0 = time.time()
    print("Achando silêncios...")
    sil = silencios(bruto)
    print(f"Transcrevendo com o modelo {a.modelo} (leva cerca de 1 min por minuto de vídeo)...")
    frases, palavras = transcrever(bruto, a.modelo)
    if not palavras:
        sys.exit("Não achei fala no vídeo.")
    ganchos, ultimo = [], -99
    for i, p in enumerate(palavras):
        if GANCHO.search(p["p"]) and p["ini"] - ultimo > 3:
            trecho = " ".join(x["p"] for x in palavras[i:i + 9])
            ganchos.append({"ini": round(max(0, p["ini"] - 0.15), 2), "texto": trecho})
            ultimo = p["ini"]

    roteiro = {
        "bruto": str(bruto),
        "nome": nome,
        "titulo": "",
        "titulo_italico": "",
        "inicio": round(max(0, palavras[0]["ini"] - 0.2), 2),
        "fim": round(palavras[-1]["fim"] + 0.4, 2),
        "cortar_silencios_de": 0.6,
        "legendas": blocos(palavras),
        "_ganchos_sugeridos": ganchos,
        "_frases": frases,
        "_palavras": palavras,
        "_silencios": sil,
        "_como_revisar": [
            "titulo: linha 1 do gancho (Playfair). titulo_italico: linha 2, em itálico (pode ficar vazia).",
            "inicio/fim: escolha com 'reel.py cortar <nome> --inicio S --fim S' (usa o 'ini' de um gancho sugerido); ele refaz as legendas só com a fala do trecho.",
            "cortar_silencios_de: silêncios maiores que isso (s) dentro do trecho saem. 0 desliga.",
            "legendas: corrija o texto à mão (o Whisper erra palavras). \\n quebra a linha. Legendas fora do trecho são ignoradas.",
        ],
    }
    roteiro_path.write_text(json.dumps(roteiro, ensure_ascii=False, indent=2), encoding="utf-8")
    (pasta / "transcricao.txt").write_text(
        "\n".join(f"[{f['ini']:6.2f} – {f['fim']:6.2f}] {f['texto']}" for f in frases), encoding="utf-8")

    print(f"\nPronto em {time.time() - t0:.0f} s: {roteiro_path}")
    print(f"Fala de {roteiro['inicio']} s a {roteiro['fim']} s; {len(sil)} silêncios; {len(roteiro['legendas'])} legendas.")
    print("Ganchos possíveis:")
    for g in ganchos[:6] or frases[:3]:
        print(f"  {g['ini']:6.2f} s  {g['texto']}")
    print("\nPreencha o título, revise as legendas e rode: reel.py montar", f'"{nome}"')


# ---------------------------------------------------------------- cortar

def cortar(a):
    rpath = PROJETOS / a.nome / "roteiro.json"
    if not rpath.exists():
        sys.exit(f"Não achei {rpath}. Rode 'analisar' antes.")
    r = json.loads(rpath.read_text(encoding="utf-8"))
    if a.fim <= a.inicio:
        sys.exit("O fim precisa ser depois do início.")
    palavras = [p for p in r["_palavras"] if p["ini"] >= a.inicio - 0.05 and p["ini"] < a.fim - 0.1]
    if not palavras:
        sys.exit("Não há fala entre esse início e fim.")
    # Guarda a versão anterior: as legendas corrigidas à mão seriam perdidas.
    rpath.with_name("roteiro.anterior.json").write_text(rpath.read_text(encoding="utf-8"), encoding="utf-8")
    r["inicio"], r["fim"] = a.inicio, a.fim
    r["legendas"] = [dict(l, ini=max(l["ini"], a.inicio)) for l in blocos(palavras)]
    rpath.write_text(json.dumps(r, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Trecho {a.inicio} s a {a.fim} s, {len(r['legendas'])} legendas refeitas (anterior em roteiro.anterior.json):")
    for l in r["legendas"]:
        print(f"  {l['ini']:6.2f}  {l['texto'].replace(chr(10), ' / ')}")


# ---------------------------------------------------------------- montar

class Concat:
    """Fala com o Concat pelo MCP dele (JSON-RPC por stdin/stdout)."""

    def __init__(self):
        self.p = subprocess.Popen([str(CONCAT), "--mcp"], stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                                  stderr=subprocess.DEVNULL, text=True, encoding="utf-8")
        self.n = 0
        self._rpc("initialize", {"protocolVersion": "2025-06-18", "capabilities": {},
                                 "clientInfo": {"name": "produtora", "version": "1"}})
        self._send({"jsonrpc": "2.0", "method": "notifications/initialized"})

    def _send(self, m):
        self.p.stdin.write(json.dumps(m) + "\n")
        self.p.stdin.flush()

    def _rpc(self, metodo, params):
        self.n += 1
        self._send({"jsonrpc": "2.0", "id": self.n, "method": metodo, "params": params})
        while True:
            linha = self.p.stdout.readline()
            if not linha:
                sys.exit("O Concat fechou sem responder.")
            m = json.loads(linha)
            if m.get("id") == self.n:
                if "error" in m:
                    sys.exit(f"Concat recusou {metodo}: {m['error']}")
                return m["result"]

    def __call__(self, ferramenta, **args):
        r = self._rpc("tools/call", {"name": ferramenta, "arguments": args})
        texto = "".join(c.get("text", "") for c in r.get("content", []) if c.get("type") == "text")
        if r.get("isError"):
            sys.exit(f"Concat recusou {ferramenta}: {texto}")
        try:
            return json.loads(texto) if texto else {}
        except json.JSONDecodeError:
            return {"texto": texto}

    def edit(self, proj, cmd):
        return self("edit_apply", path=proj, command=cmd)

    def fechar(self):
        self.p.stdin.close()
        self.p.wait(timeout=20)


def trechos(r):
    """Partes do bruto que ficam: [inicio, fim] menos os silêncios longos."""
    ini, fim, lim = r["inicio"], r["fim"], r.get("cortar_silencios_de", 0)
    partes, cursor = [], ini
    for a, b in r.get("_silencios", []):
        if not lim or b - a < lim:
            continue
        a2, b2 = max(a + MARGEM, ini), min(b - MARGEM, fim)
        if a2 >= b2:
            continue
        if a2 > cursor:
            partes.append([cursor, a2])
        cursor = max(cursor, b2)
    if fim > cursor:
        partes.append([cursor, fim])
    return [p for p in partes if p[1] - p[0] >= 0.25]


def para_timeline(t, mapa, lado):
    """Leva um instante do bruto para a timeline; 'ini' avança e 'fim' recua até a fala mantida."""
    for a, b, T in mapa:
        if a <= t <= b:
            return T + t - a
    if lado == "ini":
        prox = [(a, T) for a, b, T in mapa if a > t]
        return prox[0][1] if prox else None
    ant = [(b, T, a) for a, b, T in mapa if b < t]
    return ant[-1][1] + ant[-1][0] - ant[-1][2] if ant else None


def montar(a):
    pasta = PROJETOS / a.nome
    rpath = pasta / "roteiro.json"
    if not rpath.exists():
        sys.exit(f"Não achei {rpath}. Rode 'analisar' antes.")
    r = json.loads(rpath.read_text(encoding="utf-8"))
    antes = [l for l in r["legendas"] if l["ini"] < r["inicio"] - 0.3 < l["fim"]]
    if antes:
        print(f"Aviso: a legenda \"{antes[0]['texto']}\" começa antes do corte e vai mostrar fala que saiu. "
              f"Rode 'reel.py cortar' para refazer as legendas do trecho.")
    if not r["titulo"].strip():
        sys.exit("O roteiro está sem título do gancho. Preencha 'titulo' (e, se quiser, 'titulo_italico').")
    saida = EDITADOS / f"{a.nome}.mp4"
    if (pasta / "project.concat").exists() or saida.exists():
        if not a.refazer:
            sys.exit("Este reel já foi montado. Use --refazer para montar de novo.")
        for f in ("project.concat", "concat.json", "concat.lock"):
            (pasta / f).unlink(missing_ok=True)
    for f in ("project.concat", "concat.json"):
        shutil.copy2(MODELO / f, pasta / f)

    partes = trechos(r)
    if not partes:
        sys.exit("O trecho entre 'inicio' e 'fim' ficou vazio.")
    t0 = time.time()
    c = Concat()
    proj = str(pasta)
    try:
        c("project_open", path=proj)
        c("project_save", path=proj, name=a.nome)

        # Bruto no lugar do vídeo de exemplo.
        sonda = c("media_probe", path=r["bruto"])
        item = {k: v for k, v in sonda.items() if k in (
            "path", "name", "kind", "hasAudio", "width", "height", "duration", "frameRate",
            "frameRateFraction", "videoCodec", "audioCodec", "audioTracks", "colorSpace")}
        item.setdefault("path", r["bruto"])
        item.setdefault("name", Path(r["bruto"]).name)
        item.setdefault("kind", "video")
        item.setdefault("hasAudio", True)
        c.edit(proj, {"op": "fillSlot", "mediaId": SLOT, "item": item})
        dur = sonda.get("duration") or item.get("duration")
        c.edit(proj, {"op": "removeClips", "clipIds": [CLIPE_EXEMPLO] + LEGENDAS_EXEMPLO})
        # Encerramento fora do caminho: se ficar no meio, o Concat joga o vídeo
        # para outra faixa (acima do título) em vez de colar na faixa principal.
        c.edit(proj, {"op": "moveClips", "moves": [{"clipId": ENCERRAMENTO, "start": 5000}]})

        # Um clipe por trecho, colados um no outro.
        mapa, T, longe = [], 0.0, 10000.0
        for i, (ini, fim) in enumerate(partes):
            pos = longe + i * (dur + 10)
            cid = c.edit(proj, {"op": "addClip", "mediaId": SLOT, "trackId": LANE_VIDEO, "start": pos})["createdId"]
            c.edit(proj, {"op": "trimClip", "clipId": cid, "edge": "start", "delta": ini})
            c.edit(proj, {"op": "trimClip", "clipId": cid, "edge": "end", "delta": -(dur - fim)})
            c.edit(proj, {"op": "moveClips", "moves": [{"clipId": cid, "start": T}]})
            mapa.append((ini, fim, T, cid))
            T += fim - ini
        total = T

        # Zoom leve contínuo de 1 a 1,06 ao longo de todos os trechos.
        for ini, fim, Tc, cid in mapa:
            z0, z1 = 1 + 0.06 * Tc / total, 1 + 0.06 * (Tc + fim - ini) / total
            c.edit(proj, {"op": "batch", "commands": [
                {"op": "setClipKey", "clipId": cid, "property": "scale", "at": 0, "value": round(z0, 4)},
                {"op": "setClipKey", "clipId": cid, "property": "scale", "at": 1, "value": round(z1, 4)}]})
        c.edit(proj, {"op": "moveClips", "moves": [{"clipId": ENCERRAMENTO, "start": total}]})

        # Título do gancho.
        l1, l2 = r["titulo"].strip(), r.get("titulo_italico", "").strip()
        estilo = dict(TITULO_ESTILO, content=l1 + ("\n" + l2 if l2 else ""))
        if l2:
            estilo["runs"] = [{"start": len(l1) + 1, "end": len(l1) + 1 + len(l2), "italic": True}]
        c.edit(proj, {"op": "updateClip", "clipId": TITULO, "patch": {"text": estilo}})

        # Legendas, levadas do tempo do bruto para o da timeline.
        mapa3 = [(ini, fim, Tc) for ini, fim, Tc, _ in mapa]
        cues = []
        for l in r["legendas"]:
            s, e = para_timeline(l["ini"], mapa3, "ini"), para_timeline(l["fim"], mapa3, "fim")
            if s is None or e is None or e - s < 0.3 or not l["texto"].strip():
                continue
            cues.append({"start": round(s, 3), "duration": round(min(e, total) - s, 3), "text": l["texto"].strip()})
        if cues:
            c.edit(proj, {"op": "placeCaptions", "trackId": LANE_LEGENDA,
                          "look": {"offsetY": 0.27, "style": LEGENDA_ESTILO}, "cues": cues})
        c("project_save", path=proj)

        # Prévias: gancho, meio e fim da fala.
        previas = pasta / "previas"
        previas.mkdir(exist_ok=True)
        for rotulo, t in (("1-gancho", 1.5), ("2-meio", total / 2), ("3-fim", max(total - 1.5, 0))):
            c("preview_frame", path=proj, time=round(t, 2), width=540, height=960,
              output=str(previas / f"{rotulo}.png"))

        if a.sem_exportar:
            print(f"Montado sem exportar ({time.time() - t0:.0f} s). Prévias em {previas}")
            return
        EDITADOS.mkdir(parents=True, exist_ok=True)
        job = c("export_start", path=proj, output=str(saida))["job"]
        while True:
            st = c("export_wait", job=job, timeoutSeconds=120)
            estado = json.dumps(st).lower()
            if any(k in estado for k in ('"done"', '"failed"', '"cancel')) or st.get("finished"):
                break
        if not saida.exists():
            sys.exit(f"A exportação não gerou o arquivo: {st}")
        c("project_close", path=proj, save=True)
    finally:
        c.fechar()

    corte = sum(f - i for i, f in partes)
    print(f"\nPronto em {time.time() - t0:.0f} s: {saida}")
    print(f"Bruto {r['fim'] - r['inicio']:.1f} s no trecho escolhido → {corte:.1f} s de fala "
          f"({len(partes)} trecho(s)) + 2,5 s de encerramento; {len(cues)} legendas.")
    print(f"Prévias para conferir: {pasta / 'previas'}")


def main():
    p = argparse.ArgumentParser(description="Reel da Isa: analisar o bruto e montar no Concat.")
    sub = p.add_subparsers(dest="cmd", required=True)
    an = sub.add_parser("analisar", help="transcreve, acha silêncios e escreve o roteiro")
    an.add_argument("bruto")
    an.add_argument("--nome", help='pasta do reel, ex.: "2026-12-11 calcas"')
    an.add_argument("--modelo", default="small", help="modelo do Whisper (small ou medium)")
    an.add_argument("--refazer", action="store_true")
    co = sub.add_parser("cortar", help="define início e fim e refaz as legendas do trecho")
    co.add_argument("nome")
    co.add_argument("--inicio", type=float, required=True)
    co.add_argument("--fim", type=float, required=True)
    mo = sub.add_parser("montar", help="monta no modelo Isa, gera prévias e exporta")
    mo.add_argument("nome")
    mo.add_argument("--refazer", action="store_true")
    mo.add_argument("--sem-exportar", action="store_true", help="só monta e gera as prévias")
    a = p.parse_args()
    {"analisar": analisar, "cortar": cortar, "montar": montar}[a.cmd](a)


if __name__ == "__main__":
    main()
