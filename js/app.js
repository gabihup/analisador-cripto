"use strict";
/* Analizador Cripto · ORKIVA — versión pública (GitHub Pages).
   Precios: API pública de CoinGecko buscada por el navegador del
   visitante al abrir y cada 2 minutos. Ventanas 4/8/16/24h: fotos
   del ranking trending guardadas cada 5 min en datos/historico.json
   por GitHub Actions. Sin claves, sin servidor, sin coste. */

const URL_MERCADOS = "https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd" +
  "&order=market_cap_desc&per_page=15&page=1&sparkline=true" +
  "&price_change_percentage=1h,24h,7d,30d";
const INTERVALO_SEGUNDOS = 120;
const URL_TRENDING = "https://api.coingecko.com/api/v3/search/trending";

const MEMECOINS = ["dogecoin","shiba-inu","pepe","dogwifcoin","bonk","floki","popcat","brett","mog-coin","turbo","neiro","goatseus-maximus","fartcoin","pudgy-penguins","official-trump","melania-meme"];
const MINABLES = {bitcoin:1, litecoin:1, dogecoin:1, "ethereum-classic":1, kaspa:1, monero:1, ravencoin:1, zcash:1, dash:1, "bitcoin-cash":1};
const REDES = {bitcoin:"red propia (Bitcoin)", ethereum:"red propia (Ethereum)", solana:"red propia (Solana)",
  ripple:"red propia (XRP Ledger)", cardano:"red propia (Cardano)", dogecoin:"red propia (Dogecoin)",
  tron:"red propia (Tron)", "avalanche-2":"red propia (Avalanche)", chainlink:"token en la red Ethereum",
  polkadot:"red propia (Polkadot)", "shiba-inu":"token en la red Ethereum", pepe:"token en la red Ethereum",
  "wrapped-bitcoin":"token en la red Ethereum (respaldado en BTC)", "staked-ether":"token en la red Ethereum",
  tether:"stablecoin (Ethereum, Tron y otras)", "usd-coin":"stablecoin (Ethereum, Solana y otras)"};
const QUE_ES = {bitcoin:"la primera y mayor criptomoneda, reserva de valor digital.",
  ethereum:"plataforma de contratos inteligentes donde corren miles de aplicaciones.",
  tether:"stablecoin ligada al dólar (1 USDT ≈ 1 US$).",
  "usd-coin":"stablecoin ligada al dólar (1 USDC ≈ 1 US$).",
  solana:"red rápida y barata, muy usada por memecoins.",
  dogecoin:"memecoin original del perro Shiba; nació como broma y se hizo grande.",
  "shiba-inu":"memecoin en la red Ethereum, rival de Dogecoin."};

const fmtUSD = v => v == null ? "—" : "US$ " + Number(v).toLocaleString("en-US",
  {minimumFractionDigits: v < 1 ? 4 : 2, maximumFractionDigits: v < 0.01 ? 6 : v < 1 ? 4 : 2});
const fmtGrande = v => v == null ? "—" : "US$ " + Intl.NumberFormat("en-US",
  {notation:"compact", maximumFractionDigits:2}).format(v);
const pct = v => v == null ? "—" : (v >= 0 ? "▲ +" : "▼ ") + v.toFixed(2) + "%";
const clase = v => v == null ? "" : v >= 0 ? "sobe" : "cai";

function tendencia(m) {
  let puntos = 0; const factores = [];
  const suma = (valor, peso, etiqueta) => {
    if (valor == null) return;
    const p = Math.sign(valor) * peso;
    puntos += p;
    factores.push(`${etiqueta} ${valor >= 0 ? "+" : ""}${valor.toFixed(1)}% (${p >= 0 ? "+" : ""}${p})`);
  };
  suma(m.price_change_percentage_1h_in_currency, 1, "1h");
  suma(m.price_change_percentage_24h_in_currency, 2, "24h");
  suma(m.price_change_percentage_7d_in_currency, 2, "7d");
  suma(m.price_change_percentage_30d_in_currency, 1.5, "30d");
  const precios = (m.sparkline_in_7d || {}).price || [];
  if (precios.length > 10) {
    const medio = precios[Math.floor(precios.length / 2)], fin = precios[precios.length - 1];
    const mom = medio ? ((fin - medio) / medio) * 100 : 0;
    const p = Math.sign(mom) * 1; puntos += p;
    factores.push(`gráfico 7d ${mom >= 0 ? "subiendo" : "bajando"} (${p >= 0 ? "+" : ""}${p})`);
  }
  if (m.market_cap && m.total_volume) {
    const giro = m.total_volume / m.market_cap;
    const p = giro > 0.05 ? 0.5 : giro < 0.01 ? -0.5 : 0;
    puntos += p;
    factores.push(`volumen ${giro > 0.05 ? "fuerte" : giro < 0.01 ? "débil" : "normal"} (${p >= 0 ? "+" : ""}${p})`);
  }
  const etiqueta = puntos >= 2 ? ["Tendencia alcista", "alta"]
               : puntos <= -2 ? ["Tendencia bajista", "baixa"]
               : ["Indefinida / lateral", "lateral"];
  return {puntos: Math.round(puntos * 10) / 10, etiqueta: etiqueta[0], css: etiqueta[1], factores};
}

function dibujarSpark(canvas, precios) {
  if (!canvas || !precios || precios.length < 2) return;
  const ctx = canvas.getContext("2d"), w = canvas.width, h = canvas.height;
  const min = Math.min(...precios), max = Math.max(...precios), rango = (max - min) || 1;
  ctx.beginPath();
  precios.forEach((p, i) => {
    const x = (i / (precios.length - 1)) * (w - 4) + 2;
    const y = h - 3 - ((p - min) / rango) * (h - 6);
    i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
  });
  ctx.strokeStyle = precios[precios.length - 1] >= precios[0] ? "#2ee66b" : "#ff4d6d";
  ctx.lineWidth = 2; ctx.stroke();
}

function ficha(m) {
  const minable = MINABLES[m.id];
  const red = REDES[m.id] || "ver ficha en CoinGecko";
  const donde = m.market_cap_rank && m.market_cap_rank <= 50
    ? "exchanges grandes (Binance, Coinbase, Kraken y similares) — comprar y vender en el mismo sitio"
    : "ver mercados en la ficha de CoinGecko; las monedas pequeñas suelen negociarse en DEX";
  return `<div class="ficha">
    <strong>Ficha de la moneda</strong>
    <ul>
      <li><strong>Qué es:</strong> ${QUE_ES[m.id] || "criptomoneda listada en CoinGecko; descripción completa en la ficha oficial."}</li>
      <li><strong>Red:</strong> ${red}.</li>
      <li><strong>Minería:</strong> ${minable ? "sí, se puede minar (prueba de trabajo) — hoy exige equipo propio y energía barata." : "no se mina (la oferta la crea/emite la red o el proyecto)."}</li>
      <li><strong>Dónde comprar/vender:</strong> ${donde}.</li>
      <li><strong>Capitalización:</strong> ${fmtGrande(m.market_cap)} · <strong>Volumen 24h:</strong> ${fmtGrande(m.total_volume)} · <strong>Rank:</strong> #${m.market_cap_rank ?? "—"}</li>
      <li><strong>Techo histórico (ATH):</strong> ${fmtUSD(m.ath)} (${pct(m.ath_change_percentage)} desde el techo)</li>
      <li><a href="https://www.coingecko.com/es/monedas/${m.id}" target="_blank" rel="noopener">Ficha completa en CoinGecko ↗</a></li>
    </ul></div>`;
}

function tarjetaMoneda(m) {
  const t = tendencia(m);
  const ayer = m.current_price && m.price_change_percentage_24h_in_currency != null
    ? m.current_price / (1 + m.price_change_percentage_24h_in_currency / 100) : null;
  const meme = MEMECOINS.includes(m.id) ? ' <span class="selo-meme">memecoin</span>' : "";
  return `<article class="cartao moeda" data-id="${m.id}">
    <div class="linha1">
      <img src="${m.image}" alt="" loading="lazy">
      <span class="nome">#${m.market_cap_rank ?? "—"} ${m.name}</span>
      <span class="simbolo">${m.symbol}</span>${meme}
      <span class="preco">${fmtUSD(m.current_price)}</span>
      <span class="ontem">ayer ≈ ${fmtUSD(ayer)} · volumen 24h ${fmtGrande(m.total_volume)}</span>
    </div>
    <div class="variacoes">
      <span class="var ${clase(m.price_change_percentage_1h_in_currency)}">1h ${pct(m.price_change_percentage_1h_in_currency)}</span>
      <span class="var ${clase(m.price_change_percentage_24h_in_currency)}">24h ${pct(m.price_change_percentage_24h_in_currency)}</span>
      <span class="var ${clase(m.price_change_percentage_7d_in_currency)}">7d ${pct(m.price_change_percentage_7d_in_currency)}</span>
      <span class="var ${clase(m.price_change_percentage_30d_in_currency)}">30d ${pct(m.price_change_percentage_30d_in_currency)}</span>
      <canvas class="spark" width="130" height="36"></canvas>
    </div>
    <div class="tendencia"><span class="selo ${t.css}">${t.etiqueta}</span> puntuación ${t.puntos > 0 ? "+" : ""}${t.puntos}/8
      <div class="fatores">${t.factores.join(" · ")}</div>
    </div>
    ${ficha(m)}
  </article>`;
}

/* ---------- ventanas 4/8/16/24h desde el historial compartido ---------- */

function rankingVentana(historial, horas, ahora) {
  const limite = ahora - horas * 3600;
  const fotos = historial.filter(s => s.ts >= limite);
  const puntos = {};
  for (const foto of fotos) {
    foto.monedas.slice(0, 15).forEach((moneda, i) => {
      const reg = puntos[moneda.id] || (puntos[moneda.id] = {
        id: moneda.id, nombre: moneda.nombre, simbolo: moneda.simbolo,
        thumb: moneda.thumb, rank: moneda.rank, precio: moneda.precio,
        var24: moneda.var24, puntos: 0, apariciones: 0});
      reg.puntos += 16 - (i + 1);
      reg.apariciones += 1;
      Object.assign(reg, {nombre: moneda.nombre, simbolo: moneda.simbolo,
        thumb: moneda.thumb, rank: moneda.rank, precio: moneda.precio,
        var24: moneda.var24});
    });
  }
  const ordenado = Object.values(puntos).sort((a, b) =>
    b.puntos - a.puntos || b.apariciones - a.apariciones ||
    a.nombre.localeCompare(b.nombre));
  ordenado.forEach((reg, i) => reg.posicion = i + 1);
  return {ranking: ordenado.slice(0, 15), fotos: fotos.length};
}

function rankingFranja(historial, deHoras, hastaHoras, ahora) {
  // Franja exclusiva: solo fotos con edad entre deHoras y hastaHoras.
  // Cada foto cuenta en una sola franja, así las columnas muestran
  // cambio en vez de repetir el mismo ranking.
  const tsMin = ahora - hastaHoras * 3600;
  const tsMax = deHoras === 0 ? ahora + 3600 : ahora - deHoras * 3600;
  const fotos = historial.filter(s => s.ts >= tsMin && s.ts < tsMax);
  const puntos = {};
  for (const foto of fotos) {
    foto.monedas.slice(0, 15).forEach((moneda, i) => {
      const reg = puntos[moneda.id] || (puntos[moneda.id] = {
        id: moneda.id, nombre: moneda.nombre, simbolo: moneda.simbolo,
        thumb: moneda.thumb, rank: moneda.rank, precio: moneda.precio,
        var24: moneda.var24, puntos: 0, apariciones: 0});
      reg.puntos += 16 - (i + 1);
      reg.apariciones += 1;
      Object.assign(reg, {nombre: moneda.nombre, simbolo: moneda.simbolo,
        thumb: moneda.thumb, rank: moneda.rank, precio: moneda.precio,
        var24: moneda.var24});
    });
  }
  const ordenado = Object.values(puntos).sort((a, b) =>
    b.puntos - a.puntos || b.apariciones - a.apariciones ||
    a.nombre.localeCompare(b.nombre));
  ordenado.forEach((reg, i) => reg.posicion = i + 1);
  return {ranking: ordenado.slice(0, 15), fotos: fotos.length};
}

let modoVentanas = "franjas";  // "franjas" (cambio) | "acumulado"
let ultimoHistorial = null;
let ultimaProvisional = false;

const TITULOS_FRANJA = ["Últimas 4 h", "De 4 a 8 h atrás",
                        "De 8 a 16 h atrás", "De 16 a 24 h atrás"];

function selloMovimiento(posicion, posicionAnterior) {
  if (posicionAnterior == null) return "";
  if (posicionAnterior === 0)
    return ' <span class="mov mov-nova" title="No estaba en el ranking de la franja anterior">★ nueva</span>';
  const delta = posicionAnterior - posicion;
  if (delta > 0)
    return ` <span class="mov mov-sobe" title="Subió ${delta} posición(es) vs la franja anterior">▲ subiendo +${delta}</span>`;
  if (delta < 0)
    return ` <span class="mov mov-cai" title="Bajó ${-delta} posición(es) vs la franja anterior">▼ enfriándose −${-delta}</span>`;
  return ' <span class="mov mov-igual" title="Misma posición que en la franja anterior">= se mantiene</span>';
}

function dibujarVentanas(historial, fotoProvisional = false) {
  ultimoHistorial = historial;
  ultimaProvisional = fotoProvisional;
  const ahora = Date.now() / 1000;
  const inicio = historial.length ? historial[0].ts : ahora;
  document.getElementById("historico-info").textContent = historial.length
    ? `Historial compartido desde ${new Date(inicio * 1000).toLocaleString("es-ES")} · ` +
      `${historial.length} foto(s), 1 cada 5 minutos automática` +
      (fotoProvisional ? `, incluyendo la foto actual provisional de tu navegador (no se guarda para otros visitantes)` : ``) +
      `. El botón Actualizar busca el trending fresco y recalcula al momento. ` +
      (modoVentanas === "franjas"
        ? `Cada columna es una franja exclusiva de tiempo: cada foto cuenta en una sola columna, así se ve qué está entrando, subiendo o enfriándose. Una franja sin historial aún muestra espera honesta, sin repetir el ranking de las demás.`
        : `Modo acumulado: cada columna suma todo hasta esa hora (la de 24h contiene a la de 16h, que contiene a la de 8h...). Con historial corto salen iguales — por eso el modo por defecto es franjas.`)
    : "Historial aún vacío: la primera foto automática llega en menos de 5 minutos.";
  for (const modo of ["franjas", "acumulado"]) {
    const btn = document.getElementById("modo-" + modo);
    if (btn) btn.classList.toggle("ativo", modoVentanas === modo);
  }

  const itemHtml = (m, extra, pico) => {
    const meme = MEMECOINS.includes(m.id) ? ' <span class="selo-meme">memecoin</span>' : "";
    return `<li class="${pico ? "no-pico" : ""}">
        <span class="jpos">${m.posicion}.</span>
        <img src="${m.thumb || ""}" alt="" loading="lazy">
        <span class="jnome">${m.nombre} <span class="simbolo">${m.simbolo}</span>${meme}${extra}</span>
        <span class="jpreco">${fmtUSD(m.precio)} <span class="${clase(m.var24)}">${pct(m.var24)}</span></span>
        <span class="jpontos">${m.puntos} pts · ${m.apariciones}x · rank #${m.rank ?? "—"} ·
          <a href="https://www.coingecko.com/es/monedas/${m.id}" target="_blank" rel="noopener">ficha ↗</a></span>
      </li>`;
  };

  if (modoVentanas === "franjas") {
    const franjas = [[0, 4], [4, 8], [8, 16], [16, 24]].map(([de, hasta]) => {
      const r = rankingFranja(historial, de, hasta, ahora);
      return {...r, de, hasta,
        completa: inicio <= ahora - hasta * 3600 + 300};
    });
    const posicionEn = franjas.map(f => {
      const mapa = {};
      for (const m of f.ranking) mapa[m.id] = m.posicion;
      return mapa;
    });
    const siguiendo = id => {
      if (!franjas[1].completa) return false;
      const p0 = posicionEn[0][id], p1 = posicionEn[1][id];
      return p0 && p1 && p0 <= 10 && p1 <= 10 && p0 <= p1 &&
             (posicionEn[2][id] || posicionEn[3][id]);
    };
    document.getElementById("ventanas").innerHTML = franjas.map((f, i) => {
      const anterior = franjas[i + 1];
      const anteriorTieneDatos = anterior && anterior.fotos > 0;
      let estado, cuerpo;
      if (!f.fotos) {
        estado = `<span class="janela-acumulando">⏳ aún sin datos de esta franja</span>`;
        cuerpo = `<p class="janela-vazia">⏳ Aún sin datos de esta franja — empieza a llenarse cuando el historial supere las ${f.de} h. No repetimos aquí el ranking de las demás franjas.</p>`;
      } else {
        estado = f.completa
          ? `<span class="janela-ok">${f.fotos} foto(s) en esta franja</span>`
          : `<span class="janela-acumulando">⏳ franja parcial (${f.fotos} foto(s); el historial aún no cubre toda la franja)</span>`;
        cuerpo = `<ol class="jlista">${f.ranking.map(m => {
          const pico = siguiendo(m.id);
          const selloPico = pico
            ? ' <span class="selo-pico" title="Fuerte en las franjas recientes y presente en las más antiguas">siguiendo el pico</span>' : "";
          const mov = anteriorTieneDatos
            ? selloMovimiento(m.posicion, posicionEn[i + 1][m.id] ?? 0) : "";
          return itemHtml(m, mov + selloPico, pico);
        }).join("")}</ol>`;
      }
      return `<article class="cartao janela">
      <h3>${TITULOS_FRANJA[i]}</h3><p class="janela-estado">${estado}</p>${cuerpo}
    </article>`;
    }).join("");
    return;
  }

  // Modo acumulado (ventanas cumulativas originales)
  const ventanas = {};
  for (const horas of [4, 8, 16, 24]) {
    const r = rankingVentana(historial, horas, ahora);
    ventanas[horas] = {...r,
      completa: (ahora - inicio) >= horas * 3600 - 600};
  }
  const posicionEn = {};
  for (const horas of [4, 8, 16, 24]) {
    posicionEn[horas] = {};
    for (const m of ventanas[horas].ranking) posicionEn[horas][m.id] = m.posicion;
  }
  const suficiente = ventanas[4].completa && ventanas[8].completa;
  const siguiendo = id => {
    if (!suficiente) return false;
    const p4 = posicionEn[4][id], p8 = posicionEn[8][id];
    return p4 && p8 && p4 <= 10 && p8 <= 10 && p4 <= p8 &&
           (posicionEn[16][id] || posicionEn[24][id]);
  };
  document.getElementById("ventanas").innerHTML = [4, 8, 16, 24].map(horas => {
    const v = ventanas[horas];
    const estado = v.completa
      ? `<span class="janela-ok">${v.fotos} foto(s) en la ventana</span>`
      : `<span class="janela-acumulando">⏳ acumulando historial (${v.fotos} foto(s) hasta ahora)</span>`;
    const itens = v.ranking.map(m => {
      const pico = siguiendo(m.id);
      const selloPico = pico
        ? ' <span class="selo-pico" title="Fuerte de 4h a 8h y presente en las ventanas mayores">siguiendo el pico</span>' : "";
      return itemHtml(m, selloPico, pico);
    }).join("");
    return `<article class="cartao janela">
      <h3>Últimas ${horas}h (acumulado)</h3><p class="janela-estado">${estado}</p>
      <ol class="jlista">${itens || '<li class="erro">Sin registros todavía.</li>'}</ol>
    </article>`;
  }).join("");
}

for (const modo of ["franjas", "acumulado"]) {
  const btn = document.getElementById("modo-" + modo);
  if (btn) btn.addEventListener("click", () => {
    modoVentanas = modo;
    if (ultimoHistorial) dibujarVentanas(ultimoHistorial, ultimaProvisional);
  });
}

/* ---------- carga + autoactualización cada 2 minutos ---------- */

let hayDatos = false;
let segundosRestantes = INTERVALO_SEGUNDOS;

async function cargar(manual = false) {
  const btn = document.getElementById("btn-actualizar");
  btn.disabled = true;
  try {
    const resp = await fetch(URL_MERCADOS);
    if (!resp.ok) throw new Error("CoinGecko respondió " + resp.status);
    const top = await resp.json();
    if (!Array.isArray(top) || !top.length) throw new Error("respuesta vacía");
    document.getElementById("top").innerHTML = top.map(tarjetaMoneda).join("");
    document.querySelectorAll("#top .moeda").forEach((el, i) => {
      dibujarSpark(el.querySelector("canvas.spark"), (top[i].sparkline_in_7d || {}).price);
      el.addEventListener("click", ev => {
        if (ev.target.tagName !== "A") el.querySelector(".ficha").classList.toggle("aberta");
      });
    });
    const subiendo = top.filter(m => (m.price_change_percentage_24h_in_currency || 0) >= 0);
    const ordenado = [...top].sort((a, b) =>
      (b.price_change_percentage_24h_in_currency || 0) - (a.price_change_percentage_24h_in_currency || 0));
    document.getElementById("resumen").innerHTML =
      `<span class="chip">🟢 Subiendo en 24h: <strong>${subiendo.length}</strong> de ${top.length}</span>
       <span class="chip">🔴 Bajando: <strong>${top.length - subiendo.length}</strong></span>
       <span class="chip">🚀 Mayor subida: <strong>${ordenado[0].name}</strong> <span class="sobe">${pct(ordenado[0].price_change_percentage_24h_in_currency)}</span></span>
       <span class="chip">📉 Mayor caída: <strong>${ordenado[ordenado.length - 1].name}</strong> <span class="cai">${pct(ordenado[ordenado.length - 1].price_change_percentage_24h_in_currency)}</span></span>`;
    hayDatos = true;
    document.getElementById("aviso-api").hidden = true;
    document.getElementById("actualizado").textContent =
      "Actualizado a las " + new Date().toLocaleTimeString("es-ES") + " · fuente CoinGecko";
  } catch (error) {
    const aviso = document.getElementById("aviso-api");
    aviso.hidden = false;
    aviso.textContent = hayDatos
      ? `⚠️ CoinGecko está limitando las consultas (${error.message}). Se quedan los últimos datos buenos y se reintenta solo en el próximo ciclo.`
      : `⚠️ No pude buscar los precios ahora (${error.message}). La API gratuita tiene límite por IP: espera un minuto, se reintenta solo. Ningún número fue inventado.`;
    if (!hayDatos) {
      document.getElementById("top").innerHTML =
        `<p class="erro">Sin datos todavía — reintentando automáticamente…</p>`;
    }
  } finally {
    btn.disabled = false;
    segundosRestantes = INTERVALO_SEGUNDOS;
  }
  // Historial compartido (cache-busting por minuto para ver fotos nuevas).
  try {
    const resp = await fetch("datos/historico.json?t=" + Math.floor(Date.now() / 60000));
    if (resp.ok) {
      let historial = await resp.json();
      let provisional = false;
      if (manual) {
        // Botón Actualizar: trending fresco ya, sin esperar la próxima
        // foto automática. La foto actual entra en la cuenta solo en
        // este navegador (provisional, no se guarda para otros).
        try {
          const rt = await fetch(URL_TRENDING);
          if (rt.ok) {
            const monedas = ((await rt.json()).coins || [])
              .map(e => e.item).filter(m => m && m.id)
              .map(m => ({id: m.id, nombre: m.name || m.id,
                simbolo: (m.symbol || "").toUpperCase(), thumb: m.thumb,
                rank: m.market_cap_rank,
                precio: (m.data || {}).price ?? null,
                var24: ((m.data || {}).price_change_percentage_24h || {}).usd ?? null}));
            const ahora = Date.now() / 1000;
            const ultima = historial.length ? historial[historial.length - 1].ts : 0;
            if (monedas.length && ahora - ultima >= 120) {
              historial = [...historial, {ts: ahora, monedas}];
              provisional = true;
            }
          }
        } catch (e) { /* sin trending fresco: ventanas con el historial guardado */ }
      }
      dibujarVentanas(historial, provisional);
    }
  } catch (e) { /* se reintenta en el próximo ciclo */ }
}

setInterval(() => {
  segundosRestantes -= 1;
  if (segundosRestantes <= 0) { cargar(); return; }
  const mm = String(Math.floor(segundosRestantes / 60)).padStart(2, "0");
  const ss = String(segundosRestantes % 60).padStart(2, "0");
  document.getElementById("cuenta-atras").textContent =
    `· se actualiza solo en ${mm}:${ss}`;
}, 1000);

document.getElementById("btn-actualizar").addEventListener("click", () => cargar(true));
cargar();
