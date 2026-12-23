#!/usr/bin/env python3
"""Guarda una foto (snapshot) del ranking trending de CoinGecko.

Lo ejecuta GitHub Actions cada 30 minutos. Mantiene 48 h de historial
en datos/historico.json. Si la API falla o limita, no escribe nada:
nunca inventa datos.
"""
import json
import sys
import time
import urllib.request
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
ARCHIVO = RAIZ / "datos" / "historico.json"
RETENCION_SEGUNDOS = 48 * 3600
INTERVALO_MINIMO = 25 * 60  # evita duplicados si Actions se adelanta
URL_TRENDING = "https://api.coingecko.com/api/v3/search/trending"


def leer_historico():
    try:
        datos = json.loads(ARCHIVO.read_text(encoding="utf-8"))
        return datos if isinstance(datos, list) else []
    except Exception:
        return []


def main():
    ahora = time.time()
    historico = [s for s in leer_historico()
                 if ahora - s.get("ts", 0) <= RETENCION_SEGUNDOS]
    if historico and ahora - historico[-1]["ts"] < INTERVALO_MINIMO:
        print("Snapshot reciente; nada que guardar.")
        return 0
    req = urllib.request.Request(
        URL_TRENDING, headers={"User-Agent": "AnalisadorCripto-ORKIVA/1.0"})
    try:
        with urllib.request.urlopen(req, timeout=30) as resp:
            monedas = json.loads(resp.read()).get("coins", [])
    except Exception as error:
        print(f"CoinGecko no respondió ({error}); no se guarda nada.")
        return 0
    itens = []
    for entrada in monedas:
        m = entrada.get("item", {})
        if not m.get("id"):
            continue
        datos = m.get("data") or {}
        var24 = (datos.get("price_change_percentage_24h") or {}).get("usd")
        itens.append({
            "id": m["id"], "nombre": m.get("name", m["id"]),
            "simbolo": (m.get("symbol") or "").upper(),
            "thumb": m.get("thumb"), "rank": m.get("market_cap_rank"),
            "precio": datos.get("price"), "var24": var24,
        })
    if not itens:
        print("Respuesta sin monedas; no se guarda nada.")
        return 0
    historico.append({"ts": ahora, "monedas": itens})
    ARCHIVO.parent.mkdir(parents=True, exist_ok=True)
    ARCHIVO.write_text(json.dumps(historico, ensure_ascii=False),
                       encoding="utf-8")
    print(f"Snapshot guardado: {len(itens)} monedas, "
          f"{len(historico)} registros en el historial.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
