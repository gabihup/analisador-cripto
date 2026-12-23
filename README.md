# Analizador Cripto · ORKIVA

Herramienta gratuita para vigilar el mercado cripto: top 15 por
capitalización, hoy vs ayer, tendencia con todos los factores
(1h/24h/7d/30d, gráfico 7d y volumen), ficha por moneda (dónde
comprar/vender, si se puede minar) y ranking de las más buscadas
en ventanas de **4h, 8h, 16h y 24h**.

**En vivo:** https://gabihup.github.io/analisador-cripto/

## Cómo se actualiza solo (sin servidor y sin coste)

- **Precios cada 2 minutos:** la página busca la API pública de
  CoinGecko directamente desde el navegador de cada visitante, al
  abrir y cada 2 minutos (cuenta atrás visible y botón de actualizar
  ahora). Si la API limita las consultas, se quedan los últimos
  datos buenos y se reintenta en el ciclo siguiente.
- **Historial de ventanas cada 30 minutos:** CoinGecko solo da el
  ranking «trending» de 24h, sin historial. Un workflow de GitHub
  Actions (`.github/workflows/historico.yml`) guarda una foto del
  ranking cada 30 minutos en `datos/historico.json` (retención 48 h)
  y la página monta los rankings de 4/8/16/24h desde esas fotos.
  Una moneda fuerte de 4h→8h y presente en 16/24h recibe el sello
  «siguiendo el pico» (solo cuando esas ventanas están completas;
  antes se marca «acumulando historial»).

## Límites honestos

- La API gratuita de CoinGecko tiene límite de consultas **por IP
  del visitante**; con la pestaña abierta mucho rato puede limitar
  un ciclo y luego recuperarse sola.
- GitHub Actions puede **retrasar unos minutos** las fotos del
  historial (y en repos sin actividad durante 60 días, GitHub pausa
  los workflows programados hasta reactivarlos).
- Es un indicador de interés (lo que la gente busca), no una
  medición de menciones sociales ni una señal de compra.

⚠️ **Información, no es recomendación de inversión. Nadie debe
gastar dinero que no puede perder.**

Una herramienta de [ORKIVA](https://gabihup.github.io/orkiva/) —
100 misiones gratis.
