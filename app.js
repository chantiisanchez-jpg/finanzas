/*
 * Gestor financiero — versión web en HTML (anda en cualquier iPhone, sin WebGL).
 * Lee y guarda exactamente el mismo JSON que la app (FinanceStorage.kt) en localStorage, y repite las
 * mismas reglas de saldos de FinanceViewModel.kt: un gasto resta del saldo de su cuenta, un ingreso suma,
 * editar revierte el efecto anterior y aplica el nuevo, borrar lo revierte.
 * Escrito sin sintaxis moderna (nada de ?. ni ??) para que abra también en iPhones viejos.
 */
(function () {
  "use strict";

  var CLAVE = "finanzas_pro.data_v1";
  var VERSION = "11/12 21:27";
  var CAT_GASTO = ["Alimentos", "Transporte", "Servicios", "Salud", "Entretenimiento", "Educación", "Hogar", "Otros"];
  var CAT_INGRESO = ["Sueldo", "Honorarios", "Ventas", "Inversiones", "Otros"];
  var COLORES = {
    "alimentos": "#F97316", "transporte": "#3B82F6", "servicios": "#EAB308", "salud": "#EF4444",
    "entretenimiento": "#A855F7", "educación": "#06B6D4", "educacion": "#06B6D4", "hogar": "#84CC16",
    "otros": "#8B95A1", "sueldo": "#22C55E", "honorarios": "#14B8A6", "ventas": "#F59E0B", "inversiones": "#6366F1"
  };
  var EXTRA = ["#EC4899", "#0EA5E9", "#D946EF", "#10B981", "#F43F5E", "#8B5CF6", "#65A30D"];
  var MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
  var MESES_C = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
  var DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];

  // Paletas de color que puede elegir cada usuario (Ajustes → Color de la app). Los fondos y textos son
  // los mismos; cambia el color principal, la tarjeta de patrimonio y los detalles.
  var PALETAS = {
    AZUL: { nombre: "Azul", claro: ["#1E40AF", "#DCE7FF", "#061433", "#1E3A8A", "#93C5FD"], oscuro: ["#60A5FA", "#0B1A33", "#1E3A6B", "#15296B", "#070F24", "#93C5FD"] },
    VERDE: { nombre: "Verde", claro: ["#1D6247", "#DDF5C4", "#0E3B2C", "#1D6247", "#C5F25A"], oscuro: ["#C5F25A", "#10291E", "#22402F", "#1C4A35", "#10291E", "#C5F25A"] },
    TURQUESA: { nombre: "Turquesa", claro: ["#0F766E", "#D5F5F0", "#042F2E", "#0F766E", "#5EEAD4"], oscuro: ["#2DD4BF", "#042F2E", "#134E4A", "#115E59", "#021716", "#5EEAD4"] },
    VIOLETA: { nombre: "Violeta", claro: ["#5B21B6", "#EDE4FF", "#1E0B4B", "#5B21B6", "#C4B5FD"], oscuro: ["#A78BFA", "#1E0B4B", "#3B2370", "#3B1F7A", "#120827", "#C4B5FD"] },
    ROSA: { nombre: "Rosa", claro: ["#BE185D", "#FCE7F3", "#4A0A2A", "#9D174D", "#F9A8D4"], oscuro: ["#F472B6", "#4A0A2A", "#5E1A3D", "#831843", "#1F0512", "#F9A8D4"] },
    BORDO: { nombre: "Bordó", claro: ["#9F1239", "#FFE1E8", "#3B0716", "#881337", "#FDA4AF"], oscuro: ["#FB7185", "#3B0716", "#5C1A2C", "#6B1230", "#1F050D", "#FDA4AF"] },
    NARANJA: { nombre: "Naranja", claro: ["#C2410C", "#FFE7D6", "#431407", "#9A3412", "#FDBA74"], oscuro: ["#FB923C", "#431407", "#5A2A12", "#7C2D12", "#1F0A03", "#FDBA74"] },
    GRAFITO: { nombre: "Grafito", claro: ["#334155", "#E2E8F0", "#0F172A", "#334155", "#CBD5E1"], oscuro: ["#CBD5E1", "#0F172A", "#334155", "#1E293B", "#0B1120", "#E2E8F0"] }
  };
  var ORDEN_PALETAS = ["AZUL", "VERDE", "TURQUESA", "VIOLETA", "ROSA", "BORDO", "NARANJA", "GRAFITO"];

  // Cotizaciones de DolarApi (https://dolarapi.com, gratis y pública). Se usa el precio de venta.
  var DOLARES = [["oficial", "Oficial"], ["blue", "Blue"], ["bolsa", "MEP"], ["contadoconliqui", "CCL"], ["tarjeta", "Tarjeta"], ["", "Manual"]];
  function nombreDolar(casa) { for (var i = 0; i < DOLARES.length; i++) if (DOLARES[i][0] === casa) return DOLARES[i][1]; return "Manual"; }
  /** Para usar dentro de una frase ("dólar blue"): en minúscula, salvo las siglas (MEP, CCL). */
  function nombreDolarMin(casa) { var n = nombreDolar(casa); return /^[A-Z]+$/.test(n) ? n : n.toLowerCase(); }

  // Mismas reglas que importer/Categorizer.kt.
  var REGLAS_GASTO = [
    ["Alimentos", ["supermercado", "super ", "coto", "carrefour", "jumbo", "disco", "vea", "chango", "dia ", "mcdonald", "burger", "rappi", "pedidosya", "pedidos ya", "cafe", "restaurant", "resto", "panaderia", "almacen", "verduleria", "carniceria", "kiosco", "starbucks", "havanna", "heladeria", "mostaza", "buffet"]],
    ["Transporte", ["ypf", "shell", "axion", "puma", "nafta", "combustible", "uber", "cabify", "didi", "sube", "peaje", "estacionamiento", "taxi", "remis", "aerolineas", "flybondi", "jetsmart", "viaje con qr"]],
    ["Servicios", ["edenor", "edesur", "metrogas", "naturgy", "aysa", "telecentro", "personal", "claro", "movistar", "fibertel", "flow", "directv", "servicio", "factura", "recarga", "afip", "arba", "agip", "impuesto", "abl", "expensas", "internet", "celular", "nic.ar", "linea movil"]],
    ["Salud", ["farmacia", "farmacity", "osde", "swiss medical", "galeno", "medic", "clinica", "odontolog", "optica"]],
    ["Entretenimiento", ["netflix", "spotify", "disney", "hbo", "prime video", "youtube", "steam", "cine", "playstation", "xbox", "twitch", "ticketek", "entrada"]],
    ["Educación", ["colegio", "universidad", "facultad", "curso", "libreria", "udemy", "cuota escolar"]],
    ["Hogar", ["mercado libre", "mercadolibre", "easy", "sodimac", "ferreteria", "muebles", "hogar"]]
  ];
  var REGLAS_INGRESO = [
    ["Inversiones", ["rendimiento", "interes", "dividendo", "fondo", "plazo fijo", "fci"]],
    ["Sueldo", ["sueldo", "haberes", "salario", "nomina", "aguinaldo"]],
    ["Ventas", ["venta", "cobro", "liquidacion de dinero", "dinero liberado"]]
  ];

  var ICON = {
    gasto: '<svg viewBox="0 0 24 24"><path d="M9 5v2h6.59L4 18.59 5.41 20 17 8.41V15h2V5z"/></svg>',
    ingreso: '<svg viewBox="0 0 24 24"><path d="M20 5.41 18.59 4 7 15.59V9H5v10h10v-2H8.41z"/></svg>',
    transferir: '<svg viewBox="0 0 24 24"><path d="M6.99 11 3 15l3.99 4v-3H14v-2H6.99v-3zM21 9l-3.99-4v3H10v2h7.01v3L21 9z"/></svg>',
    ojo: '<svg viewBox="0 0 24 24"><path d="M12 4.5C7 4.5 2.73 7.61 1 12c1.73 4.39 6 7.5 11 7.5s9.27-3.11 11-7.5c-1.73-4.39-6-7.5-11-7.5zM12 17c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5zm0-8c-1.66 0-3 1.34-3 3s1.34 3 3 3 3-1.34 3-3-1.34-3-3-3z"/></svg>',
    ojoNo: '<svg viewBox="0 0 24 24"><path d="M12 7c2.76 0 5 2.24 5 5 0 .65-.13 1.26-.36 1.83l2.92 2.92c1.51-1.26 2.7-2.89 3.43-4.75-1.73-4.39-6-7.5-11-7.5-1.4 0-2.74.25-3.98.7l2.16 2.16C10.74 7.13 11.35 7 12 7zM2 4.27l2.28 2.28.46.46A11.8 11.8 0 0 0 1 12c1.73 4.39 6 7.5 11 7.5 1.55 0 3.03-.3 4.38-.84l.42.42L19.73 22 21 20.73 3.27 3 2 4.27zM7.53 9.8l1.55 1.55c-.05.21-.08.43-.08.65 0 1.66 1.34 3 3 3 .22 0 .44-.03.65-.08l1.55 1.55c-.67.33-1.41.53-2.2.53-2.76 0-5-2.24-5-5 0-.79.2-1.53.53-2.2z"/></svg>',
    billetera: '<svg viewBox="0 0 24 24"><path d="M21 18v1c0 1.1-.9 2-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14c1.1 0 2 .9 2 2v1h-9a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h9zm-9-2h10V8H12v8zm4-2.5c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5z"/></svg>',
    mas: '<svg viewBox="0 0 24 24"><path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z"/></svg>',
    buscar: '<svg viewBox="0 0 24 24"><path d="M15.5 14h-.79l-.28-.27A6.47 6.47 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z"/></svg>',
    divisas: '<svg viewBox="0 0 24 24"><path d="M11.8 10.9c-2.27-.59-3-1.2-3-2.15 0-1.09 1.01-1.85 2.7-1.85 1.78 0 2.44.85 2.5 2.1h2.21c-.07-1.72-1.12-3.3-3.21-3.81V3h-3v2.16c-1.94.42-3.5 1.68-3.5 3.61 0 2.31 1.91 3.46 4.7 4.13 2.5.6 3 1.48 3 2.41 0 .69-.49 1.79-2.7 1.79-2.06 0-2.87-.92-2.98-2.1h-2.2c.12 2.19 1.76 3.42 3.68 3.83V21h3v-2.15c1.95-.37 3.5-1.5 3.5-3.55 0-2.84-2.43-3.81-4.7-4.4z"/></svg>',
    importar: '<svg viewBox="0 0 24 24"><path d="M14 2H6c-1.1 0-2 .9-2 2v16c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V8l-6-6zm4 18H6V4h7v5h5v11zM8 15.01l1.41 1.41L11 14.84V19h2v-4.16l1.59 1.59L16 15.01 12.01 11z"/></svg>',
    inversiones: '<svg viewBox="0 0 24 24"><path d="m3.5 18.49 6-6.01 4 4L22 6.92l-1.41-1.41-7.09 7.97-4-4L2 16.99z"/></svg>',
    ticket: '<svg viewBox="0 0 24 24"><path d="M19.5 3.5 18 2l-1.5 1.5L15 2l-1.5 1.5L12 2l-1.5 1.5L9 2 7.5 3.5 6 2v14H3v3a3 3 0 0 0 3 3h12a3 3 0 0 0 3-3V2l-1.5 1.5zM19 19a1 1 0 0 1-2 0v-3H8V5h11v14z"/></svg>'
  };

  // ---------- Utilidades ----------

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function nuevoId(prefijo) { return prefijo + "_" + Date.now() + "_" + (1000 + Math.floor(Math.random() * 9000)); }
  function r2(v) { return Math.round(v * 100) / 100; }

  /** Igual que formatNumber de Format.kt: "1.234,56". */
  function numero(v, dec, agrupar) {
    var unidad = Math.pow(10, dec);
    var esc2 = Math.round(Math.abs(v) * unidad);
    var ent = String(Math.floor(esc2 / unidad));
    if (agrupar) ent = ent.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    var frac = dec > 0 ? "," + String(esc2 % unidad).padStart(dec, "0") : "";
    return (v < 0 && esc2 !== 0 ? "-" : "") + ent + frac;
  }
  /**
   * Monto para mostrar (pedido del usuario, 10/12/2026). Solo cambia cómo se ve: el valor guardado no se toca.
   * Desde 100 millones, sin decimales (redondeado). Desde mil millones, abreviado y redondeado a 2 decimales:
   * MM (mil millones), billones (millón de millones) y trillones (millón de billones). Ej.: $1,25 MM, US$ 3 billones.
   */
  function montoTexto(a) {
    // Primero se redondea (a centavos, o a enteros desde 100 millones) y con eso se elige el formato.
    var r = Math.round(a * 100) / 100, escalas = [[1e18, " trillones"], [1e12, " billones"], [1e9, " MM"]];
    if (r >= 1e8) r = Math.round(r);
    a = r;
    for (var i = 0; i < escalas.length; i++) {
      if (a >= escalas[i][0]) {
        var t = numero(a / escalas[i][0], 2, true).replace(/,?0+$/, "");
        return t + (t === "1" && i < 2 ? escalas[i][1].replace("ones", "ón") : escalas[i][1]);
      }
    }
    return numero(a, a >= 1e8 ? 0 : 2, true);
  }
  // Montos reales de lo que se mostró abreviado, por texto ("$1,25 MM"), en el orden en que se armaron; los usa el ⓘ.
  var abreviados = {};
  function plata(v, moneda, conSigno) {
    if (data.privacy) return "$ •••••";
    var signo = v < 0 ? "-" : (conSigno && v > 0 ? "+" : "");
    var txt = (moneda === "USD" ? "US$ " : "$") + montoTexto(Math.abs(v));
    if (/ (MM|bill|trill)/.test(txt)) (abreviados[txt] = abreviados[txt] || []).push(Math.abs(v));
    return signo + txt;
  }
  function plano(v) {
    var s = numero(v, 2, false);
    return s.indexOf(",") >= 0 ? s.replace(/0+$/, "").replace(/,$/, "") : s;
  }

  /** Igual que AmountParser: "1.500,50", "1500+2300*2". Devuelve null si no es un monto válido. */
  function leerMonto(raw) {
    var s = String(raw || "").replace(/\s/g, "").replace(/\$/g, "").replace(/×/g, "*").replace(/÷/g, "/").replace(/−/g, "-");
    if (!s) return null;
    if (s.indexOf(",") >= 0) s = s.replace(/\./g, "").replace(/,/g, ".");
    // Sin coma, "100.000" o "2.500.000" son miles (como se escribe en Argentina); "1.5" sigue siendo decimal.
    else s = s.replace(/\d{1,3}(?:\.\d{3})+(?![\d.])/g, function (m) { return m.replace(/\./g, ""); });
    var pos = 0;
    function num() {
      var ini = pos;
      while (pos < s.length && /[0-9.]/.test(s[pos])) pos++;
      if (ini === pos) throw new Error("num");
      var v = parseFloat(s.slice(ini, pos));
      if (isNaN(v)) throw new Error("num");
      return v;
    }
    function factor() {
      if (s[pos] === "-") { pos++; return -factor(); }
      if (s[pos] === "+") { pos++; return factor(); }
      if (s[pos] === "(") { pos++; var v = expr(); if (s[pos] !== ")") throw new Error(")"); pos++; return v; }
      return num();
    }
    function term() {
      var v = factor();
      while (s[pos] === "*" || s[pos] === "/") { var op = s[pos++]; var d = factor(); v = op === "*" ? v * d : v / d; }
      return v;
    }
    function expr() {
      var v = term();
      while (s[pos] === "+" || s[pos] === "-") { var op = s[pos++]; var d = term(); v = op === "+" ? v + d : v - d; }
      return v;
    }
    try {
      var v = expr();
      return pos === s.length && isFinite(v) ? v : null;
    } catch (e) { return null; }
  }
  function esExpresion(raw) { return /[0-9][+\-*/×÷][0-9]/.test(String(raw || "").replace(/\s/g, "")); }

  var ACENTOS = { "á": "a", "à": "a", "ä": "a", "â": "a", "ã": "a", "é": "e", "è": "e", "ë": "e", "ê": "e", "í": "i", "ì": "i", "ï": "i", "î": "i", "ó": "o", "ò": "o", "ö": "o", "ô": "o", "õ": "o", "ú": "u", "ù": "u", "ü": "u", "û": "u", "ñ": "n", "ç": "c" };
  function normalizar(s) { return String(s).toLowerCase().replace(/[^\u0000-\u007f]/g, function (c) { return ACENTOS[c] || c; }); }
  function claveComercio(s) { return normalizar(s).replace(/[^a-z ]/g, " ").split(" ").filter(Boolean).slice(0, 4).join(" "); }

  /** String.hashCode de Java, para que las categorías propias tengan el mismo color que en Android. */
  function hashJava(s) { var h = 0; for (var i = 0; i < s.length; i++) h = (Math.imul(31, h) + s.charCodeAt(i)) | 0; return h; }
  function colorCat(c) { var k = String(c).toLowerCase(); return COLORES[k] || EXTRA[(hashJava(k) & 0x7fffffff) % EXTRA.length]; }
  function iconoCat(c, tam) {
    var col = colorCat(c);
    return '<span class="icono" style="background:' + col + '22;color:' + col + (tam ? ";width:" + tam + "px;height:" + tam + "px" : "") + ';font-weight:800">' + esc(String(c).charAt(0).toUpperCase()) + "</span>";
  }

  // Fechas en texto "AAAA-MM-DD" (como en el JSON), siempre con la hora del teléfono.
  function hoy() { var d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  function sumarDias(f, n) { var p = f.split("-"); var d = new Date(+p[0], +p[1] - 1, +p[2] + n); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  function fechaLarga(f) { var p = f.split("-"); return p[2] + "/" + p[1] + "/" + p[0]; }
  function fechaCorta(f) { var p = f.split("-"); return p[2] + " " + MESES_C[+p[1] - 1]; }
  function diaTitulo(f) {
    if (f === hoy()) return "Hoy";
    if (f === sumarDias(hoy(), -1)) return "Ayer";
    var p = f.split("-"); var d = new Date(+p[0], +p[1] - 1, +p[2]);
    return DIAS[d.getDay()].charAt(0).toUpperCase() + DIAS[d.getDay()].slice(1) + " " + (+p[2]) + " de " + MESES[+p[1] - 1];
  }
  function mesDe(f) { return f.slice(0, 7); }
  function mesActual() { return hoy().slice(0, 7); }
  function mesMover(m, n) { var y = +m.slice(0, 4), mm = +m.slice(5, 7) - 1 + n; y += Math.floor(mm / 12); mm = ((mm % 12) + 12) % 12; return y + "-" + String(mm + 1).padStart(2, "0"); }
  function mesNombre(m) { var t = MESES[+m.slice(5, 7) - 1]; return t.charAt(0).toUpperCase() + t.slice(1) + " " + m.slice(0, 4); }
  function diasDelMes(m) { return new Date(+m.slice(0, 4), +m.slice(5, 7), 0).getDate(); }

  // ---------- Datos ----------

  var data, migrado = false;
  function inicial() {
    return {
      // La primera cuenta (predeterminada) es mixta: pesos y dólares, cada uno con su saldo.
      accounts: [{ id: nuevoId("acc"), name: "Principal", balance: 0, balanceUsd: 0, currency: "MIXTA", exclude: false, "default": true }],
      migMixta: true,
      transactions: [], customExpense: [], customIncome: [], usdRate: 1280, monthlyInflation: 3.8,
      themeMode: "SYSTEM", privacy: false, appLock: false, categoryMemory: {}, nameMemory: {}, ipcOverrides: {}, investments: [], portfolioValue: 0
    };
  }
  /** Los campos que pueden faltar en datos viejos o en una copia de seguridad vieja. */
  function completarCampos(d) {
    d.customExpense = d.customExpense || [];
    d.customIncome = d.customIncome || [];
    d.exchanges = d.exchanges || [];
    d.categoryMemory = d.categoryMemory || {};
    d.nameMemory = d.nameMemory || {};
    d.ipcOverrides = d.ipcOverrides || {};
    d.investments = d.investments || [];
    d.recurrentes = d.recurrentes || [];
    // La categoría de los aportes y retiros a Disponible o en dólares es Ahorro (pedido del usuario, 10/12/2026).
    d.investments.forEach(function (f) { if (f.destino === "DISPONIBLE" || f.currency === "USD") f.category = "Ahorro"; });
    if (typeof d.portfolioValue !== "number") d.portfolioValue = 0;
    if (typeof d.usdRate !== "number") d.usdRate = 1280;
  }
  function cargar() {
    var raw = null;
    try { raw = localStorage.getItem(CLAVE); } catch (e) {}
    var d = null;
    if (raw) { try { d = JSON.parse(raw); } catch (e) { d = null; } }
    if (!d || !d.accounts || !d.transactions) d = inicial();
    if (!d.accounts.length) d.accounts = inicial().accounts;
    d.customExpense = d.customExpense || [];
    d.customIncome = d.customIncome || [];
    d.exchanges = d.exchanges || [];
    completarCampos(d);
    if (d.usdAuto === undefined) d.usdAuto = "oficial";
    if (!d.migMixta) {
      var pred = d.accounts.filter(function (a) { return a["default"]; })[0] || d.accounts[0];
      if (pred && pred.currency === "ARS") {
        d.transactions.forEach(function (t) { if (t.accountId === pred.id && !t.currency) t.currency = "ARS"; });
        pred.currency = "MIXTA";
        pred.balanceUsd = pred.balanceUsd || 0;
      }
      d.migMixta = true;
      migrado = true;
    }
    return d;
  }
  function guardar() {
    try { localStorage.setItem(CLAVE, JSON.stringify(data)); }
    catch (e) { aviso("No se pudo guardar en este iPhone: " + e.message); }
  }

  // Tipo de cuenta: "ARS" (solo pesos), "USD" (solo dólares) o "MIXTA" (las dos, con saldos separados:
  // balance = pesos, balanceUsd = dólares).
  function esMixta(a) { return !!a && a.currency === "MIXTA"; }
  function monedasDe(a) { return !a ? ["ARS"] : esMixta(a) ? ["ARS", "USD"] : [a.currency === "USD" ? "USD" : "ARS"]; }
  function saldo(a, m) { return esMixta(a) && m === "USD" ? (a.balanceUsd || 0) : a.balance; }
  function sumarSaldo(a, m, v) { if (esMixta(a) && m === "USD") a.balanceUsd = r2((a.balanceUsd || 0) + v); else a.balance = r2(a.balance + v); }
  function ponerSaldo(a, m, v) { if (esMixta(a) && m === "USD") a.balanceUsd = r2(v); else a.balance = r2(v); }
  function textoSaldo(a) { return esMixta(a) ? plata(a.balance) + " · " + plata(a.balanceUsd || 0, "USD") : plata(a.balance, a.currency); }
  function tipoCuenta(a) { return esMixta(a) ? "Mixta (pesos y dólares)" : a.currency === "USD" ? "Dólares" : "Pesos"; }
  /** Lo que hay en Inversiones: los dólares de Divisas, los pesos de Disponible y el valor de la cartera. */
  function tenenciasInversion() {
    var dv = divisasInversion(), cartera = data.portfolioValue > 0 ? data.portfolioValue : 0;
    return { pesos: dv.pesos + cartera, dolares: dv.dolares };
  }
  /** Pesos y dólares reales del patrimonio: las cuentas que cuentan para el total más Inversiones (pedido del usuario,
   *  10/12/2026), salvo que se destilde "Sumar Inversiones" en el panel (data.conInversiones = false).
   *  inv trae aparte lo de Inversiones, para mostrarlo. */
  function sumaInversiones() { return data.conInversiones !== false; }
  function tenencias(soloCuentas) {
    var p = 0, d = 0, inv = tenenciasInversion();
    data.accounts.forEach(function (a) {
      if (a.exclude) return;
      if (esMixta(a)) { p += a.balance; d += a.balanceUsd || 0; } else if (a.currency === "USD") d += a.balance; else p += a.balance;
    });
    // Inversiones va solo en "Todas las cuentas"; "Sin excluidas" es solo de cuentas (pedido del usuario).
    var con = !soloCuentas && sumaInversiones();
    return { pesos: p + (con ? inv.pesos : 0), dolares: d + (con ? inv.dolares : 0), inv: inv };
  }
  function cuenta(id) { for (var i = 0; i < data.accounts.length; i++) if (data.accounts[i].id === id) return data.accounts[i]; return null; }
  function cuentaPred() { for (var i = 0; i < data.accounts.length; i++) if (data.accounts[i]["default"]) return data.accounts[i]; return data.accounts[0]; }
  function aPesos(v, moneda) { return moneda === "USD" ? v * data.usdRate : v; }
  /** Moneda del movimiento: la elegida al cargarlo o, en los anteriores, la de su cuenta. */
  function monedaTx(t) { if (t.currency) return t.currency; var a = cuenta(t.accountId); return a ? a.currency : "ARS"; }
  /** Cotización guardada en el movimiento (la del día en que se hizo); si no tiene, la actual. */
  function cotizTx(t) { return t.rate > 0 ? t.rate : data.usdRate; }
  /** El movimiento en pesos, con su propia cotización. */
  function montoPesos(t) { return monedaTx(t) === "USD" ? t.amount * cotizTx(t) : t.amount; }
  /** Cuánto mueve el saldo de su cuenta, en la moneda de la cuenta (un gasto en US$ desde una cuenta en pesos descuenta pesos). */
  function montoEnCuenta(t) {
    var a = cuenta(t.accountId), mc = a ? a.currency : "ARS", mt = monedaTx(t);
    if (mc === "MIXTA") return t.amount;
    if (mc === mt) return t.amount;
    return mt === "USD" ? t.amount * cotizTx(t) : t.amount / cotizTx(t);
  }
  function categorias(tipo) { return tipo === "EXPENSE" ? CAT_GASTO.concat(data.customExpense) : CAT_INGRESO.concat(data.customIncome); }
  function claveMemoria(tipo, nombre) { return (tipo === "EXPENSE" ? "E:" : "I:") + claveComercio(nombre); }
  function sugerir(nombre, tipo) {
    var disp = categorias(tipo);
    var rec = data.categoryMemory[claveMemoria(tipo, nombre)];
    if (rec && disp.indexOf(rec) >= 0) return rec;
    var txt = " " + normalizar(nombre) + " ";
    var reglas = tipo === "EXPENSE" ? REGLAS_GASTO : REGLAS_INGRESO;
    for (var i = 0; i < reglas.length; i++) {
      for (var j = 0; j < reglas[i][1].length; j++) {
        if (txt.indexOf(reglas[i][1][j]) >= 0 && disp.indexOf(reglas[i][0]) >= 0) return reglas[i][0];
      }
    }
    return disp.indexOf("Otros") >= 0 ? "Otros" : disp[0];
  }
  function recordar(t) { if (t.name) data.categoryMemory[claveMemoria(t.type, t.name)] = t.category; }

  // ---------- Nombres que el usuario cambió al importar ("TRANSFERENCIA A JUAN PEREZ" → "Kiosco esquina") ----------
  // Se guardan en data.nameMemory: { "E:transferencia a juan perez": "Kiosco esquina" }. La clave es el concepto del
  // banco sin mayúsculas, acentos, números ni signos, así el mismo destinatario coincide aunque cambie el número de operación.
  function claveNombre(tipo, concepto) {
    return (tipo === "EXPENSE" ? "E:" : "I:") + normalizar(concepto).replace(/[^a-z ]/g, " ").split(" ").filter(Boolean).join(" ");
  }
  /** El nombre guardado para ese concepto del banco, o null. */
  function nombreGuardado(tipo, concepto) {
    var k = claveNombre(tipo, concepto);
    return k.length > 2 && data.nameMemory[k] ? data.nameMemory[k] : null;
  }
  /** El concepto original del banco de un movimiento ya cargado (si se le cambió el nombre, queda en bankName). */
  function conceptoBanco(t) { return t.bankName || t.name || ""; }
  function efecto(t) { var v = montoEnCuenta(t); return t.type === "EXPENSE" ? -v : v; }
  /** Aplica (signo 1) o revierte (signo -1) un movimiento sobre el saldo de su cuenta, en la moneda que corresponde. */
  function aplicar(t, signo) {
    var a = cuenta(t.accountId);
    if (!a) return;
    sumarSaldo(a, esMixta(a) ? monedaTx(t) : a.currency, signo * efecto(t));
  }
  function ordenar() { data.transactions.sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; }); }

  function agregarMov(t) {
    recordar(t);
    data.transactions.unshift(t);
    ordenar();
    aplicar(t, 1);
    guardar();
  }
  function editarMov(t) {
    var i = -1;
    for (var k = 0; k < data.transactions.length; k++) if (data.transactions[k].id === t.id) i = k;
    if (i < 0) return;
    var viejo = data.transactions[i];
    aplicar(viejo, -1);
    aplicar(t, 1);
    recordar(t);
    data.transactions[i] = t;
    ordenar();
    guardar();
  }
  /**
   * Antes de borrar: si deshacer la operación deja alguna cuenta en negativo (y más abajo que ahora), devuelve el aviso
   * ("Atención: el saldo de Principal quedará en −$35.000"); si no, "". Prueba deshaciendo y vuelve a dejar todo como estaba.
   */
  function avisoNegativo(ids, deshacer, rehacer) {
    var antes = {}, t = [];
    ids.forEach(function (id) { var a = cuenta(id); if (a) antes[id] = { ARS: saldo(a, "ARS"), USD: saldo(a, "USD") }; });
    deshacer();
    Object.keys(antes).forEach(function (id) {
      var a = cuenta(id);
      monedasDe(a).forEach(function (m) { var v = saldo(a, m); if (v < -0.005 && v < antes[id][m] - 0.005) t.push("el saldo de " + a.name + " quedará en " + plata(v, m)); });
    });
    rehacer();
    return t.length ? "\n\nAtención: " + t.join(" y ") + "." : "";
  }
  function borrarMov(id) {
    var t = null;
    data.transactions = data.transactions.filter(function (x) { if (x.id === id) { t = x; return false; } return true; });
    if (!t) return;
    aplicar(t, -1);
    guardar();
  }
  function convertir(v, de, a) { return de === a ? v : de === "USD" ? v * data.usdRate : v / data.usdRate; }
  /** Pasa plata entre cuentas. Si la de destino no acepta esa moneda, se convierte (compra o venta de dólares). */
  function transferir(deId, monDe, aId, monA, monto, cotiz) {
    if (deId === aId && monDe === monA) return "Elegí dos cuentas distintas.";
    if (!(monto > 0)) return "El monto debe ser mayor a cero.";
    var de = cuenta(deId), a = cuenta(aId);
    if (!de || !a) return "Cuenta inválida.";
    if (saldo(de, monDe) < monto) return "Fondos insuficientes en " + de.name + ".";
    if (monDe !== monA && !(cotiz > 0)) return "Falta la cotización del dólar.";
    var llegan = monDe === monA ? monto : monDe === "ARS" ? monto / cotiz : monto * cotiz;
    if (llegan > MAXIMO) return "Son más de un trillón: el máximo de la app.";
    sumarSaldo(de, monDe, -monto);
    sumarSaldo(a, monA, r2(llegan));
    guardar();
    return null;
  }
  /** Total en pesos del mes; con real, ajustado por inflación a pesos de hoy. */
  function totalMes(tipo, mes, real) {
    var s = 0;
    data.transactions.forEach(function (t) { if (t.type === tipo && mesDe(t.date) === mes && enFiltro(t)) s += pesosDe(t, real); });
    return s;
  }
  function porCategoria(tipo, mes, real) {
    var m = {};
    data.transactions.forEach(function (t) { if (t.type === tipo && mesDe(t.date) === mes && enFiltro(t)) m[t.category] = (m[t.category] || 0) + pesosDe(t, real); });
    return Object.keys(m).map(function (k) { return [k, m[k]]; }).sort(function (a, b) { return b[1] - a[1]; });
  }

  // ---------- Tema y avisos ----------

  var oscuroSistema = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;
  function aplicarTema() {
    var osc = data.themeMode === "DARK" || (data.themeMode !== "LIGHT" && oscuroSistema && oscuroSistema.matches);
    var raiz = document.documentElement;
    raiz.classList.toggle("oscuro", !!osc);
    var p = PALETAS[data.colorTheme] || PALETAS.AZUL;
    var v = osc ? p.oscuro : p.claro;
    raiz.style.setProperty("--primary", v[0]);
    if (osc) {
      raiz.style.setProperty("--on-primary", v[1]); raiz.style.setProperty("--pcont", v[2]);
      raiz.style.setProperty("--hero1", v[3]); raiz.style.setProperty("--hero2", v[4]); raiz.style.setProperty("--accent", v[5]);
    } else {
      raiz.style.setProperty("--on-primary", "#FFFFFF"); raiz.style.setProperty("--pcont", v[1]);
      raiz.style.setProperty("--hero1", v[2]); raiz.style.setProperty("--hero2", v[3]); raiz.style.setProperty("--accent", v[4]);
    }
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", osc ? "#0A0F1A" : "#F2F5FA");
  }
  if (oscuroSistema && oscuroSistema.addEventListener) oscuroSistema.addEventListener("change", aplicarTema);

  var avisoT = null;
  /**
   * Con el teclado abierto, el aviso va justo arriba del teclado (si no, quedaba tapado). El teclado se mide con
   * visualViewport: la parte de la pantalla que tapa es lo que falta abajo de lo visible.
   */
  function ubicarAviso() {
    var cont = document.getElementById("aviso"), vv = window.visualViewport;
    if (!cont || !vv) return;
    var tapado = window.innerHeight - (vv.height + vv.offsetTop);
    var escribiendo = document.activeElement && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName);
    cont.style.bottom = tapado > 60 ? Math.round(tapado + 12) + "px" : escribiendo && window.innerHeight < screen.height * 0.75 ? "12px" : "";
  }
  if (window.visualViewport) {
    window.visualViewport.addEventListener("resize", ubicarAviso);
    window.visualViewport.addEventListener("scroll", ubicarAviso);
  }
  function aviso(texto, ms, centrado) {
    var cont = document.getElementById("aviso");
    cont.innerHTML = "<div" + (centrado ? ' style="text-align:center"' : "") + ">" + esc(texto) + "</div>";
    var d = cont.firstChild;
    ubicarAviso();
    requestAnimationFrame(function () { d.classList.add("ver"); });
    clearTimeout(avisoT);
    avisoT = setTimeout(function () { d.classList.remove("ver"); }, ms || 2800);
  }

  // ---------- Montos abreviados: botón de info ----------
  // Donde aparezca un monto abreviado (MM, billones, trillones) va un ⓘ chico al lado; al tocarlo muestra el monto
  // real, con todos sus dígitos y centavos (pedido del usuario, 10/12/2026). Se hace sobre lo que ya está en pantalla,
  // así plata() sigue siendo texto y sirve igual para avisos, el informe para compartir y las etiquetas: plata() anota
  // el monto real de cada abreviado y acá se le pasa a su ⓘ (data-v).
  var RE_ABREV = /(US\$ |\$)(\d[\d.]*(?:,\d+)?) (MM|billones|billón|trillones|trillón)(?![A-Za-zÁÉÍÓÚáéíóúñ])/;
  var ESCALA = { "MM": 1e9, "billón": 1e12, "billones": 1e12, "trillón": 1e18, "trillones": 1e18 };
  /** El monto real de un abreviado. Si el mismo texto vino de montos distintos, se toman en el orden en que se armaron. */
  function montoReal(clave) {
    var l = abreviados[clave];
    if (!l || !l.length) return null;
    var igual = l.every(function (x) { return x === l[0]; });
    return igual ? l[0] : l.shift();
  }
  function marcarAbreviados(raiz) {
    if (!raiz || !document.createTreeWalker) return;
    var w = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT, {
      acceptNode: function (n) {
        var p = n.parentNode;
        if (!p || !RE_ABREV.test(n.nodeValue)) return NodeFilter.FILTER_REJECT;
        if (p.closest && p.closest(".abrev, #aviso, script, style, textarea, option, svg, title")) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    var nodos = [];
    while (w.nextNode()) nodos.push(w.currentNode);
    nodos.forEach(function (n) {
      var m, resto = n;
      while (resto && (m = RE_ABREV.exec(resto.nodeValue))) {
        var real = montoReal(m[1] + m[2] + " " + m[3]);
        // Si no se encuentra (no debería), se reconstruye desde lo que se ve: queda aproximado.
        if (real == null) real = -(parseFloat(m[2].replace(/\./g, "").replace(",", ".")) * ESCALA[m[3]]);
        var antes = resto.nodeValue.charAt(m.index - 1);
        var despues = resto.splitText(m.index + m[1].length + m[2].length + 1);
        resto = despues.splitText(m[3].length);
        var b = document.createElement("span");
        b.className = "abrev";
        b.setAttribute("role", "button");
        b.setAttribute("tabindex", "0");
        // data-v negativo = aproximado. El signo que se ve (+/-) va aparte.
        b.setAttribute("data-v", String(real));
        b.setAttribute("data-m", m[1] === "US$ " ? "USD" : "ARS");
        b.setAttribute("data-s", antes === "-" || antes === "+" ? antes : "");
        b.setAttribute("aria-label", m[3] + ". Ver el monto exacto");
        b.innerHTML = esc(m[3]) + '<span class="i" aria-hidden="true">i</span>';
        despues.parentNode.replaceChild(b, despues);
      }
    });
  }
  function explicarAbreviado(e) {
    var t = e.target && e.target.closest ? e.target.closest(".abrev") : null;
    if (!t) return;
    if (e.type === "keydown" && e.key !== "Enter" && e.key !== " ") return;
    // Que no abra lo que está debajo (por ejemplo, el detalle de un movimiento).
    e.preventDefault();
    e.stopPropagation();
    var v = +t.getAttribute("data-v"), aprox = v < 0;
    aviso((aprox ? "Aproximadamente " : "Monto exacto: ") + t.getAttribute("data-s") + (t.getAttribute("data-m") === "USD" ? "US$ " : "$") + numero(Math.abs(v), aprox ? 0 : 2, true), 4500);
  }

  // ---------- Montos mientras se escriben ----------
  // En todo campo de monto (inputmode="decimal") se ponen los puntos de miles mientras se escribe, y en los montos
  // grandes (.montoGrande) la letra se achica para que entre todo (pedido del usuario, 10/12/2026). La coma es el
  // decimal: si se toca el punto del teclado, se escribe una coma. leerMonto() lee igual "1.234.567,89" y las cuentas.
  var MAXIMO = 1e18;
  function esCampoMonto(el) { return el && el.tagName === "INPUT" && el.getAttribute("inputmode") === "decimal"; }
  /** Agrupa de a mil cada número del texto. pegado: los puntos pueden ser decimales ("1.5"), como los lee leerMonto. */
  function conPuntos(v, pegado) {
    return String(v).replace(/[\d.,]+/g, function (t) {
      var coma = t.indexOf(","), ent, dec = null;
      if (coma >= 0) { ent = t.slice(0, coma); dec = t.slice(coma + 1).replace(/[.,]/g, ""); }
      else if (pegado && t.indexOf(".") >= 0 && !/^\d{1,3}(\.\d{3})+$/.test(t)) { var u = t.lastIndexOf("."); ent = t.slice(0, u); dec = t.slice(u + 1); }
      else ent = t;
      ent = ent.replace(/\./g, "");
      ent = ent.replace(/^0+(?=\d)/, "").replace(/\B(?=(\d{3})+(?!\d))/g, ".");
      return ent + (dec != null ? "," + dec : "");
    });
  }
  var medidor = null;
  /** En los montos grandes, la letra se achica para que entre el número entero (de 42 px hasta 20 px). */
  function ajustarLetra(el) {
    if (!el.parentNode || !el.parentNode.classList || !el.parentNode.classList.contains("montoGrande")) return;
    // Alto fijo (CSS) para que no salte lo de abajo, y aire a los costados.
    var cs = getComputedStyle(el), ancho = el.clientWidth - 32;
    if (!medidor) medidor = document.createElement("canvas").getContext("2d");
    medidor.font = cs.fontWeight + " 42px " + cs.fontFamily;
    var w = medidor.measureText(el.value || el.placeholder || "").width * 1.02;
    el.style.fontSize = ancho > 0 && w > ancho ? Math.max(20, Math.floor(42 * ancho / w)) + "px" : "";
  }
  function formatearCampo(el, pegado) {
    var v = el.value, nuevo = conPuntos(v, pegado);
    if (nuevo !== v) {
      // El cursor queda después de la misma cantidad de caracteres que no son puntos.
      var pos = el.selectionStart == null ? v.length : el.selectionStart, cuenta = v.slice(0, pos).replace(/\./g, "").length, i = 0;
      while (i < nuevo.length && cuenta > 0) { if (nuevo.charAt(i) !== ".") cuenta--; i++; }
      el.value = nuevo;
      try { if (document.activeElement === el) el.setSelectionRange(i, i); } catch (e) {}
    }
    el._prev = el.value;
    ajustarLetra(el);
  }
  // Se compara con el valor anterior (y no con beforeinput, que no todos los teclados mandan bien).
  document.addEventListener("input", function (e) {
    var el = e.target;
    if (!esCampoMonto(el)) return;
    var v = el.value, prev = el._prev == null ? v : el._prev, p = el.selectionStart;
    if (p != null && v.length === prev.length + 1 && v.charAt(p - 1) === "." && v.slice(0, p - 1) + v.slice(p) === prev) {
      // El punto del teclado es la coma decimal (si el número ya tiene coma, no hace nada).
      var antes = v.slice(0, p - 1).match(/[\d.,]*$/)[0], despues = v.slice(p).match(/^[\d.,]*/)[0];
      var con = (antes + despues).indexOf(",") >= 0;
      el.value = v.slice(0, p - 1) + (con ? "" : ",") + v.slice(p);
      el.setSelectionRange(con ? p - 1 : p, con ? p - 1 : p);
    } else if (p != null && v.length === prev.length - 1 && prev.slice(0, p) + prev.slice(p + 1) === v && prev.charAt(p) === ".") {
      // Borrar un punto de miles borra el número que está al lado.
      if (e.inputType === "deleteContentForward") { el.value = v.slice(0, p) + v.slice(p + 1); el.setSelectionRange(p, p); }
      else if (p > 0) { el.value = v.slice(0, p - 1) + v.slice(p); el.setSelectionRange(p - 1, p - 1); }
    }
    // Si entró más de un carácter junto (pegado, autocompletado), los puntos pueden ser decimales, como en leerMonto.
    formatearCampo(el, e.inputType === "insertFromPaste" || e.inputType === "insertFromDrop" || v.length > prev.length + 1);
    // Tope para todos los montos: un trillón (pedido del usuario, 10/12/2026). Si se pasa, queda lo que había.
    var total = leerMonto(el.value);
    if (total != null && Math.abs(total) > MAXIMO && Math.abs(leerMonto(prev) || 0) <= MAXIMO) {
      el.value = prev;
      el._prev = prev;
      ajustarLetra(el);
      aviso("El máximo es un trillón ($1.000.000.000.000.000.000). ¿Tanto vas a tener? Si es así, avisanos y lo ampliamos.", 5000, true);
    }
  }, true);
  document.addEventListener("focusin", function (e) { if (esCampoMonto(e.target)) formatearCampo(e.target, true); }, true);

  // ---------- Hojas (paneles que suben) ----------

  var hojaAbierta = null;
  // Íconos del modo deslizar (Material, como en Android).
  var ICON_D = {
    cerrar: '<svg viewBox="0 0 24 24"><path d="M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/></svg>',
    ok: '<svg viewBox="0 0 24 24"><path d="M9 16.17 4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/></svg>',
    deshacer: '<svg viewBox="0 0 24 24"><path d="M12.5 8c-2.65 0-5.05.99-6.9 2.6L2 7v9h9l-3.62-3.62c1.39-1.16 3.16-1.88 5.12-1.88 3.54 0 6.55 2.31 7.6 5.5l2.37-.78C21.08 11.03 17.15 8 12.5 8z"/></svg>',
    lista: '<svg viewBox="0 0 24 24"><path d="M3 13h2v-2H3v2zm0 4h2v-2H3v2zm0-8h2V7H3v2zm4 4h14v-2H7v2zm0 4h14v-2H7v2zM7 7v2h14V7H7z"/></svg>',
    volver: '<svg viewBox="0 0 24 24"><path d="M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z"/></svg>',
    cartas: '<svg viewBox="0 0 24 24" style="width:18px;height:18px;vertical-align:-3px"><path d="m2.53 19.65 1.34.56v-9.03l-2.43 5.86c-.41 1.02.08 2.19 1.09 2.61zm19.5-3.7L17.07 3.98c-.31-.75-1.04-1.21-1.81-1.23-.26 0-.53.04-.79.15L7.1 5.95c-.75.31-1.21 1.03-1.23 1.8-.01.27.04.54.15.8l4.96 11.97c.31.76 1.05 1.22 1.83 1.23.26 0 .52-.05.77-.15l7.36-3.05c1.02-.42 1.51-1.59 1.09-2.6zM7.88 8.75c-.55 0-1-.45-1-1s.45-1 1-1 1 .45 1 1-.45 1-1 1zm-2 11c0 1.1.9 2 2 2h1.45l-3.45-8.34v6.34z"/></svg>',
    lapiz: '<svg viewBox="0 0 24 24" class="lapiz"><path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z"/></svg>'
  };
  /** El nombre de un movimiento del extracto, tocable para cambiarlo; abajo, el concepto del banco si se cambió. */
  function nombreTocable(it, attr) {
    return '<button class="renom" ' + attr + ">" + esc(it.nombre) + ICON_D.lapiz + "</button>" +
      (it.nombre !== it.m.concepto ? '<div class="muy-chico">Banco: ' + esc(it.m.concepto) + (it.auto ? ' · <b style="color:var(--info)">nombre guardado</b>' : "") + "</div>" : "");
  }

  // Íconos del lector de tickets.
  var ICON_T = {
    camara: '<svg viewBox="0 0 24 24" style="width:18px;height:18px;vertical-align:-3px"><circle cx="12" cy="12" r="3.2"/><path d="M9 2 7.17 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2h-3.17L15 2H9zm3 15c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5z"/></svg>',
    imagen: '<svg viewBox="0 0 24 24" style="width:18px;height:18px;vertical-align:-3px"><path d="M21 19V5c0-1.1-.9-2-2-2H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2zM8.5 13.5l2.5 3.01L14.5 12l4.5 6H5l3.5-4.5z"/></svg>'
  };

  // touchmove tiene que poder cancelar el desplazamiento de la página; en iPhones viejos el tercer
  // parámetro es un booleano, así que se pregunta antes si el navegador entiende { passive }.
  var noPasivo = false;
  try {
    var prueba = Object.defineProperty({}, "passive", { get: function () { noPasivo = { passive: false }; return false; } });
    window.addEventListener("x-prueba", null, prueba);
  } catch (e) { noPasivo = false; }

  /**
   * Arrastre horizontal con el dedo o el mouse. El desplazamiento vertical de la hoja sigue funcionando: recién
   * se toma el gesto cuando el dedo se movió más de costado que hacia abajo. alMover(dx) en cada movimiento y
   * alSoltar(dx) al levantar el dedo. Después de arrastrar no cuenta el toque (no elige una categoría sin querer).
   */
  function arrastrable(el, alMover, alSoltar) {
    var x0 = null, y0 = 0, dx = 0, modo = null, sinClick = false;
    function ini(x, y) { x0 = x; y0 = y; dx = 0; modo = null; }
    function mover(x, y, ev) {
      if (x0 == null) return;
      var mx = x - x0, my = y - y0;
      if (!modo) {
        if (Math.abs(mx) < 8 && Math.abs(my) < 8) return;
        modo = Math.abs(mx) > Math.abs(my) ? "h" : "v";
        if (modo === "h") el.style.transition = "none";
      }
      if (modo !== "h") return;
      if (ev.cancelable) ev.preventDefault();
      dx = mx; alMover(dx);
    }
    function fin() {
      if (x0 == null) return;
      var era = modo;
      x0 = null; modo = null;
      if (era !== "h") return;
      el.style.transition = "";
      sinClick = true; setTimeout(function () { sinClick = false; }, 350);
      alSoltar(dx);
    }
    el.addEventListener("touchstart", function (e) { if (e.touches.length === 1) ini(e.touches[0].clientX, e.touches[0].clientY); else x0 = null; }, noPasivo);
    el.addEventListener("touchmove", function (e) { if (e.touches.length === 1) mover(e.touches[0].clientX, e.touches[0].clientY, e); }, noPasivo);
    el.addEventListener("touchend", fin);
    el.addEventListener("touchcancel", function () { if (modo === "h") { dx = 0; } fin(); });
    el.addEventListener("mousedown", function (e) {
      if (e.button !== 0) return;
      ini(e.clientX, e.clientY);
      function mm(ev) { mover(ev.clientX, ev.clientY, ev); }
      function mu() { document.removeEventListener("mousemove", mm); document.removeEventListener("mouseup", mu); fin(); }
      document.addEventListener("mousemove", mm);
      document.addEventListener("mouseup", mu);
    });
    el.addEventListener("click", function (e) { if (sinClick) { sinClick = false; e.stopPropagation(); e.preventDefault(); } }, true);
  }

  /**
   * Con una hoja abierta, la pantalla de atrás queda quieta (pedido del usuario, 10/12/2026). overflow: hidden no
   * alcanza en el iPhone: el body se fija en su lugar y al cerrar se vuelve a donde estaba.
   */
  var fondoTrabado = null;
  function trabarFondo() {
    if (fondoTrabado != null) return;
    fondoTrabado = window.scrollY || window.pageYOffset || 0;
    var b = document.body.style;
    b.position = "fixed"; b.top = -fondoTrabado + "px"; b.left = "0"; b.right = "0"; b.width = "100%";
  }
  function destrabarFondo() {
    if (fondoTrabado == null) return;
    var y = fondoTrabado, b = document.body.style;
    fondoTrabado = null;
    b.position = ""; b.top = ""; b.left = ""; b.right = ""; b.width = "";
    window.scrollTo(0, y);
  }
  function abrirHoja(html, alMontar) {
    cerrarHoja(true);
    trabarFondo();
    var capa = document.getElementById("capa");
    capa.innerHTML = '<div class="fondo"></div><div class="hoja"><div class="asa"></div>' + html + "</div>";
    capa.style.pointerEvents = "auto";
    var hoja = capa.querySelector(".hoja");
    capa.querySelector(".fondo").onclick = function () { cerrarHoja(); };
    hojaAbierta = hoja;
    requestAnimationFrame(function () { requestAnimationFrame(function () { capa.classList.add("abierta"); }); });
    bajarParaCerrar(hoja, capa.querySelector(".fondo"));
    if (alMontar) alMontar(hoja);
    return hoja;
  }

  /**
   * La hoja se cierra arrastrándola hacia abajo desde cualquier lugar que no sea un botón, un campo o un link
   * (no solo desde la rayita de arriba). Solo cuando está desplazada hasta arriba: si no, el dedo hace scroll normal.
   * Se cierra si bajó más de 110 px, o si fue un tirón rápido; si no, vuelve a su lugar.
   */
  function bajarParaCerrar(hoja, fondo) {
    var y0 = null, x0 = 0, t0 = 0, dy = 0, modo = null;
    var NO = "button, a, input, select, textarea, label, [contenteditable]";
    function ini(x, y, objetivo) {
      y0 = null;
      if (objetivo && objetivo.closest && objetivo.closest(NO)) return;
      y0 = y; x0 = x; t0 = Date.now(); dy = 0; modo = null;
    }
    function mover(x, y, ev) {
      if (y0 == null) return;
      var my = y - y0, mx = x - x0;
      if (!modo) {
        if (Math.abs(mx) < 8 && Math.abs(my) < 8) return;
        // Solo hacia abajo, más vertical que de costado, y con la hoja arriba de todo.
        modo = my > 0 && Math.abs(my) > Math.abs(mx) && hoja.scrollTop <= 0 ? "cerrar" : "nada";
        if (modo === "cerrar") hoja.style.transition = "none";
      }
      if (modo !== "cerrar") return;
      if (ev.cancelable) ev.preventDefault();
      dy = Math.max(0, my);
      hoja.style.transform = "translateY(" + dy + "px)";
      if (fondo) fondo.style.opacity = String(Math.max(0, 1 - dy / (hoja.offsetHeight || 400)));
    }
    function fin() {
      if (y0 == null) return;
      var era = modo, rapido = dy > 40 && Date.now() - t0 < 250;
      y0 = null; modo = null;
      if (era !== "cerrar") return;
      hoja.style.transition = ""; hoja.style.transform = "";
      if (fondo) fondo.style.opacity = "";
      if (dy > 110 || rapido) {
        // Que no cuente como toque lo que quedó debajo del dedo.
        hoja.addEventListener("click", function frenar(e) { e.stopPropagation(); e.preventDefault(); hoja.removeEventListener("click", frenar, true); }, true);
        setTimeout(function () { cerrarHoja(); }, 0);
      }
    }
    hoja.addEventListener("touchstart", function (e) { if (e.touches.length === 1) ini(e.touches[0].clientX, e.touches[0].clientY, e.target); else y0 = null; }, noPasivo);
    hoja.addEventListener("touchmove", function (e) { if (e.touches.length === 1) mover(e.touches[0].clientX, e.touches[0].clientY, e); }, noPasivo);
    hoja.addEventListener("touchend", fin);
    hoja.addEventListener("touchcancel", function () { dy = 0; fin(); });
    hoja.addEventListener("mousedown", function (e) {
      if (e.button !== 0) return;
      ini(e.clientX, e.clientY, e.target);
      if (y0 == null) return;
      function mm(ev) { mover(ev.clientX, ev.clientY, ev); }
      function mu() { document.removeEventListener("mousemove", mm); document.removeEventListener("mouseup", mu); fin(); }
      document.addEventListener("mousemove", mm);
      document.addEventListener("mouseup", mu);
    });
  }
  function cerrarHoja(inmediato) {
    var capa = document.getElementById("capa");
    if (!hojaAbierta) return;
    hojaAbierta = null;
    destrabarFondo();
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    capa.classList.remove("abierta");
    capa.style.pointerEvents = "none";
    if (inmediato) capa.innerHTML = "";
    else setTimeout(function () { if (!hojaAbierta) capa.innerHTML = ""; }, 230);
  }

  // ---------- Pantallas ----------

  var tab = "inicio";
  // Actividad e Informes están juntos: misma pestaña, mismo mes; "vista" elige movimientos o informes.
  // cuenta: "TODO" (todas), "SIN_EXCL" (sin las excluidas del patrimonio) o el id de una cuenta.
  // real: informes en pesos de hoy; baseIng: mes base de "¿Tu ingreso le ganó a la inflación?";
  // agrupar: movimientos agrupados por comercio en vez de por fecha.
  var act = { vista: "movs", tipo: "EXPENSE", mes: mesActual(), buscar: "", ver: 10, cuenta: "TODO", real: false, baseIng: null, agrupar: false };
  function cuentaEnFiltro(id) {
    if (act.cuenta === "TODO") return true;
    if (act.cuenta === "SIN_EXCL") { var a = cuenta(id); return !(a && a.exclude); }
    return id === act.cuenta;
  }
  function enFiltro(t) { return cuentaEnFiltro(t.accountId); }
  /**
   * Cuenta actual: la que se elige con el botón de arriba a la derecha del inicio (o en los chips de Actividad).
   * Es la misma que act.cuenta; se guarda en data.cuentaActual para que siga elegida al volver a abrir la app.
   * Devuelve la cuenta, o null si está en "Todas" (o "Total sin excluidas").
   */
  function cuentaActual() { return act.cuenta === "TODO" || act.cuenta === "SIN_EXCL" ? null : cuenta(act.cuenta); }
  function elegirCuenta(v) {
    act.cuenta = v; act.ver = 10;
    data.cuentaActual = v; guardar();
  }
  /** Cuenta para cargar algo nuevo: la actual; si está en "Todas", la predeterminada. */
  function cuentaParaCargar() { return cuentaActual() || cuentaPred(); }
  /** Hasta n caracteres; si es más largo, se corta y lleva "…" (pedido del usuario: 12 en el botón de la cuenta). */
  function cortarNombre(s, n) {
    s = String(s || "");
    return s.length > n ? s.slice(0, n).replace(/\s+$/, "") + "…" : s;
  }
  function nombreCuentaActual() {
    var a = cuentaActual();
    return a ? a.name : act.cuenta === "SIN_EXCL" ? "Sin excluidas" : "Todas";
  }
  var vista = document.getElementById("vista");

  function render() {
    aplicarTema();
    var navs = document.querySelectorAll("#nav button");
    // La inflación no está en la barra: se abre desde Informes o Ajustes y queda marcada la pestaña de origen.
    var marcada = tab === "inflacion" ? tabVolver : tab === "divisasInv" ? "inversiones" : tab;
    for (var i = 0; i < navs.length; i++) navs[i].classList.toggle("sel", navs[i].getAttribute("data-tab") === marcada);
    if (tab === "inicio") { vista.innerHTML = vistaInicio(); ajustarCabecera(); }
    else if (tab === "actividad") vista.innerHTML = vistaActividad();
    else if (tab === "inversiones") vista.innerHTML = vistaInversiones();
    else if (tab === "divisasInv") vista.innerHTML = vistaDivisasInv();
    else if (tab === "inflacion") { vista.innerHTML = vistaInflacion(); engancharInflacion(); }
    else vista.innerHTML = vistaAjustes();
    var b = document.getElementById("buscar");
    if (b) b.oninput = function () {
      act.buscar = b.value; act.ver = 10;
      document.getElementById("listaAct").innerHTML = listaActividad();
    };
  }

  /**
   * El saludo y la fecha del inicio se achican según el lugar que deja el nombre de la cuenta (arriba a la derecha):
   * con un nombre corto quedan grandes; con uno largo, más chicos, para entrar en un renglón. Si ni al mínimo entran,
   * pasan a dos renglones con el tamaño mínimo.
   */
  function ajustarTexto(el, max, min, maxDos, minDos) {
    if (!el) return;
    // Primero en un renglón, del tamaño más grande que entre (hasta min).
    el.style.whiteSpace = "nowrap";
    var t = max;
    el.style.fontSize = t + "px";
    while (t > min && el.scrollWidth > el.clientWidth) { t--; el.style.fontSize = t + "px"; }
    if (el.scrollWidth <= el.clientWidth) return;
    // Si no entra, en dos renglones, con un tamaño en el que entre cada palabra.
    el.style.whiteSpace = "normal";
    t = maxDos;
    el.style.fontSize = t + "px";
    while (t > minDos && el.scrollWidth > el.clientWidth) { t--; el.style.fontSize = t + "px"; }
  }
  function ajustarCabecera() {
    var c = vista.querySelector(".cabecera");
    if (!c) return;
    var h1 = c.querySelector("h1"), fecha = c.querySelector(".fecha");
    ajustarTexto(h1, 30, 22, 25, 19);
    // La fecha va proporcional al saludo: la mitad de su tamaño (30 → 15 px), y si no entra en un renglón, sigue abajo.
    if (fecha && h1) {
      fecha.style.fontSize = Math.max(11, Math.round(parseFloat(h1.style.fontSize) / 2)) + "px";
      fecha.style.whiteSpace = "normal";
    }
  }
  var esperaAjuste = null;
  window.addEventListener("resize", function () {
    clearTimeout(esperaAjuste);
    esperaAjuste = setTimeout(function () { if (tab === "inicio") ajustarCabecera(); }, 100);
  });

  function filaMov(t, mostrarFecha) {
    var a = cuenta(t.accountId);
    var gasto = t.type === "EXPENSE";
    var sub = esc(t.category) + " · " + esc(a ? a.name : "—") + (t.items && t.items.length ? " · " + t.items.length + " ítems" : "");
    return '<button class="mov" data-acc="detalle" data-id="' + esc(t.id) + '">' + iconoCat(t.category) +
      '<span class="txt"><div class="nom">' + esc(t.name || t.category) + '</div><div class="sub">' + sub + "</div></span>" +
      '<span class="der"><div class="m ' + (gasto ? "" : "ingreso") + '">' + plata(gasto ? -t.amount : t.amount, monedaTx(t), !gasto) + "</div>" +
      (mostrarFecha ? '<div class="muy-chico">' + fechaCorta(t.date) + "</div>" : "") + "</span></button>";
  }

  // ---------- Recurrentes (pedido del usuario, 11/12/2026) ----------
  // Gastos e ingresos que se repiten todos los meses: un día fijo (el 5 de cada mes) o el N.º día hábil (el 3.º día
  // hábil). Se guardan en data.recurrentes y se cargan solos al abrir la app: los ingresos siempre; los gastos solo si
  // la cuenta tiene saldo, y si no, quedan pendientes y se reintentan la próxima vez. Al terminar se muestra un solo
  // resumen con todo lo que se cargó y lo que no (y una notificación, si el usuario la permitió).
  var CLAVE_FERIADOS = "finanzas_pro.feriados";
  var procesandoRec = false;
  // Feriados nacionales (incluye los puente) de 2021 a 2027, copiados de ArgentinaDatos el 11/12/2026, para que los días hábiles salgan
  // bien aunque no haya conexión (pedido del usuario: el 1/1/2027 salía como hábil). Formato: "MM-DD" separados por espacio.
  var FERIADOS_DESDE = 2021;   // el primer año que tiene ArgentinaDatos
  var FERIADOS_AR = {
    2021: "01-01 02-15 02-16 03-24 04-02 05-01 05-24 05-25 06-20 06-21 07-09 08-16 10-08 10-11 11-20 11-22 12-08 12-25",
    2022: "01-01 02-28 03-01 03-24 04-02 04-15 05-01 05-18 05-25 06-17 06-20 07-09 08-15 09-02 10-07 10-10 11-20 11-21 12-08 12-09 12-20 12-25",
    2023: "01-01 02-20 02-21 03-24 04-02 04-07 05-01 05-25 05-26 06-17 06-19 06-20 07-09 08-21 10-13 10-16 11-20 12-08 12-25",
    2024: "01-01 02-12 02-13 03-24 03-29 04-01 04-02 05-01 05-25 06-17 06-20 06-21 07-09 08-17 10-11 10-12 11-18 12-08 12-25",
    2025: "01-01 03-03 03-04 03-24 04-02 04-18 05-01 05-02 05-25 06-16 06-20 07-09 08-15 08-17 10-10 10-12 11-21 11-24 12-08 12-25",
    2026: "01-01 02-16 02-17 03-23 03-24 04-02 04-03 05-01 05-25 06-15 06-20 07-09 07-10 08-17 10-12 11-09 11-23 12-07 12-08 12-25",
    2027: "01-01 02-08 02-09 03-24 03-26 04-02 05-01 05-25 06-17 06-20 07-09 08-17 10-12 11-20 12-08 12-25"
  };
  /** Lo que se bajó de la API: { "2027": ["2027-01-01", …], _dia: "AAAA-MM-DD" (cuándo se revisó por última vez) }. */
  function feriadosGuardados() { try { return JSON.parse(localStorage.getItem(CLAVE_FERIADOS)) || {}; } catch (e) { return {}; } }
  /** Los feriados de un año: los de la API si los hay (así entran los que se decretan después, como un puente nuevo o un
      feriado por un hecho puntual), si no, los que vienen con la app. */
  var cacheFeriados = {};
  function feriadosDe(anio) {
    if (cacheFeriados[anio]) return cacheFeriados[anio];
    var g = feriadosGuardados()[anio], l = g && g.length ? g : (FERIADOS_AR[anio] ? FERIADOS_AR[anio].split(" ").map(function (md) { return anio + "-" + md; }) : []);
    return (cacheFeriados[anio] = l);
  }
  /** Una vez por día, al abrir la app, revisa en ArgentinaDatos los feriados de todos los años que tenga. Si cambiaron,
      se guardan y se vuelve a dibujar (cambian las próximas fechas de los recurrentes). */
  function actualizarFeriados(forzar) {
    var g = feriadosGuardados(), a = +hoy().slice(0, 4), cambio = false, alguno = false;
    if (!forzar && g._dia === hoy()) return Promise.resolve(false);
    /** Baja un año; devuelve si la API lo tiene. */
    function bajar(y) {
      return jsonDe("https://api.argentinadatos.com/v1/feriados/" + y).then(function (l) {
        var f = (l || []).map(function (x) { return x.fecha; }).filter(function (x) { return /^\d{4}-\d{2}-\d{2}$/.test(x); }).sort();
        if (!f.length) return false;
        alguno = true;
        if (JSON.stringify(f) !== JSON.stringify(feriadosDe(String(y)))) cambio = true;
        g[y] = f; delete cacheFeriados[y];
        return true;
      }).catch(function () { return false; });   // sin conexión o año todavía no publicado: quedan los que había
    }
    /** Los años siguientes, de a uno, hasta el primero que la API todavía no tenga. */
    function siguientes(y) { return y > a + 10 ? null : bajar(y).then(function (ok) { return ok ? siguientes(y + 1) : null; }); }
    // Todos los años que tiene la API (desde 2021) hasta el que viene, y después los que haya publicados más adelante.
    var anios = []; for (var y = FERIADOS_DESDE; y <= a + 1; y++) anios.push(y);
    return Promise.all(anios.map(bajar)).then(function () { return siguientes(a + 2); }).then(function () {
      if (alguno) g._dia = hoy();   // si no hubo conexión, se vuelve a intentar la próxima vez que se abra
      try { localStorage.setItem(CLAVE_FERIADOS, JSON.stringify(g)); } catch (e) {}
      cacheFeriados = {};
      return cambio;
    });
  }
  /** Día hábil: de lunes a viernes y que no sea feriado nacional. */
  function esHabil(f) {
    var p = f.split("-"), dia = new Date(+p[0], +p[1] - 1, +p[2]).getDay();
    if (dia === 0 || dia === 6) return false;
    return feriadosDe(p[0]).indexOf(f) < 0;
  }
  function diasDelMes(m) { return new Date(+m.slice(0, 4), +m.slice(5, 7), 0).getDate(); }
  /** La fecha en que toca un recurrente en el mes m ("AAAA-MM"). */
  function fechaRecurrente(r, m) {
    var ult = diasDelMes(m);
    if (r.regla !== "HABIL") return m + "-" + String(Math.min(r.n, ult)).padStart(2, "0");
    var cuenta = 0, f = null, ultHabil = null;
    for (var d = 1; d <= ult; d++) {
      f = m + "-" + String(d).padStart(2, "0");
      if (esHabil(f)) { ultHabil = f; if (++cuenta === r.n) return f; }
    }
    return ultHabil || f;   // si el mes no tiene tantos días hábiles, el último día hábil del mes
  }
  // Hora en que se carga y en que suenan sus recordatorios (pedido del usuario, 11/12/2026); antes era siempre a las 9.
  function horaRec(r) { return /^\d{2}:\d{2}$/.test(r.hora || "") ? r.hora : "09:00"; }
  // El recordatorio tiene su propia hora (pedido del usuario, 11/12/2026); si no se eligió, la del recurrente.
  function horaAviso(r) { return /^\d{2}:\d{2}$/.test(r.horaAviso || "") ? r.horaAviso : horaRec(r); }
  function ahoraHM() { var d = new Date(); return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0"); }
  // Los días hábiles, todos con el mismo símbolo: "1.º día hábil", "2.º día hábil"… (pedido del usuario, 11/12/2026;
  // antes el 1 y el 3 salían "1.er" y "3.er").
  function ordinal(n) { return n + ".º"; }
  function textoRegla(r, corto) { return r.regla === "HABIL" ? ordinal(r.n) + " día hábil" + (corto ? "" : " del mes") : "Día " + r.n + (corto ? "" : " de cada mes"); }
  /** Las fechas que ya tocaron y todavía no se cargaron, de la más vieja a la más nueva. */
  function pendientesRec(r) {
    var l = [], m = mesDe(r.desde), fin = mesActual(), h = hoy();
    for (var i = 0; m <= fin && i < 240; i++, m = mesMover(m, 1)) {
      var f = fechaRecurrente(r, m);
      if (f >= r.desde && (!r.ultima || f > r.ultima) && (f < h || (f === h && ahoraHM() >= horaRec(r)))) l.push(f);
    }
    return l;
  }
  /** La próxima fecha en que toca (después de hoy). */
  function proximaRec(r) {
    var m = mesDe(r.desde > hoy() ? r.desde : hoy());
    for (var i = 0; i < 24; i++, m = mesMover(m, 1)) {
      var f = fechaRecurrente(r, m);
      if ((f > hoy() || (f === hoy() && ahoraHM() < horaRec(r))) && f >= r.desde && (!r.ultima || f > r.ultima)) return f;
    }
    return null;
  }
  /** Moneda en que se carga: la elegida, si la cuenta la tiene; si no, la de la cuenta. */
  function monedaRec(r) { var ms = monedasDe(cuenta(r.accountId)); return ms.indexOf(r.currency) >= 0 ? r.currency : ms[0]; }

  /** Carga lo que ya tocó. Primero los ingresos de cada día, así el sueldo llega antes que el alquiler del mismo día. */
  function procesarRecurrentes() {
    if (procesandoRec || !data.recurrentes.length) return;
    procesandoRec = true;
    actualizarFeriados(false).then(function (cambio) {
      procesandoRec = false;
      if (cambio && !hojaAbierta) render();   // un feriado nuevo puede mover la próxima fecha
      var cola = [];
      data.recurrentes.forEach(function (r) { pendientesRec(r).forEach(function (f) { cola.push({ r: r, f: f }); }); });
      var recs = recordatoriosRec();
      if (!cola.length && !recs.length) return;
      cola.sort(function (a, b) { return a.f < b.f ? -1 : a.f > b.f ? 1 : (a.r.type === "INCOME" ? -1 : 0) - (b.r.type === "INCOME" ? -1 : 0); });
      var hechos = [], fallas = [], trabados = {};
      cola.forEach(function (x) {
        var r = x.r, a = cuenta(r.accountId), mon = monedaRec(r);
        if (trabados[r.id]) return;   // si una fecha no se pudo cargar, las siguientes esperan (van en orden)
        if (!a || (r.type === "EXPENSE" && saldo(a, mon) < r.amount - 0.005)) {
          trabados[r.id] = true; r.falta = x.f;
          fallas.push({ r: r, f: x.f, motivo: a ? "Sin fondos: hay " + plata(saldo(a, mon), mon) : "La cuenta ya no existe" });
          return;
        }
        var t = { id: nuevoId("tx"), type: r.type, name: r.name, amount: r.amount, category: r.category, accountId: r.accountId, date: x.f, comment: "", currency: mon, recurrenteId: r.id };
        agregarMov(t);
        r.ultima = x.f; delete r.falta;
        hechos.push({ r: r, f: x.f, mon: mon });
      });
      guardar();
      if (!hojaAbierta) render();
      resumenRecurrentes(hechos, fallas, recs);
    });
  }

  /** Un solo cartel con todo: lo que se cargó y lo que no (en vez de un aviso por cada uno). */
  // Recordatorios (pedido del usuario, 11/12/2026): el mismo día, 1 o 2 días antes, 1 o 2 semanas antes, a la hora del recurrente.
  // La app no tiene servidor: el aviso sale al abrirla (cartel y notificación), una sola vez por fecha.
  var RECORDAR = [[0, "El mismo día"], [1, "1 día antes"], [2, "2 días antes"], [7, "1 semana antes"], [14, "2 semanas antes"]];
  function cuandoVence(f) {
    var d = Math.round((new Date(f + "T12:00") - new Date(hoy() + "T12:00")) / 864e5);
    return d === 0 ? "hoy" : d === 1 ? "mañana" : "en " + d + " días";
  }
  /** Los recordatorios que ya tocaron y no se mostraron. Marca como avisados todos los de esa fecha. */
  function recordatoriosRec() {
    var l = [], h = hoy(), hm = ahoraHM();
    data.recurrentes.forEach(function (r) {
      if (!r.recordar || !r.recordar.length) return;
      r.avisos = (r.avisos || []).filter(function (k) { return k.slice(0, 10) >= sumarDias(h, -40); });
      [mesActual(), mesMover(mesActual(), 1)].forEach(function (m) {
        var f = fechaRecurrente(r, m);
        if (f < h || f < r.desde || (r.ultima && f <= r.ultima)) return;
        var toca = r.recordar.filter(function (k) { var mom = sumarDias(f, -k); return mom < h || (mom === h && hm >= horaAviso(r)); });
        var nuevos = toca.filter(function (k) { return r.avisos.indexOf(f + "|" + k) < 0; });
        if (!nuevos.length) return;
        toca.forEach(function (k) { if (r.avisos.indexOf(f + "|" + k) < 0) r.avisos.push(f + "|" + k); });
        l.push({ r: r, f: f });
      });
    });
    if (l.length) guardar();
    return l.sort(function (a, b) { return a.f < b.f ? -1 : 1; });
  }
  function resumenRecurrentes(hechos, fallas, recs) {
    recs = recs || [];
    function fila(x, mal) {
      var g = x.r.type === "EXPENSE", mon = x.mon || monedaRec(x.r);
      return '<div class="mov">' + iconoCat(x.r.category) + '<span class="txt"><div class="nom">' + esc(x.r.name) + '</div><div class="sub">' +
        (mal ? esc(x.motivo) : esc(x.r.category) + " · " + fechaCorta(x.f)) + '</div></span><span class="der"><div class="m ' + (mal ? "gasto" : g ? "" : "ingreso") + '">' +
        plata(g ? -x.r.amount : x.r.amount, mon, !g) + '</div>' + (mal ? '<div class="muy-chico">' + fechaCorta(x.f) + "</div>" : "") + "</span></div>";
    }
    var h = "<h3>" + (hechos.length || fallas.length ? "Recurrentes" : "Recordatorio") + "</h3>";
    if (fallas.length) h += '<div class="chico" style="margin:6px 0 4px;font-weight:600;color:var(--expense)">No se pudieron cargar (' + fallas.length + ")</div>" +
      '<div class="lista">' + fallas.map(function (x) { return fila(x, true); }).join("") + "</div>" +
      '<div class="muy-chico" style="margin-top:6px">Se vuelven a intentar la próxima vez que abras la app.</div>';
    if (hechos.length) h += '<div class="chico" style="margin:14px 0 4px;font-weight:600;color:var(--fg)">Se cargaron (' + hechos.length + ")</div>" +
      '<div class="lista">' + hechos.map(function (x) { return fila(x, false); }).join("") + "</div>";
    if (recs.length) h += '<div class="chico" style="margin:14px 0 4px;font-weight:600;color:var(--fg)">Próximos</div><div class="lista">' + recs.map(function (x) {
      var g = x.r.type === "EXPENSE";
      return '<div class="mov">' + iconoCat(x.r.category) + '<span class="txt"><div class="nom">' + esc(x.r.name) + '</div><div class="sub">' + (g ? "Se debita " : "Entra ") + cuandoVence(x.f) +
        '</div></span><span class="der"><div class="m ' + (g ? "" : "ingreso") + '">' + plata(g ? -x.r.amount : x.r.amount, monedaRec(x.r), !g) + '</div><div class="muy-chico">' + fechaCorta(x.f) + "</div></span></div>";
    }).join("") + "</div>";
    h += '<button class="btn" id="rEntendido" style="margin-top:16px">Entendido</button>';
    if (!hojaAbierta) abrirHoja(h, function (hoja) { hoja.querySelector("#rEntendido").onclick = function () { cerrarHoja(); }; });
    var partes = [];
    var ing = hechos.filter(function (x) { return x.r.type === "INCOME"; }).length, gas = hechos.length - ing;
    if (ing) partes.push(ing === 1 ? "Se cargó 1 ingreso." : "Se cargaron " + ing + " ingresos.");
    if (gas) partes.push(gas === 1 ? "Se cargó 1 gasto." : "Se cargaron " + gas + " gastos.");
    if (fallas.length) partes.push(fallas.length === 1 ? "1 gasto no se pudo cargar por falta de fondos." : fallas.length + " gastos no se pudieron cargar por falta de fondos.");
    recs.forEach(function (x) { partes.push(x.r.name + ": " + plata(x.r.amount, monedaRec(x.r)) + " " + cuandoVence(x.f) + "."); });
    notificar(fallas.length ? "Gastos sin cargar" : hechos.length ? "Recurrentes cargados" : "Recordatorio", partes.join(" "));
  }
  /** Notificación del sistema, si el usuario la permitió (se pide al guardar el primer recurrente). */
  function notificar(titulo, texto) {
    if (!("Notification" in window) || Notification.permission !== "granted") return;
    var opc = { body: texto, icon: "icon-192.png", tag: "recurrentes" };
    if (navigator.serviceWorker && navigator.serviceWorker.controller) navigator.serviceWorker.ready.then(function (r) { r.showNotification(titulo, opc); }).catch(function () {});
    else try { new Notification(titulo, opc); } catch (e) {}
  }

  /** Sección "Recurrentes" del inicio. */
  function seccionRecurrentes() {
    var l = data.recurrentes.filter(function (r) { return cuentaEnFiltro(r.accountId); });
    var h = '<div class="entre"><h2>Recurrentes</h2><button class="link" data-acc="recurrente">+ Nuevo</button></div>';
    if (!l.length) return h + '<div class="chico" style="margin:-4px 0 8px">Programá gastos o ingresos que se repiten cada mes (alquiler, sueldo) y se cargan solos.</div>';
    l = l.map(function (r) { return { r: r, p: r.falta || proximaRec(r) || "9999" }; }).sort(function (a, b) { return a.p < b.p ? -1 : a.p > b.p ? 1 : 0; });
    return h + '<div class="lista">' + l.map(function (x) {
      var r = x.r, g = r.type === "EXPENSE", a = cuenta(r.accountId);
      return '<button class="mov" data-acc="recurrente" data-id="' + esc(r.id) + '">' + iconoCat(r.category) +
        '<span class="txt"><div class="nom">' + esc(r.name) + '</div><div class="sub"' + (r.falta ? ' style="color:var(--expense)"' : "") + ">" +
        (r.falta ? "Sin fondos, " + fechaCorta(r.falta) : x.p !== "9999" ? (g ? "Se debita " : "Entra ") + cuandoVence(x.p) + ", " + fechaCorta(x.p) : "") + "</div></span>" +
        '<span class="der"><div class="m ' + (g ? "" : "ingreso") + '">' + plata(g ? -r.amount : r.amount, monedaRec(r), !g) + "</div>" +
        '<div class="muy-chico">' + textoRegla(r, true) + " · " + horaRec(r) + (data.accounts.length > 1 && a ? " · " + esc(a.name) : "") + "</div></span></button>";
    }).join("") + "</div>";
  }

  function saludo() { var h = new Date().getHours(); return h >= 5 && h <= 11 ? "Buen día" : h >= 12 && h <= 19 ? "Buenas tardes" : "Buenas noches"; }

  /** Moneda elegida para el panel principal (botón $ / US$). */
  function monedaPanel() { return data.heroCurrency === "USD" ? "USD" : "ARS"; }
  /** Total del mes en la moneda del panel: lo que está en esa moneda va tal cual; lo otro se convierte con el dólar
   *  de hoy, igual que el patrimonio (US$ 50 son siempre US$ 50; en pesos valen según el dólar, y al revés). */
  function totalMesEn(tipo, mes, moneda) {
    var s = 0;
    data.transactions.forEach(function (t) {
      if (t.type !== tipo || mesDe(t.date) !== mes || !enFiltro(t)) return;
      var mt = monedaTx(t);
      if (mt === moneda) s += t.amount;
      else s += convertir(t.amount, mt, moneda);
    });
    return s;
  }

  /**
   * Lo invertido en el mes (neto), para "Este mes" en Todas las cuentas: lo que pasó a Inversiones (compras de dólares
   * mandadas ahí, ventas con los pesos ahí y aportes) menos lo que salió (ventas desde Inversiones a una cuenta y retiros).
   * En $ cuenta los pesos de cada operación; en US$, sus dólares. Los aportes y retiros (en pesos) se convierten al dólar de hoy.
   */
  function invertidoMes(mes, moneda) {
    var s = 0;
    (data.exchanges || []).forEach(function (x) {
      if (mesDe(x.date) !== mes) return;
      var entra = x.toId === INV && x.fromId !== INV, sale = x.fromId === INV && x.toId !== INV;
      if (entra || sale) s += (entra ? 1 : -1) * (moneda === "USD" ? x.usd : x.pesos);
    });
    (data.investments || []).forEach(function (f) { if (mesDe(f.date) === mes) s += (f.kind === "APORTE" ? 1 : -1) * convertir(f.amount, f.currency || "ARS", moneda); });
    return s;
  }

  function textoDolar() {
    var t = "dólar " + (data.usdAuto ? nombreDolarMin(data.usdAuto) + " " : "") + "$" + montoTexto(data.usdRate);
    return t;
  }

  function vistaInicio() {
    var d = new Date();
    var fecha = DIAS[d.getDay()].charAt(0).toUpperCase() + DIAS[d.getDay()].slice(1) + " " + d.getDate() + " de " + MESES[d.getMonth()];
    // Lo que hay de verdad en cada moneda: las cuentas en dólares son dólares reales y no cambian con el dólar
    // del día; solo se convierte la otra moneda para sumarla.
    // Con una cuenta elegida (botón de arriba a la derecha), el panel, "Este mes" y los últimos movimientos son de esa cuenta.
    if (act.cuenta !== "TODO" && act.cuenta !== "SIN_EXCL" && !cuenta(act.cuenta)) act.cuenta = "TODO";
    var actual = cuentaActual();
    var pesos = 0, dolares = 0;
    if (actual) {
      if (esMixta(actual)) { pesos = actual.balance; dolares = actual.balanceUsd || 0; } else if (actual.currency === "USD") dolares = actual.balance; else pesos = actual.balance;
    } else { var ten = tenencias(act.cuenta !== "TODO"); pesos = ten.pesos; dolares = ten.dolares; var enInv = act.cuenta === "TODO" ? ten.inv : null; }
    var mon = monedaPanel();
    var total = mon === "USD" ? dolares + pesos / data.usdRate : pesos + dolares * data.usdRate;
    // Mes de la tarjeta "Este mes": se puede mover con ‹ › (pedido del usuario, 11/12/2026); arranca en el actual.
    if (!act.mesInicio || act.mesInicio > mesActual()) act.mesInicio = mesActual();
    var mes = act.mesInicio, esteMes = mes === mesActual();
    // En Todas las cuentas, Invertido (aportes menos retiros del mes) se ve siempre, aunque sea $0 (pedido del usuario).
    var verInv = act.cuenta === "TODO";
    var ing = totalMesEn("INCOME", mes, mon), gas = totalMesEn("EXPENSE", mes, mon), inv = act.cuenta === "TODO" ? invertidoMes(mes, mon) : 0;
    // Reparto del ingreso (pedido del usuario, 11/12/2026): qué parte fue a gastos y qué parte a Inversiones. Si en el mes
    // se sacó más de Inversiones de lo que se puso, eso cuenta como ingreso (no como porcentaje negativo).
    var invMas = Math.max(0, inv), base = ing + Math.max(0, -inv);
    var partes = [["Gastos", gas, "var(--warning)"], ["Inversiones", invMas, "var(--primary)"]].filter(function (p) { return p[1] > 0.005; })
      .map(function (p) { var pc = base > 0.005 ? p[1] / base * 100 : 100; return [p[0], 0, p[2], pc]; });
    // Ancho de cada parte en la barra: su porcentaje, achicado en proporción si entre las dos pasan del 100 %.
    var suma = partes.reduce(function (t, p) { return t + p[3]; }, 0), esc100 = suma > 100 ? 100 / suma : 1;
    partes.forEach(function (p) { p[1] = p[3] * esc100; });
    // Lo que queda sin gastar ni invertir: la parte gris, con su nombre (pedido del usuario).
    var resta = base - gas - invMas, restaPct = base > 0.005 && resta > 0.005 ? resta / base * 100 : 0;
    var leyenda = partes.concat(restaPct > 0 ? [["Restante", restaPct, "var(--outline)", restaPct]] : []);
    var hayMes = data.transactions.some(function (t) { return mesDe(t.date) === mes && enFiltro(t); });
    // Fecha y saludo a la izquierda; ayuda y cuenta actual arriba a la derecha, en la misma fila. Para que el nombre
    // de la cuenta entre en un celular, la derecha puede ocupar hasta el 60 % y el nombre pasa a dos renglones.
    var h = '<div class="cabecera"><div class="saludo"><div class="fecha">' + fecha + "</div><h1>" + saludo() + "</h1></div>" +
      '<div class="arriba"><button class="btnAyuda" data-acc="ayuda" aria-label="Ayuda">?</button>' +
      '<button class="cuentaChip" data-acc="cuentas" aria-label="Cuenta: ' + esc(nombreCuentaActual()) + '. Tocá para cambiarla">' +
      '<span class="nomCuenta">' + esc(cortarNombre(nombreCuentaActual(), 12)) + "</span>" +
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.41 8.59 12 13.17l4.59-4.58L18 10l-6 6-6-6z"/></svg></button></div></div>';
    h += '<div class="hero"><div class="entre"><span style="opacity:.85;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + (actual ? "Saldo de la cuenta" : "Patrimonio total") + '</span><span class="fila" style="gap:8px">' +
      '<span class="moneda"><button data-acc="moneda" data-m="ARS" class="' + (mon === "ARS" ? "sel" : "") + '">$</button><button data-acc="moneda" data-m="USD" class="' + (mon === "USD" ? "sel" : "") + '">US$</button></span>' +
      '<button class="ojo" data-acc="privacidad">' + (data.privacy ? ICON.ojoNo : ICON.ojo) + "</button></span></div>" +
      // Total en la moneda elegida con $ / US$ (lo de la otra moneda se convierte al dólar elegido).
      // Debajo, lo que tenés de verdad en cada moneda: eso no cambia con el dólar.
      '<div class="monto">' + plata(total, mon) + "</div>" +
      (pesos && dolares ? '<div class="tenes"><span>' + plata(pesos) + "</span><span>" + plata(dolares, "USD") + "</span></div>" : "") +
      // En "Todas", el patrimonio incluye Inversiones: se aclara cuánto es.
      // En "Todas", se elige si el patrimonio suma Inversiones, y se ve cuánto es.
      (enInv && (enInv.pesos > 0.005 || enInv.dolares > 0.005) ? '<label class="conInv"><input type="checkbox" data-acc="conInv"' + (sumaInversiones() ? " checked" : "") + "><span>Sumar Inversiones: " +
        [enInv.dolares > 0.005 ? plata(enInv.dolares, "USD") : "", enInv.pesos > 0.005 ? plata(enInv.pesos) : ""].filter(Boolean).join(" y ") + "</span></label>" : "") +
      '<div style="opacity:.8;font-size:13px;margin-top:6px">' + (pesos && dolares ? (mon === "USD" ? "Los pesos" : "Los dólares") + " se convierten al " : "") + textoDolar() + "</div>" +
      '<div class="acciones"><button data-acc="nuevo" data-tipo="EXPENSE"><span class="c">' + ICON.gasto + "</span>Gasto</button>" +
      '<button data-acc="nuevo" data-tipo="INCOME"><span class="c">' + ICON.ingreso + "</span>Ingreso</button>" +
      '<button data-acc="divisas"><span class="c">' + ICON.divisas + "</span>Divisas</button>" +
      '<button data-acc="transferir"><span class="c">' + ICON.transferir + "</span>Transferir</button></div></div>" +
      '<button class="masAcciones" data-acc="importarExtracto">' + ICON.importar + "<span>Cargar el resumen del banco (PDF)</span></button>";
    var nomMes = mesNombre(mes); // Siempre con el año (pedido del usuario).
    h += '<div class="tarjeta" style="margin-top:14px"><div class="entre"><b style="font-size:17px">' + (esteMes ? "Este mes" : "Mes") + "</b>" +
      '<span class="mesChico"><button data-acc="inicioMes" data-n="-1" aria-label="Mes anterior">‹</button><span>' + nomMes + '</span><button data-acc="inicioMes" data-n="1" aria-label="Mes siguiente"' + (esteMes ? " disabled" : "") + ">›</button></span></div>" +
      // Con "Invertido" van los tres en una fila (.tres: ícono arriba, más angosto).
      '<div class="dos' + (verInv ? " tres" : "") + '" style="margin-top:12px">' +
      // Cada uno lleva a su lugar (pedido del usuario): Ingresos y Gastos a Actividad con ese tipo, Invertido a Inversiones.
      '<button class="fila" data-acc="irTipo" data-tipo="INCOME"><span class="icono fondo-ingreso">' + ICON.ingreso + '</span><div><div class="chico">Ingresos</div><b>' + plata(ing, mon) + "</b></div></button>" +
      '<button class="fila" data-acc="irTipo" data-tipo="EXPENSE"><span class="icono fondo-gasto">' + ICON.gasto + '</span><div><div class="chico">Gastos</div><b>' + plata(gas, mon) + "</b></div></button>" +
      // En Todas las cuentas, lo que pasó a Inversiones este mes (tercera columna).
      (verInv ? '<button class="fila" data-acc="tab" data-tab="inversiones"><span class="icono" style="background:var(--pcont);color:var(--primary)">' + ICON.inversiones + '</span><div><div class="chico">Invertido</div><b>' + plata(inv, mon) + "</b></div></button>" : "") + "</div>" +
      (hayMes || Math.abs(inv) >= 0.005 ? '<div class="barra reparto">' + leyenda.map(function (p) { return '<div style="width:' + p[1].toFixed(1) + "%;background:" + p[2] + '"></div>'; }).join("") + "</div>" +
        (base > 0.005 ? '<div class="leyendaReparto chico">' + leyenda.map(function (p) { return '<span><span class="punto" style="background:' + p[2] + '"></span>' + p[0] + " " + numero(p[3], 0, false) + "%</span>"; }).join("") + "</div>"
          : '<div class="chico">' + (esteMes ? "Sin ingresos este mes" : "Sin ingresos en " + mesNombre(mes).toLowerCase()) + "</div>") +
        '<div class="entre chico" style="margin-top:6px"><span>' + (resta >= 0 ? "Restante" : "Gastaste e invertiste de más") + '</span><b class="' + (resta >= 0 ? "ingreso" : "gasto") + '">' + plata(resta, mon, true) + "</b></div>"
        : '<div class="chico" style="margin-top:12px">' + (esteMes ? "Todavía no hay movimientos este mes." : "No hay movimientos en " + mesNombre(mes).toLowerCase() + ".") + "</div>") + "</div>";
    // Debajo de "Este mes", los recurrentes y después los últimos movimientos (pedido del usuario, 11/12/2026).
    h += seccionRecurrentes();
    var ult = mezclar(data.transactions.filter(enFiltro).slice(0, 6), (data.exchanges || []).filter(function (x) { return cuentaEnFiltro(x.fromId) || cuentaEnFiltro(x.toId); }).slice(0, 6)).slice(0, 6);
    h += '<div class="entre"><h2>Últimos movimientos</h2>' + (ult.length ? '<button class="link" data-acc="tab" data-tab="actividad">Ver todos</button>' : "") + "</div>";
    h += '<div class="lista">' + (ult.length ? ult.map(function (e) { return fila(e, true); }).join("") : '<div class="vacio">Todavía no cargaste movimientos.<br>Tocá <b>Gasto</b>, <b>Ingreso</b> o <b>Importar</b> para empezar.</div>') + "</div>";
    return h;
  }

  function dona(partes, total) {
    if (!(total > 0)) return '<svg viewBox="0 0 42 42"><circle cx="21" cy="21" r="15.9" fill="none" stroke="var(--variant)" stroke-width="6"/></svg>';
    var s = '<svg viewBox="0 0 42 42"><circle cx="21" cy="21" r="15.9" fill="none" stroke="var(--variant)" stroke-width="6"/>';
    var acum = 0;
    partes.forEach(function (p) {
      var frac = p[1] / total * 100;
      s += '<circle cx="21" cy="21" r="15.9" fill="none" stroke="' + colorCat(p[0]) + '" stroke-width="6" stroke-dasharray="' + frac.toFixed(3) + " " + (100 - frac).toFixed(3) + '" stroke-dashoffset="' + (25 - acum).toFixed(3) + '"/>';
      acum += frac;
    });
    return s + "</svg>";
  }

  /** Movimientos y operaciones de divisas juntos, del más nuevo al más viejo. */
  function mezclar(txs, cambios) {
    return txs.map(function (t) { return { date: t.date, orden: momento(t.id), t: t }; })
      .concat(cambios.map(function (x) { return { date: x.date, orden: momento(x.id), fx: x }; }))
      .sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : b.orden - a.orden; });
  }
  function nMovs(n) { return n + (n === 1 ? " movimiento" : " movimientos"); }
  function fila(e, mostrarFecha) { return e.fx ? filaCambio(e.fx, mostrarFecha) : filaMov(e.t, mostrarFecha); }
  function movsActividad() {
    var q = normalizar(act.buscar.trim());
    var txs = data.transactions.filter(function (t) {
      if (t.type !== act.tipo || !enFiltro(t)) return false;
      if (q) return normalizar((t.name || "") + " " + t.category + " " + (t.comment || "")).indexOf(q) >= 0;
      return mesDe(t.date) === act.mes;
    });
    // Las compras/ventas de dólares se ven en la lista (no suman a gastos ni a ingresos).
    var cambios = (data.exchanges || []).filter(function (x) {
      if (!cuentaEnFiltro(x.fromId) && !cuentaEnFiltro(x.toId)) return false;
      if (q) return normalizar((x.type === "COMPRA" ? "compra de dolares" : "venta de dolares") + " divisas " + nombreLado(x.fromId) + " " + nombreLado(x.toId)).indexOf(q) >= 0;
      return mesDe(x.date) === act.mes;
    });
    return mezclar(txs, cambios);
  }
  function listaActividad() {
    var lista = movsActividad();
    if (act.agrupar && lista.length) {
      var txs = lista.filter(function (e) { return e.t; }).map(function (e) { return e.t; });
      var fx = lista.filter(function (e) { return e.fx; });
      return listaAgrupada(txs) + (fx.length ? '<div class="dia">Compras y ventas de dólares</div><div class="lista">' + fx.map(function (e) { return fila(e, true); }).join("") + "</div>" : "");
    }
    if (!lista.length) return '<div class="lista"><div class="vacio">' + (act.buscar ? "No hay movimientos que coincidan." : "No hay " + (act.tipo === "EXPENSE" ? "gastos" : "ingresos") + " en " + mesNombre(act.mes).toLowerCase() + ".") + "</div></div>";
    var h = "", dia = null, abierto = false;
    lista.slice(0, act.ver).forEach(function (e) {
      if (e.date !== dia) {
        if (abierto) h += "</div>";
        dia = e.date;
        h += '<div class="dia">' + diaTitulo(e.date) + '</div><div class="lista">';
        abierto = true;
      }
      h += fila(e, false);
    });
    if (abierto) h += "</div>";
    if (lista.length > act.ver) h += '<button class="mas" data-acc="verMas">Ver más (' + (lista.length - act.ver) + ")</button>";
    return h;
  }
  function vistaActividad() {
    if (act.cuenta !== "TODO" && act.cuenta !== "SIN_EXCL" && !cuenta(act.cuenta)) act.cuenta = "TODO";
    var h = "<h1>Actividad</h1>";
    h += '<div class="segmento"><button data-acc="actVista" data-v="movs" class="' + (act.vista === "movs" ? "sel" : "") + '">Movimientos</button><button data-acc="actVista" data-v="informes" class="' + (act.vista === "informes" ? "sel" : "") + '">Informes</button></div>';
    h += '<div class="mes" style="margin-top:12px"><button data-acc="actMes" data-n="-1">‹</button><span>' + mesNombre(act.mes) + '</span><button data-acc="actMes" data-n="1"' + (act.mes >= mesActual() ? " disabled" : "") + ">›</button></div>";
    var hayExcluidas = data.accounts.some(function (a) { return a.exclude; });
    var opciones = [["TODO", "Total"]].concat(hayExcluidas ? [["SIN_EXCL", "Total sin excluidas"]] : []).concat(data.accounts.map(function (a) { return [a.id, a.name]; }));
    h += '<div class="filtroCuentas">' + opciones.map(function (o) {
      return '<button class="chip' + (act.cuenta === o[0] ? " sel" : "") + '" data-acc="actCuenta" data-v="' + esc(o[0]) + '">' + esc(o[1]) + "</button>";
    }).join("") + "</div>";
    return h + (act.vista === "informes" ? cuerpoInformes() : cuerpoMovimientos());
  }

  function cuerpoMovimientos() {
    if (act.tipo === "FX") return cuerpoDivisas();
    var gasto = act.tipo === "EXPENSE";
    var cats = porCategoria(act.tipo, act.mes);
    var total = 0; cats.forEach(function (c) { total += c[1]; });
    var dias = act.mes === mesActual() ? new Date().getDate() : diasDelMes(act.mes);
    var h = segTipo();
    var neto = totalMes("INCOME", act.mes) - totalMes("EXPENSE", act.mes);
    h += '<div class="tarjeta" style="margin-top:12px"><div class="entre"><div><div class="chico">' + (gasto ? "Gastado" : "Cobrado") + '</div><div style="font-size:28px;font-weight:800;letter-spacing:-.5px">' + plata(total) + "</div></div>" +
      (gasto ? '<div style="text-align:right"><div class="chico">Promedio diario</div><b>' + plata(total / Math.max(1, dias)) + "</b></div></div>"
        : '<div style="text-align:right"><div class="chico">Neto del mes</div><b class="' + (neto >= 0 ? "ingreso" : "gasto") + '">' + plata(neto, "ARS", true) + "</b></div></div>") +
      '<div class="dona">' + dona(cats, total) + "<div style=\"flex:1;min-width:0\">" +
      (cats.length ? cats.slice(0, 5).map(function (c) {
        return '<div class="entre" style="padding:4px 0"><span class="fila" style="gap:8px;min-width:0"><span class="punto" style="background:' + colorCat(c[0]) + '"></span><span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + esc(c[0]) + '</span></span><b class="chico" style="color:var(--fg)">' + numero(c[1] / total * 100, 0, false) + "%</b></div>";
      }).join("") : '<div class="chico">Sin movimientos en este período.</div>') + "</div></div></div>";
    // Habituales (gastos) o recurrentes (ingresos): tocá uno para cargarlo de nuevo.
    var hab = habituales(act.tipo);
    if (hab.length) {
      h += '<div class="entre" style="margin:16px 4px 8px"><b>' + (gasto ? "Habituales" : "Recurrentes") + '</b><span class="muy-chico">Tocá para repetir</span></div><div class="cuentas">' + hab.map(function (t) {
        return '<button class="cuenta habitual" data-acc="habitual" data-id="' + esc(t.id) + '"><span class="fila" style="gap:10px">' + iconoCat(t.category, 34) + '<span style="min-width:0"><div class="negrita" style="font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + esc(t.name) + '</div><div class="muy-chico">' + plata(t.amount, monedaTx(t)) + "</div></span></span></button>";
      }).join("") + "</div>";
    }
    h += '<div style="margin-top:14px"><input id="buscar" class="buscar" type="search" placeholder="Buscar comercio, concepto o categoría" value="' + esc(act.buscar) + '" autocomplete="off"></div>';
    h += '<div class="segmento chicoSeg" style="margin-top:10px"><button data-acc="actAgrupar" data-v="0" class="' + (act.agrupar ? "" : "sel") + '">Por fecha</button><button data-acc="actAgrupar" data-v="1" class="' + (act.agrupar ? "sel" : "") + '">Agrupados</button></div>';
    h += '<div id="listaAct">' + listaActividad() + "</div>";
    h += '<button class="fab" data-acc="nuevo" data-tipo="' + act.tipo + '">' + ICON.mas + (gasto ? "Nuevo gasto" : "Nuevo ingreso") + "</button>";
    return h;
  }

  function segTipo() {
    return '<div class="segmento chicoSeg" style="margin-top:12px">' + [["EXPENSE", "Gastos"], ["INCOME", "Ingresos"], ["FX", "Divisas"]].map(function (o) {
      return '<button data-acc="actTipo" data-tipo="' + o[0] + '" class="' + (act.tipo === o[0] ? "sel" : "") + '">' + o[1] + "</button>";
    }).join("") + "</div>";
  }

  function cuerpoDivisas() {
    var lista = (data.exchanges || []).filter(function (x) { return mesDe(x.date) === act.mes && (cuentaEnFiltro(x.fromId) || cuentaEnFiltro(x.toId)); });
    var comprados = 0, vendidos = 0, pagado = 0, cobrado = 0;
    lista.forEach(function (x) { if (x.type === "COMPRA") { comprados += x.usd; pagado += x.pesos; } else { vendidos += x.usd; cobrado += x.pesos; } });
    var h = segTipo();
    h += '<div class="dos" style="margin-top:12px"><div class="tarjeta kpi"><div class="chico">Compraste</div><div class="valor ingreso">' + plata(comprados, "USD") + '</div><div class="muy-chico">' +
      (comprados ? "pagaste " + plata(pagado) + " · promedio $" + montoTexto(pagado / comprados) : "—") + "</div></div>" +
      '<div class="tarjeta kpi"><div class="chico">Vendiste</div><div class="valor gasto">' + plata(vendidos, "USD") + '</div><div class="muy-chico">' +
      (vendidos ? "cobraste " + plata(cobrado) + " · promedio $" + montoTexto(cobrado / vendidos) : "—") + "</div></div></div>";
    h += '<div class="lista" style="margin-top:14px">' + (lista.length ? lista.map(filaCambio).join("") : '<div class="vacio">No compraste ni vendiste dólares en ' + mesNombre(act.mes).toLowerCase() + ".</div>") + "</div>";
    h += '<button class="fab" data-acc="divisas">' + ICON.divisas + "Comprar o vender</button>";
    return h;
  }

  function cuerpoInformes() {
    var mes = act.mes, ant = mesMover(mes, -1), real = act.real;
    var ing = totalMes("INCOME", mes, real), gas = totalMes("EXPENSE", mes, real), gasAnt = totalMes("EXPENSE", ant, real);
    var nIng = data.transactions.filter(function (t) { return t.type === "INCOME" && mesDe(t.date) === mes && enFiltro(t); }).length;
    var cats = porCategoria("EXPENSE", mes, real);
    var ahorro = ing - gas;
    // Nominal o en pesos de hoy (cada monto ajustado por inflación), como en Android.
    var h = '<div class="segmento chicoSeg" style="margin-top:12px"><button data-acc="actReal" data-v="0" class="' + (real ? "" : "sel") + '">Nominal</button><button data-acc="actReal" data-v="1" class="' + (real ? "sel" : "") + '">Pesos de hoy</button></div>' +
      (real ? '<div class="muy-chico" style="margin:6px 4px 0">Cada monto ajustado por inflación (IPC) a pesos de ' + mesLargo(mesValuacion()) + ".</div>" : "");
    h += '<div class="dos" style="margin-top:12px">' +
      '<div class="tarjeta kpi"><div class="chico"><span class="punto" style="background:var(--info)"></span> Ingresos</div><div class="valor">' + plata(ing) + '</div><div class="muy-chico">' + nMovs(nIng) + "</div></div>" +
      '<div class="tarjeta kpi"><div class="chico"><span class="punto" style="background:var(--expense)"></span> Gastos</div><div class="valor">' + plata(gas) + '</div><div class="muy-chico">' +
      (gasAnt > 0 ? (gas >= gasAnt ? "+" : "") + numero((gas - gasAnt) / gasAnt * 100, 1, false) + "% vs mes anterior" : "sin mes anterior") + "</div></div>" +
      '<div class="tarjeta kpi"><div class="chico"><span class="punto" style="background:var(--income)"></span> Ahorro</div><div class="valor ' + (ahorro >= 0 ? "ingreso" : "gasto") + '">' + plata(ahorro, "ARS", true) + '</div><div class="muy-chico">' +
      (ing > 0 ? numero(ahorro / ing * 100, 1, false) + "% del ingreso" : "—") + "</div></div>" +
      '<div class="tarjeta kpi"><div class="chico"><span class="punto" style="background:var(--warning)"></span> Mayor rubro</div><div class="valor">' + (cats.length ? esc(cats[0][0]) : "—") + '</div><div class="muy-chico">' + (cats.length ? plata(cats[0][1]) : "") + "</div></div></div>";
    // Inflación del mes elegido, con acceso a la calculadora y los simuladores.
    var im = ipcMes(mes);
    h += '<button class="masAcciones" data-acc="inflacion" style="margin-top:14px"><span class="icono fondo-gasto" style="width:38px;height:38px">' + ICON.gasto + '</span><span style="flex:1"><div style="color:var(--fg)">Inflación de ' + mesLargo(mes) + ": " + (im && im.tasa != null ? pct(im.tasa * 100) : "sin dato") + "</div>" +
      '<div class="muy-chico" style="font-weight:400">' + (im && im.fuente === "PROYECCION" ? "Proyección REM" : im && im.fuente === "CARGADO" ? "Dato cargado por vos" : "INDEC") + " · calculadora y simuladores</div></span><span>›</span></button>";
    h += barrasCategoria("Gastos por categoría", cats, "Sin gastos en este mes.");
    h += barrasCategoria("Ingresos por categoría", porCategoria("INCOME", mes, real), "Sin ingresos en este mes.");
    h += seccionAhorro(mes);
    // Últimos 6 meses: tocar un mes lo elige (como en Android). Si el mes elegido es viejo, termina en ese mes.
    var fin6 = mesesEntre(mes, mesActual()) > 5 ? mes : mesActual();
    var seis = [], max = 0;
    for (var i = 5; i >= 0; i--) {
      var m = mesMover(fin6, -i), a = totalMes("INCOME", m, real), g = totalMes("EXPENSE", m, real);
      seis.push([m, a, g]); max = Math.max(max, a, g);
    }
    var selx = seis.filter(function (x) { return x[0] === mes; })[0];
    h += '<h2>Últimos 6 meses</h2><div class="tarjeta"><div class="fila chico"><span class="punto" style="background:var(--info)"></span>Ingresos <span class="punto" style="background:var(--expense);margin-left:10px"></span>Gastos</div><div class="meses">' +
      seis.map(function (x) {
        return '<button class="col' + (x[0] === mes ? " mesSel" : "") + '" data-acc="actMesIr" data-m="' + x[0] + '"><div class="barras"><div style="height:' + (max ? x[1] / max * 120 : 0).toFixed(0) + 'px;background:var(--info)"></div><div style="height:' + (max ? x[2] / max * 120 : 0).toFixed(0) + 'px;background:var(--expense)"></div></div><span class="muy-chico"' + (x[0] === mes ? ' style="color:var(--fg);font-weight:700"' : "") + ">" + MESES_C[+x[0].slice(5, 7) - 1] + "</span></button>";
      }).join("") + "</div>" +
      (selx ? '<div class="muy-chico" style="margin-top:8px">' + mesNombre(mes) + ": ingresos " + plata(selx[1]) + " · gastos " + plata(selx[2]) + "</div>" : "") +
      '<div class="muy-chico">Tocá un mes para ver su informe.</div></div>';
    h += tarjetaIngresoReal();
    // Gastos más grandes y dónde gastás seguido (del mes elegido).
    var gastosMes = data.transactions.filter(function (t) { return t.type === "EXPENSE" && mesDe(t.date) === mes && enFiltro(t); });
    if (gastosMes.length) {
      h += '<h2>Gastos más grandes</h2><div class="lista">' + gastosMes.slice().sort(function (a, b) { return pesosDe(b, real) - pesosDe(a, real); }).slice(0, 5).map(function (t) {
        return '<button class="mov" data-acc="detalle" data-id="' + esc(t.id) + '">' + iconoCat(t.category) + '<span class="txt"><div class="nom">' + esc(t.name) + '</div><div class="sub">' + fechaCorta(t.date) + " · " + esc(t.category) + '</div></span><span class="der"><div class="m">' + plata(pesosDe(t, real)) + "</div></span></button>";
      }).join("") + "</div>";
      var g2 = {};
      gastosMes.forEach(function (t) { var k = claveGrupo(t); (g2[k] = g2[k] || []).push(t); });
      var seguido = Object.keys(g2).map(function (k) { return g2[k]; }).filter(function (l) { return l.length > 1; })
        .map(function (l) { return { l: l, suma: l.reduce(function (s, t) { return s + pesosDe(t, real); }, 0) }; })
        .sort(function (a, b) { return b.suma - a.suma; }).slice(0, 5);
      if (seguido.length) {
        h += '<h2>Dónde gastás seguido</h2><div class="lista">' + seguido.map(function (x) {
          var u = x.l[0];
          return '<div class="mov">' + iconoCat(u.category) + '<span class="txt"><div class="nom">' + esc(u.name) + '</div><div class="sub">' + x.l.length + " veces · " + esc(u.category) + '</div></span><span class="der"><div class="m">' + plata(x.suma) + "</div></span></div>";
        }).join("") + "</div>";
      }
    }
    h += '<button class="btn suave" data-acc="compartir" style="margin-top:18px">Compartir informe de ' + mesNombre(mes) + "</button>";
    return h;
  }

  /** Barras horizontales por categoría, con el porcentaje de cada una. */
  function barrasCategoria(titulo, cats, vacio) {
    var total = cats.reduce(function (s, c) { return s + c[1]; }, 0);
    return "<h2>" + titulo + '</h2><div class="tarjeta">' + (cats.length ? cats.map(function (c) {
      return '<div class="cat"><div class="entre"><span class="fila" style="gap:8px"><span class="punto" style="background:' + colorCat(c[0]) + '"></span>' + esc(c[0]) + '</span><span><b>' + plata(c[1]) + '</b> <span class="muy-chico">' + numero(c[1] / total * 100, 0, false) + '%</span></span></div><div class="b"><div style="width:' + (c[1] / cats[0][1] * 100).toFixed(1) + "%;background:" + colorCat(c[0]) + '"></div></div></div>';
    }).join("") : '<div class="chico">' + vacio + "</div>") + "</div>";
  }

  /** "¿Tu ingreso le ganó a la inflación?": el ingreso de cada mes en pesos de hoy contra el de un mes base. */
  function tarjetaIngresoReal() {
    var meses = [];
    for (var i = 11; i >= 0; i--) meses.push(mesMover(mesActual(), -i));
    var realIng = {};
    meses.forEach(function (m) { realIng[m] = totalMes("INCOME", m, true); });
    var con = meses.filter(function (m) { return realIng[m] > 0; });
    var h = '<h2>¿Tu ingreso le ganó a la inflación?</h2><div class="tarjeta">';
    if (!con.length) return h + '<div class="chico">Cuando cargues ingresos de distintos meses vas a ver acá si tu ingreso ganó o perdió poder de compra.</div></div>';
    var base = con.indexOf(act.baseIng) >= 0 ? act.baseIng : con[0], ult = con[con.length - 1];
    var vari = realIng[ult] / realIng[base] - 1;
    h += '<div class="negrita ' + (ult === base ? "" : vari >= 0 ? "ingreso" : "gasto") + '" style="font-size:15px">' +
      (ult === base ? "El último mes con ingresos es el mes base. Elegí un mes anterior para comparar." :
        "En " + mesLargo(ult) + " tu ingreso " + (vari < 0 ? "perdió" : "ganó") + " " + pct(Math.abs(vari) * 100) + " de poder de compra respecto a " + mesLargo(base) + ".") + "</div>";
    h += '<div class="muy-chico" style="margin:12px 0 6px">Mes base</div><div class="chips">' + con.map(function (m) {
      return '<button class="chip' + (m === base ? " sel" : "") + '" data-acc="baseIng" data-m="' + m + '">' + mesCorto(m) + " " + m.slice(2, 4) + "</button>";
    }).join("") + "</div>";
    h += '<div class="entre muy-chico" style="margin-top:12px"><span style="flex:1">Mes</span><span style="flex:1.2;text-align:right">En pesos de hoy</span><span style="flex:.8;text-align:right">vs base</span></div>';
    h += con.slice().reverse().map(function (m) {
      var v = realIng[m] / realIng[base] - 1;
      return '<div class="entre" style="padding:6px 0"><span style="flex:1"><div class="' + (m === base ? "negrita" : "") + '" style="font-size:14px">' + mesNombre(m) + '</div><div class="muy-chico">Nominal ' + plata(totalMes("INCOME", m)) + "</div></span>" +
        '<b style="flex:1.2;text-align:right;font-size:14px">' + plata(realIng[m]) + '</b><b style="flex:.8;text-align:right;font-size:14px" class="' + (m === base ? "" : v >= 0 ? "ingreso" : "gasto") + '">' + (m === base ? '<span class="muy-chico">base</span>' : pct(v * 100, 1, true)) + "</b></div>";
    }).join("") + "</div>";
    return h;
  }

  /** Movimientos que cambian tus dólares: en US$ y en una cuenta en dólares (un gasto en US$ pagado con pesos no los toca). */
  function esDeDolares(t) { var a = cuenta(t.accountId); return monedaTx(t) === "USD" && a && (a.currency === "USD" || esMixta(a)); }
  /** Dólares que tenés según esos movimientos, con el costo promedio (lo que pagaste por cada uno). */
  /** Movimientos de dólares (ingresos/gastos en US$ en cuentas con dólares y compras/ventas de divisas), por fecha. */
  function eventosDolares(fecha) {
    var ev = data.transactions.filter(function (t) { return esDeDolares(t) && t.date <= fecha && enFiltro(t); })
      .map(function (t) { return { fecha: t.date, orden: momento(t.id), entra: t.type === "INCOME", usd: t.amount, cotiz: cotizTx(t) }; });
    (data.exchanges || []).forEach(function (x) {
      // Una compra suma dólares a la cuenta que los recibe; una venta los saca de la que los entrega.
      if (x.date <= fecha && cuentaEnFiltro(x.type === "COMPRA" ? x.toId : x.fromId)) ev.push({ fecha: x.date, orden: momento(x.id), entra: x.type === "COMPRA", usd: x.usd, cotiz: x.rate });
    });
    // Por fecha y, el mismo día, en el orden en que se cargaron (el id lleva la hora de carga).
    return ev.sort(function (a, b) { return a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : a.orden - b.orden; });
  }
  function momento(id) { var n = parseInt(String(id).split("_")[1], 10); return isNaN(n) ? 0 : n; }
  /** Dólares que tenés y lo que te costaron (costo promedio: al vender, sale la parte proporcional del costo). */
  function dolaresHasta(fecha) {
    var h = 0, costo = 0;
    eventosDolares(fecha).forEach(function (e) {
      if (e.entra) { h += e.usd; costo += e.usd * e.cotiz; }
      else if (h > 0) { var sale = Math.min(e.usd, h); costo -= costo / h * sale; h -= sale; }
    });
    return { dolares: h, costo: costo };
  }

  function seccionAhorro(mes) {
    var fin = mes + "-" + String(diasDelMes(mes)).padStart(2, "0");
    var ing = 0, gas = 0;
    data.transactions.forEach(function (t) { if (t.date <= fin && enFiltro(t)) { if (t.type === "INCOME") ing += montoPesos(t); else gas += montoPesos(t); } });
    var acum = ing - gas;
    var h = '<h2>Ahorro y dólares</h2><div class="tarjeta"><div class="chico">Ahorro acumulado (ingresos menos gastos, hasta ' + mesNombre(mes).toLowerCase() + ")</div>" +
      '<div class="kpi"><div class="valor ' + (acum >= 0 ? "ingreso" : "gasto") + '">' + plata(acum, "ARS", true) + '</div></div><div class="muy-chico">≈ ' + plata(acum / data.usdRate, "USD", true) + " al dólar de hoy</div>";
    // Ahorro de cada mes (últimos 6): positivo verde, negativo rojo.
    var meses = [], maxAbs = 1;
    for (var i = 5; i >= 0; i--) {
      var m = mesMover(mes, -i), v = totalMes("INCOME", m) - totalMes("EXPENSE", m);
      meses.push([m, v]); maxAbs = Math.max(maxAbs, Math.abs(v));
    }
    h += '<div class="chico" style="margin-top:14px">Ahorro de cada mes</div><div class="ahorroMeses">' + meses.map(function (x) {
      var alto = Math.round(Math.abs(x[1]) / maxAbs * 54);
      return '<div class="col"><div class="mitad">' + (x[1] > 0 ? '<div style="height:' + alto + 'px;background:var(--income)"></div>' : "") + '</div><div class="mitad abajo">' +
        (x[1] < 0 ? '<div style="height:' + alto + 'px;background:var(--expense)"></div>' : "") + '</div><span class="muy-chico">' + MESES_C[+x[0].slice(5, 7) - 1] + "</span></div>";
    }).join("") + "</div></div>";

    var d = dolaresHasta(hoy());
    h += '<div class="tarjeta" style="margin-top:12px">';
    if (d.dolares < 0.005) {
      h += '<b>Tus dólares</b><div class="chico" style="margin-top:6px">Todavía no cargaste dólares. Usá el botón <b>Divisas</b> para registrar una compra de dólares (o cargá un ingreso en <b>US$</b> en una cuenta en dólares): se guarda el dólar de ese día y acá vas a ver si ganás o perdés.</div></div>';
      return h;
    }
    var casa = data.usdAuto || "oficial";
    var valor = d.dolares * data.usdRate, gan = valor - d.costo, pct = d.costo > 0 ? gan / d.costo * 100 : 0;
    var gana = gan >= 0;
    h += '<div class="entre"><b>Tus dólares</b><span class="etiqueta" style="' + (gana ? "background:rgba(21,128,61,.14);color:var(--income)" : "background:rgba(220,38,38,.14);color:var(--expense)") + '">' + (Math.abs(gan) < 1 ? "Sin cambios" : gana ? "Estás ganando" : "Estás perdiendo") + "</span></div>" +
      '<div class="kpi"><div class="valor">' + plata(d.dolares, "USD") + "</div></div>" +
      '<div class="clave"><span>Pagaste en promedio</span><span>$' + montoTexto(d.costo / d.dolares) + " por dólar</span></div>" +
      '<div class="clave"><span>Te costaron</span><span>' + plata(d.costo) + "</span></div>" +
      '<div class="clave"><span>Hoy valen (dólar ' + nombreDolarMin(casa) + " $" + montoTexto(data.usdRate) + ")</span><span>" + plata(valor) + "</span></div>" +
      '<div class="clave"><span>' + (gana ? "Ganancia" : "Pérdida") + '</span><span class="' + (gana ? "ingreso" : "gasto") + '">' + plata(gan, "ARS", true) + " (" + (pct >= 0 ? "+" : "") + numero(pct, 1, false) + "%)</span></div>" +
      '<div class="chico" style="margin-top:12px">Lo que pagaste y lo que valen, mes a mes</div><div id="graficoDolares" class="chico" style="margin-top:6px">Cargando el gráfico…</div></div>';
    setTimeout(function () { dibujarGraficoDolares(casa); }, 0);
    return h;
  }

  /** Gráfico de líneas: costo de tus dólares vs. su valor a fin de cada mes (con el dólar de ese momento). */
  function dibujarGraficoDolares(casa) {
    serieDolar(casa).then(function (serie) {
      var cont = document.getElementById("graficoDolares");
      if (!cont) return;
      var usd = eventosDolares(hoy()).map(function (e) { return e.fecha; });
      var desde = mesDe(usd[0]), hasta = mesActual(), meses = [];
      for (var m = desde; m <= hasta && meses.length < 24; m = mesMover(m, 1)) meses.push(m);
      if (meses.length > 12) meses = meses.slice(-12);
      var puntos = meses.map(function (m) {
        var fin = m === hasta ? hoy() : m + "-" + String(diasDelMes(m)).padStart(2, "0");
        var d = dolaresHasta(fin);
        var k = m === hasta ? data.usdRate : (cotizEnSerie(serie, fin) || data.usdRate);
        return { m: m, costo: d.costo, valor: d.dolares * k };
      });
      var max = 1;
      puntos.forEach(function (p) { max = Math.max(max, p.costo, p.valor); });
      var W = 320, H = 150, L = 16, Rr = 16, T = 10, B = 22;
      var x = function (i) { return L + (puntos.length === 1 ? (W - L - Rr) / 2 : i * (W - L - Rr) / (puntos.length - 1)); };
      var y = function (v) { return T + (1 - v / max) * (H - T - B); };
      var linea = function (campo) { return puntos.map(function (p, i) { return (i ? "L" : "M") + x(i).toFixed(1) + " " + y(p[campo]).toFixed(1); }).join(" "); };
      var svg = '<svg viewBox="0 0 ' + W + " " + H + '" style="width:100%;height:auto">' +
        [0.25, 0.5, 0.75, 1].map(function (f) { return '<line x1="' + L + '" x2="' + (W - Rr) + '" y1="' + y(max * f).toFixed(1) + '" y2="' + y(max * f).toFixed(1) + '" stroke="var(--line)" stroke-width="1"/>'; }).join("") +
        '<path d="' + linea("costo") + '" fill="none" stroke="var(--muted)" stroke-width="2.5" stroke-dasharray="5 4" stroke-linecap="round"/>' +
        '<path d="' + linea("valor") + '" fill="none" stroke="var(--primary)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>' +
        puntos.map(function (p, i) { return '<circle cx="' + x(i).toFixed(1) + '" cy="' + y(p.valor).toFixed(1) + '" r="3.5" fill="var(--primary)"/>'; }).join("") +
        puntos.map(function (p, i) {
          return (puntos.length <= 6 || i % 2 === puntos.length % 2 || i === puntos.length - 1) ? '<text x="' + x(i).toFixed(1) + '" y="' + (H - 6) + '" text-anchor="middle" font-size="10" fill="var(--muted)">' + MESES_C[+p.m.slice(5, 7) - 1] + "</text>" : "";
        }).join("") + "</svg>";
      cont.innerHTML = svg + '<div class="fila chico" style="gap:6px;margin-top:4px"><span class="punto" style="background:var(--primary)"></span>Lo que valen <span class="punto" style="background:var(--muted);margin-left:10px"></span>Lo que pagaste</div>';
    }).catch(function () {
      var cont = document.getElementById("graficoDolares");
      if (cont) cont.textContent = "No se pudo cargar el historial del dólar (sin conexión).";
    });
  }

  // Todas las cotizaciones del día (compra y venta), para comparar. Se piden como mucho cada 10 minutos.
  var cotizHoyP = null, cotizHoyHora = 0;
  function pintarCotizacionesHoy() {
    if (!cotizHoyP || Date.now() - cotizHoyHora > 10 * 60 * 1000) {
      cotizHoyHora = Date.now();
      cotizHoyP = jsonDe("https://dolarapi.com/v1/dolares").catch(function (e) { cotizHoyP = null; throw e; });
    }
    cotizHoyP.then(function (lista) {
      var cont = document.getElementById("cotizHoy");
      if (!cont) return;
      var orden = ["oficial", "blue", "bolsa", "contadoconliqui", "tarjeta"];
      cont.innerHTML = '<div class="clave muy-chico"><span>Tipo</span><span>Compra · Venta</span></div>' + orden.map(function (casa) {
        var x = lista.filter(function (y) { return y.casa === casa; })[0];
        if (!x) return "";
        return '<div class="clave"><span>' + nombreDolar(casa) + (data.usdAuto === casa ? " ✓" : "") + "</span><span>" + (x.compra ? "$" + montoTexto(x.compra) : "—") + " · $" + montoTexto(x.venta) + "</span></div>";
      }).join("");
    }).catch(function () {
      var cont = document.getElementById("cotizHoy");
      if (cont) cont.textContent = "Sin conexión para ver las cotizaciones.";
    });
  }

  function vistaAjustes() {
    var h = "<h1>Ajustes</h1>";
    h += '<h2>Apariencia</h2><div class="segmento">' + [["SYSTEM", "Sistema"], ["LIGHT", "Claro"], ["DARK", "Oscuro"]].map(function (o) {
      return '<button data-acc="tema" data-modo="' + o[0] + '" class="' + (data.themeMode === o[0] ? "sel" : "") + '">' + o[1] + "</button>";
    }).join("") + "</div>";
    h += '<h2>Color de la app</h2><div class="tarjeta"><div class="paletas">' + ORDEN_PALETAS.map(function (k) {
      var p = PALETAS[k];
      return '<button data-acc="color" data-color="' + k + '" class="' + ((data.colorTheme || "AZUL") === k ? "sel" : "") + '"><span style="background:linear-gradient(135deg,' + p.claro[2] + "," + p.claro[3] + ')"></span>' + p.nombre + "</button>";
    }).join("") + "</div></div>";
    h += '<div class="tarjeta" style="margin-top:14px;padding:4px 18px"><label class="interruptor"><span>Ocultar montos</span><input type="checkbox" data-acc="privacidad"' + (data.privacy ? " checked" : "") + "></label></div>";
    h += '<h2>Dólar</h2><div class="tarjeta"><div class="chico" style="margin-bottom:8px">Cotización para convertir entre pesos y dólares. Se actualiza sola desde DolarApi (precio de venta).</div>' +
      '<div class="chips">' + DOLARES.map(function (o) {
        return '<button class="chip' + ((data.usdAuto || "") === o[0] ? " sel" : "") + '" data-acc="dolarTipo" data-casa="' + o[0] + '">' + o[1] + "</button>";
      }).join("") + "</div>" +
      (data.usdAuto ? '<div class="clave" style="margin-top:12px"><span>Dólar ' + nombreDolarMin(data.usdAuto) + '</span><span>$' + montoTexto(data.usdRate) + "</span></div>" +
        '<div class="muy-chico">' + (data.usdUpdated ? "Actualizado " + fechaLarga(data.usdUpdated.slice(0, 10)) + " " + new Date(data.usdUpdated).toTimeString().slice(0, 5) : "Todavía no se actualizó") + "</div>" +
        '<button class="btn suave" data-acc="dolarAhora">Actualizar ahora</button>'
        : '<label class="campo"><span>Pesos por dólar</span><input id="usd" inputmode="decimal" value="' + esc(plano(data.usdRate)) + '"></label><button class="btn" data-acc="guardarUsd">Guardar cotización</button>') +
      '<div class="chico" style="margin-top:16px;font-weight:600;color:var(--fg)">Cotizaciones de hoy</div><div id="cotizHoy" class="chico" style="margin-top:4px">Cargando…</div></div>';
    setTimeout(pintarCotizacionesHoy, 0);
    h += '<h2>Herramientas</h2><button class="masAcciones" data-acc="inflacion" style="margin-top:0"><span class="icono fondo-gasto" style="width:38px;height:38px">' + ICON.gasto + '</span><span style="flex:1"><div style="color:var(--fg)">Inflación</div><div class="muy-chico" style="font-weight:400">IPC del INDEC, simuladores y carga del dato mensual</div></span><span>›</span></button>';
    h += '<h2>Categorías propias</h2><div class="tarjeta"><div class="chico" style="margin-bottom:8px">Gastos</div><div class="chips">' +
      (data.customExpense.length ? data.customExpense.map(function (c) { return '<span class="chip"><span class="punto" style="background:' + colorCat(c) + '"></span>' + esc(c) + "</span>"; }).join("") : '<span class="chico">Ninguna</span>') +
      '</div><div class="chico" style="margin:14px 0 8px">Ingresos</div><div class="chips">' +
      (data.customIncome.length ? data.customIncome.map(function (c) { return '<span class="chip"><span class="punto" style="background:' + colorCat(c) + '"></span>' + esc(c) + "</span>"; }).join("") : '<span class="chico">Ninguna</span>') +
      '</div><div class="dos" style="margin-top:6px"><button class="btn suave" data-acc="nuevaCat" data-tipo="EXPENSE">+ De gasto</button><button class="btn suave" data-acc="nuevaCat" data-tipo="INCOME">+ De ingreso</button></div></div>';
    var nombres = Object.keys(data.nameMemory).sort();
    h += '<h2>Nombres que cambiaste</h2><div class="tarjeta"><div class="chico">Al importar un extracto, tocá el nombre de un movimiento para cambiarlo (ej: "Transferencia a Juan Pérez" → "Kiosco esquina"). La próxima vez se cambia solo.</div>' +
      (nombres.length ? nombres.map(function (k) {
        return '<div class="clave"><span style="min-width:0"><div style="color:var(--fg);font-weight:600">' + esc(data.nameMemory[k]) + '</div><div class="muy-chico">' + (k.charAt(0) === "E" ? "Gasto" : "Ingreso") + " · banco: " + esc(k.slice(2)) + "</div></span>" +
          '<button class="link" data-acc="borrarNombre" data-k="' + esc(k) + '">Borrar</button></div>';
      }).join("") : '<div class="chico" style="margin-top:8px">Todavía no cambiaste ninguno.</div>') + "</div>";
    h += '<h2>Copia de seguridad</h2><div class="tarjeta"><div class="chico">Guardá un archivo con todos tus datos (para pasarlos a otro teléfono o por si se borra Safari).</div>' +
      '<button class="btn" data-acc="exportar">Guardar copia</button><button class="btn suave" data-acc="cargarCopia">Cargar una copia</button><input id="archivo" type="file" accept="application/json,.json" style="display:none"></div>';
    h += '<h2>Datos</h2><div class="tarjeta"><div class="clave"><span>Cuentas</span><span>' + data.accounts.length + '</span></div><div class="clave"><span>Movimientos</span><span>' + data.transactions.length + '</span></div><div class="clave"><span>Versión</span><span>web ' + esc(VERSION) + "</span></div>" +
      '<button class="btn peligro" data-acc="borrarTodo">Borrar todos los datos</button></div>';
    h += '<p class="muy-chico" style="text-align:center;margin-top:18px">Tus datos quedan solo en este iPhone (en Safari). No se suben a ningún lado.</p>';
    return h;
  }

  // ---------- Cotización del dólar de un día ----------
  // Hoy: DolarApi. Días anteriores: ArgentinaDatos (historial público y gratis). Si ese día no hubo
  // cotización (fin de semana, feriado), se usa la del último día hábil anterior.
  var cacheCotiz = {};
  function jsonDe(url) { return fetch(url, { cache: "no-store" }).then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); }); }
  function cotizacionDe(fecha, casa, lado) {
    lado = lado === "compra" ? "compra" : "venta";
    var k = casa + "|" + fecha + "|" + lado;
    if (!cacheCotiz[k]) {
      var p = fecha >= hoy()
        ? jsonDe("https://dolarapi.com/v1/dolares/" + casa).then(function (x) { return { valor: Number(x[lado]) || Number(x.venta), fecha: hoy() }; })
        : historico(fecha, casa, 0, lado);
      cacheCotiz[k] = p.then(function (x) { if (!(x.valor > 0)) throw new Error("sin precio"); return x; })
        .catch(function (e) { delete cacheCotiz[k]; throw e; });
    }
    return cacheCotiz[k];
  }
  function historico(fecha, casa, intento, lado) {
    if (intento > 7) return Promise.reject(new Error("sin cotización"));
    var p = fecha.split("-");
    return fetch("https://api.argentinadatos.com/v1/cotizaciones/dolares/" + casa + "/" + p[0] + "/" + p[1] + "/" + p[2], { cache: "force-cache" })
      .then(function (r) {
        if (r.ok) return r.json().then(function (x) { return { valor: Number(x[lado === "compra" ? "compra" : "venta"]) || Number(x.venta), fecha: fecha }; });
        if (r.status === 404) return historico(sumarDias(fecha, -1), casa, intento + 1, lado);
        throw new Error("HTTP " + r.status);
      });
  }
  // Serie completa (para el gráfico de los dólares): se baja una vez por día.
  var serieP = {};
  function serieDolar(casa) {
    if (!serieP[casa]) {
      var clave = "gestor.serie." + casa, guardada = null;
      try { guardada = JSON.parse(localStorage.getItem(clave)); } catch (e) {}
      if (guardada && guardada.dia === hoy() && guardada.datos) serieP[casa] = Promise.resolve(guardada.datos);
      else serieP[casa] = jsonDe("https://api.argentinadatos.com/v1/cotizaciones/dolares/" + casa).then(function (lista) {
        var datos = {};
        lista.forEach(function (x) { datos[x.fecha] = x.venta; });
        try { localStorage.setItem(clave, JSON.stringify({ dia: hoy(), datos: datos })); } catch (e) {}
        return datos;
      }).catch(function (e) { delete serieP[casa]; throw e; });
    }
    return serieP[casa];
  }
  /** Última cotización de la serie en o antes de una fecha. */
  function cotizEnSerie(serie, fecha) {
    for (var i = 0; i < 12; i++) { var f = sumarDias(fecha, -i); if (serie[f]) return serie[f]; }
    return null;
  }

  // ---------- Inflación (IPC) ----------
  // Misma serie que data/Ipc.kt: IPC nivel general del INDEC (base diciembre 2016 = 100). Después del último
  // dato oficial se usa la mediana del REM del BCRA, salvo que el usuario cargue el dato real
  // (data.ipcOverrides, { "AAAA-MM": 0.021 }, igual que en Android). Los meses se encadenan.
  var IPC_BASE = "2016-12";
  var IPC_OFICIAL = [
    100.0, 101.5859, 103.6859, 106.1476, 108.9667, 110.5301,
    111.8477, 113.7852, 115.3819, 117.5719, 119.3528, 120.994,
    124.7956, 126.9887, 130.0606, 133.1054, 136.7512, 139.5893,
    144.8053, 149.2966, 155.1034, 165.2383, 174.1473, 179.6388,
    184.2552, 189.6101, 196.7501, 205.9571, 213.0517, 219.5691,
    225.537, 230.494, 239.6077, 253.7102, 262.0661, 273.2158,
    283.4442, 289.8299, 295.666, 305.5515, 310.1243, 314.9087,
    321.9738, 328.2014, 337.0632, 346.6207, 359.657, 371.0211,
    385.8826, 401.5071, 415.8595, 435.8657, 453.6503, 468.725,
    483.6049, 498.0987, 510.3942, 528.4968, 547.0802, 560.9184,
    582.4575, 605.0317, 633.4341, 676.0566, 716.9399, 753.147,
    793.0278, 851.761, 911.1316, 967.3076, 1028.706, 1079.2787,
    1134.5875, 1202.979, 1282.7091, 1381.1601, 1497.2147, 1613.5895,
    1709.6115, 1818.0838, 2044.2832, 2304.9242, 2496.273, 2816.0628,
    3533.1922, 4261.5324, 4825.7881, 5357.0929, 5830.2271, 6073.7165,
    6351.7145, 6607.7479, 6883.4412, 7122.2421, 7313.9542, 7491.4314,
    7694.0075, 7864.1257, 8052.9927, 8353.3158, 8585.6078, 8714.4871,
    8855.5681, 9023.973, 9193.2441, 9384.0922, 9603.8623, 9841.3581,
    10121.3715, 10413.0309, 10714.6255, 11077.0608, 11363.0904, 11607.3937,
    11826.4103, 12076.3937, 12276.766
  ];
  /** Relevamiento de Expectativas de Mercado (BCRA): mediana de la variación mensual esperada. */
  var IPC_REM = { "2026-09": 0.018, "2026-10": 0.017, "2026-11": 0.016, "2026-12": 0.01776387951127933, "2027-01": 0.016, "2027-02": 0.016 };

  function mesesEntre(a, b) { return (+b.slice(0, 4) - +a.slice(0, 4)) * 12 + (+b.slice(5, 7) - +a.slice(5, 7)); }
  function diasEntre(a, b) {
    var x = a.split("-"), y = b.split("-");
    return Math.round((Date.UTC(+y[0], +y[1] - 1, +y[2]) - Date.UTC(+x[0], +x[1] - 1, +x[2])) / 86400000);
  }
  var ipcCache = null, ipcClave = null;
  /** [{mes, indice, tasa, fuente: "OFICIAL" | "CARGADO" | "PROYECCION"}], de diciembre 2016 en adelante. */
  function serieIpc() {
    var ov = data.ipcOverrides || {}, clave = JSON.stringify(ov);
    if (ipcCache && ipcClave === clave) return ipcCache;
    var lista = IPC_OFICIAL.map(function (v, i) { return { mes: mesMover(IPC_BASE, i), indice: v, tasa: i ? v / IPC_OFICIAL[i - 1] - 1 : null, fuente: "OFICIAL" }; });
    var m = mesMover(IPC_BASE, IPC_OFICIAL.length);
    for (var n = 0; n < 600; n++) {
      var usr = typeof ov[m] === "number" ? ov[m] : null;
      var tasa = usr != null ? usr : IPC_REM[m];
      if (tasa == null) break;
      lista.push({ mes: m, indice: lista[lista.length - 1].indice * (1 + tasa), tasa: tasa, fuente: usr != null ? "CARGADO" : "PROYECCION" });
      m = mesMover(m, 1);
    }
    ipcCache = lista; ipcClave = clave;
    return lista;
  }
  function ipcMes(m) { var s = serieIpc(), i = mesesEntre(s[0].mes, m); return i >= 0 && i < s.length ? s[i] : null; }
  function ipcIndice(m) { var x = ipcMes(m); return x ? x.indice : null; }
  /** Último mes con dato real (oficial o cargado por el usuario). */
  function ipcUltimoReal() { var s = serieIpc(); for (var i = s.length - 1; i >= 0; i--) if (s[i].fuente !== "PROYECCION") return s[i]; return s[0]; }
  function ipcUltimo() { var s = serieIpc(); return s[s.length - 1].mes; }
  /** Mes contra el que se expresan los "pesos de hoy": el actual, o el último con dato si la serie no llega. */
  function mesValuacion() { var a = mesActual(), u = ipcUltimo(); return a < u ? a : u; }
  function factorIpc(de, a) { var x = ipcIndice(de), y = ipcIndice(a); return x && y ? y / x : null; }
  function interanual(m) { var f = factorIpc(mesMover(m, -12), m); return f == null ? null : f - 1; }
  function acumuladoAnio(m) { var f = factorIpc((+m.slice(0, 4) - 1) + "-12", m); return f == null ? null : f - 1; }
  function usaProyeccion(a, b) {
    if (a > b) { var t = a; a = b; b = t; }
    return serieIpc().some(function (x) { return x.mes > a && x.mes <= b && x.fuente === "PROYECCION"; });
  }
  /** Índice diario: dentro de cada mes la inflación se reparte en partes iguales por día (interés compuesto). */
  function ipcDiario(f) {
    var m = mesDe(f), s = serieIpc(), dia = +f.slice(8, 10), largo = diasDelMes(m);
    if (m === s[0].mes) return dia === largo ? s[0].indice : null;
    var ant = ipcIndice(mesMover(m, -1)), cur = ipcIndice(m);
    if (!ant || !cur) return null;
    return ant * Math.pow(cur / ant, dia / largo);
  }
  /** Factor para expresar un monto de esa fecha en pesos de hoy (1 si falta el IPC). */
  function factorHoy(fecha) { var f = factorIpc(mesDe(fecha), mesValuacion()); return f == null ? 1 : f; }
  /** Monto en pesos; con real, ajustado por inflación a pesos de hoy. */
  function pesosDe(t, real) { return montoPesos(t) * (real ? factorHoy(t.date) : 1); }
  function pct(v, dec, signo) { return (signo && v > 0 ? "+" : "") + numero(v, dec == null ? 1 : dec, false) + "%"; }
  function mesLargo(m) { return MESES[+m.slice(5, 7) - 1] + " " + m.slice(0, 4); }
  function mesCorto(m) { var t = MESES_C[+m.slice(5, 7) - 1]; return t.charAt(0).toUpperCase() + t.slice(1); }

  // Pantalla de inflación (como InflationScreen.kt). Se abre desde Informes o desde Ajustes.
  var inf = { modo: "ACTUALIZAR", gran: "MES", monto: "1000000", fecha: sumarDias(hoy(), -365), pfMonto: "500000", pfTna: "38", pfInf: null, pfDias: 30, dato: "" };
  var tabVolver = "actividad";

  function vistaInflacion() {
    var ult = ipcUltimoReal(), ia = interanual(ult.mes), ac = acumuladoAnio(ult.mes);
    var proy = serieIpc().filter(function (x) { return x.fuente === "PROYECCION"; }).slice(0, 3);
    var h = '<div class="fila" style="margin-top:6px"><button class="btnAyuda" data-acc="volverTab" aria-label="Volver">‹</button><div><h1 style="margin:0">Inflación</h1><div class="chico">IPC INDEC · proyección REM</div></div></div>';
    h += '<div class="hero" style="margin-top:14px"><div style="opacity:.85">Inflación de ' + mesLargo(ult.mes) + (ult.fuente === "CARGADO" ? " (cargada por vos)" : "") + "</div>" +
      '<div class="monto">' + pct((ult.tasa || 0) * 100) + "</div>" +
      '<div class="fila" style="gap:24px;margin-top:6px"><div><div style="opacity:.7;font-size:12px">Interanual</div><b style="color:var(--accent)">' + (ia == null ? "—" : pct(ia * 100)) + "</b></div>" +
      '<div><div style="opacity:.7;font-size:12px">Acumulada ' + ult.mes.slice(0, 4) + '</div><b style="color:var(--accent)">' + (ac == null ? "—" : pct(ac * 100)) + "</b></div></div>" +
      (proy.length ? '<div style="opacity:.7;font-size:12px;margin-top:12px">Proyección REM: ' + proy.map(function (x) { return mesCorto(x.mes) + " " + pct(x.tasa * 100); }).join(" · ") + "</div>" : "") + "</div>";

    // Simulador (actualizar o deflactar un monto, por mes o por día).
    h += '<h2>Simulador</h2><div class="tarjeta"><div class="segmento">' + [["ACTUALIZAR", "Actualizar"], ["DEFLACTAR", "Deflactar"]].map(function (o) {
      return '<button data-acc="infModo" data-v="' + o[0] + '" class="' + (inf.modo === o[0] ? "sel" : "") + '">' + o[1] + "</button>";
    }).join("") + '</div><div class="segmento chicoSeg" style="margin-top:8px">' + [["MES", "Por mes"], ["DIA", "Por día"]].map(function (o) {
      return '<button data-acc="infGran" data-v="' + o[0] + '" class="' + (inf.gran === o[0] ? "sel" : "") + '">' + o[1] + "</button>";
    }).join("") + "</div>" +
      '<div class="chico" style="margin-top:10px">' + (inf.modo === "ACTUALIZAR" ? "¿Cuánto vale hoy un monto del pasado? (ej: cuánto tendrías que cobrar hoy para mantener tu sueldo)" : "Si hoy tenés un monto, ¿cuántos pesos de esa fecha representaban el mismo poder de compra?") + "</div>" +
      '<label class="campo"><span>' + (inf.modo === "ACTUALIZAR" ? "Monto en pesos de esa fecha" : "Monto en pesos de hoy") + '</span><input id="infMonto" inputmode="decimal" value="' + esc(inf.monto) + '"></label>' +
      '<label class="campo"><span>Fecha</span><input id="infFecha" type="date" min="2016-12-31" max="' + hoy() + '" value="' + inf.fecha + '"></label>' +
      '<div class="detalle" id="infRes"></div></div>';

    // Inflación mensual: los últimos 12 meses con dato y la proyección.
    var conTasa = serieIpc().filter(function (x) { return x.tasa != null; });
    var fin = -1;
    conTasa.forEach(function (x, i) { if (x.fuente !== "PROYECCION") fin = i; });
    var vistos = conTasa.slice(Math.max(0, fin - 11), Math.min(conTasa.length, fin + 4));
    var max = 0;
    vistos.forEach(function (x) { max = Math.max(max, x.tasa); });
    h += '<h2>Inflación mensual</h2><div class="tarjeta"><div class="fila chico"><span class="punto" style="background:var(--expense)"></span>INDEC / cargado <span class="punto" style="background:var(--expense);opacity:.35;margin-left:10px"></span>Proyección REM</div>' +
      '<div class="meses" style="gap:4px">' + vistos.map(function (x) {
        return '<div class="col"><div class="barras"><div style="width:14px;height:' + Math.max(2, Math.round(x.tasa / (max || 1) * 110)) + "px;background:var(--expense)" + (x.fuente === "PROYECCION" ? ";opacity:.35" : "") + '"></div></div><span class="muy-chico">' + mesCorto(x.mes).charAt(0) + "</span></div>";
      }).join("") + "</div>" +
      vistos.slice(-6).reverse().map(function (x) {
        var t = mesLargo(x.mes);
        return '<div class="clave"><span>' + t.charAt(0).toUpperCase() + t.slice(1) + (x.fuente === "PROYECCION" ? " (REM)" : x.fuente === "CARGADO" ? " (cargado)" : "") + "</span><span>" + pct(x.tasa * 100) + "</span></div>";
      }).join("") + "</div>";

    // Cargar el dato del INDEC cuando sale.
    var sig = mesMover(ult.mes, 1);
    var cargados = Object.keys(data.ipcOverrides || {}).sort();
    h += '<h2>Cargar dato del INDEC</h2><div class="tarjeta"><div class="chico">El INDEC publica el IPC a mediados de cada mes. Cuando salga el de ' + mesLargo(sig) + ", cargalo acá para reemplazar la proyección.</div>" +
      '<label class="campo"><span>Inflación de ' + mesLargo(sig) + ' (%)</span><input id="infDato" inputmode="decimal" placeholder="Ej: 2,1" value="' + esc(inf.dato) + '"></label>' +
      '<button class="btn" data-acc="infGuardarDato" data-m="' + sig + '">Guardar ' + mesLargo(sig) + "</button>" +
      (cargados.length ? '<div class="negrita" style="margin-top:14px;font-size:14px">Cargados por vos</div>' + cargados.map(function (m, i) {
        var t = mesLargo(m);
        return '<div class="clave" style="align-items:center"><span>' + t.charAt(0).toUpperCase() + t.slice(1) + '</span><span class="fila" style="gap:8px">' + pct(data.ipcOverrides[m] * 100, 2) +
          // Solo se puede borrar el último, para no dejar huecos en la serie.
          (i === cargados.length - 1 ? '<button class="gasto" data-acc="infBorrarDato" data-m="' + m + '" aria-label="Borrar ' + t + '">✕</button>' : "") + "</span></div>";
      }).join("") : "") + "</div>";

    // Plazo fijo contra la inflación.
    if (inf.pfInf == null) { var esp = proy.length ? proy[0].tasa : (ult.tasa || 0.02); inf.pfInf = plano(r2(esp * 100)); }
    h += '<h2>Plazo fijo vs inflación</h2><div class="tarjeta">' +
      '<label class="campo"><span>Monto a invertir</span><input id="pfMonto" inputmode="decimal" value="' + esc(inf.pfMonto) + '"></label>' +
      '<div class="dos" style="gap:8px"><label class="campo" style="margin:0"><span>TNA (%)</span><input id="pfTna" inputmode="decimal" value="' + esc(inf.pfTna) + '"></label>' +
      '<label class="campo" style="margin:0"><span>Inflación mensual (%)</span><input id="pfInf" inputmode="decimal" value="' + esc(inf.pfInf) + '"></label></div>' +
      '<div class="segmento chicoSeg" style="margin-top:10px">' + [30, 60, 90, 180, 365].map(function (d) {
        return '<button data-acc="pfDias" data-v="' + d + '" class="' + (inf.pfDias === d ? "sel" : "") + '">' + d + "d</button>";
      }).join("") + '</div><div class="detalle" id="pfRes"></div></div>';
    return h;
  }

  function engancharInflacion() {
    function sim() {
      var cont = document.getElementById("infRes");
      if (!cont) return;
      var a = leerMonto(inf.monto) || 0, mensual = inf.gran === "MES", f = inf.fecha;
      var hoyF = hoy(), finSerie = ipcUltimo() + "-" + String(diasDelMes(ipcUltimo())).padStart(2, "0");
      var antes = mensual ? ipcIndice(mesDe(f)) : ipcDiario(f);
      var ahora = mensual ? ipcIndice(mesValuacion()) : ipcDiario(hoyF < finSerie ? hoyF : finSerie);
      var etiqueta = mensual ? mesLargo(mesDe(f)) : fechaLarga(f);
      var en = (mensual ? "en " : "el ") + etiqueta, de = (mensual ? "de " : "del ") + etiqueta;
      if (!antes || !ahora) { cont.innerHTML = '<div class="error">No hay IPC para esa fecha. La serie va de diciembre 2016 a ' + mesLargo(ipcUltimo()) + ".</div>"; return; }
      var act2 = inf.modo === "ACTUALIZAR", res = act2 ? a * ahora / antes : a * antes / ahora;
      cont.innerHTML = '<div class="chico">' + (act2 ? "Equivale hoy a" : "Equivalía " + en + " a") + '</div><div style="font-size:28px;font-weight:800;letter-spacing:-.5px">' + plata(res) + "</div>" +
        '<div style="font-size:14px;margin-top:4px">' + (act2 ? "Lo que " + en + " costaba " + plata(a) + ", hoy cuesta " + plata(res) + "." : "Tus " + plata(a) + " de hoy equivalen a tener " + plata(res) + " en el bolsillo " + de + ".") + "</div>" +
        '<div class="clave" style="margin-top:8px"><span>Inflación acumulada</span><span class="gasto">' + pct((ahora / antes - 1) * 100, 1, true) + "</span></div>" +
        (usaProyeccion(mesDe(f), mesValuacion()) ? '<div class="muy-chico">Incluye la proyección del REM para los meses sin dato oficial.</div>' : "");
    }
    function pf() {
      var cont = document.getElementById("pfRes");
      if (!cont) return;
      var a = leerMonto(inf.pfMonto) || 0, t = leerMonto(inf.pfTna) || 0, i = leerMonto(inf.pfInf) || 0, d = inf.pfDias;
      var tasaNom = t / 100 * d / 365, interes = a * tasaNom;
      var infPer = Math.pow(1 + i / 100, d / 30) - 1;
      var real = ((1 + tasaNom) / (1 + infPer) - 1) * 100;
      var tea = (Math.pow(1 + t / 100 * 30 / 365, 365 / 30) - 1) * 100;
      cont.innerHTML = '<div class="clave"><span>Interés (' + d + 'd)</span><span class="ingreso">+' + plata(interes) + " (" + pct(tasaNom * 100, 2) + ")</span></div>" +
        '<div class="clave"><span>Inflación esperada (' + d + 'd)</span><span class="gasto">' + plata(a * infPer) + " (" + pct(infPer * 100, 2) + ")</span></div>" +
        '<div class="clave"><span>TEA (renovando cada 30d)</span><span>' + pct(tea, 1) + "</span></div>" +
        '<div class="clave" style="border-top:1px solid var(--line);margin-top:4px;padding-top:8px"><span class="negrita" style="color:var(--fg)">Tasa real</span><span class="' + (real >= 0 ? "ingreso" : "gasto") + '">' + pct(real, 2, true) + "</span></div>" +
        '<div class="chico negrita ' + (real >= 0 ? "ingreso" : "gasto") + '">' + (real >= 0 ? "Ganás poder de compra." : "Perdés poder de compra frente a la inflación.") + "</div>";
    }
    function enlazar(id, campo, fn) {
      var el = document.getElementById(id);
      if (el) el[id === "infFecha" ? "onchange" : "oninput"] = function () { if (id === "infFecha" && !el.value) return; inf[campo] = el.value; fn(); };
    }
    enlazar("infMonto", "monto", sim); enlazar("infFecha", "fecha", sim);
    enlazar("pfMonto", "pfMonto", pf); enlazar("pfTna", "pfTna", pf); enlazar("pfInf", "pfInf", pf);
    var dato = document.getElementById("infDato");
    if (dato) dato.oninput = function () { inf.dato = dato.value; };
    sim(); pf();
  }

  // ---------- Inversiones (como InvestmentsScreen.kt y data/Portfolio.kt) ----------
  // Aporte = plata que pasás a inversiones; retiro = plata que sacás. Se guardan en data.investments con el
  // mismo formato que Android: {id, kind: APORTE|RETIRO, date, category, description, amount}.
  var CAT_INVERSION = ["Acciones y CEDEARs", "Bonos", "Fondos comunes (FCI)", "Dólares", "Cripto", "Otras inversiones"];
  var COLOR_INVERSION = { "Acciones y CEDEARs": "#3B82F6", "Bonos": "#14B8A6", "Fondos comunes (FCI)": "#6366F1", "Dólares": "#22C55E", "Ahorro": "#0EA5E9", "Cripto": "#F59E0B", "Otras inversiones": "#8B95A1" };

  /** Tasa interna de retorno anual (como XIRR de Excel, años de 365 días). null si no cambia de signo o no converge. */
  function xirr(flujos) {
    if (!flujos.some(function (f) { return f[1] > 0; }) || !flujos.some(function (f) { return f[1] < 0; })) return null;
    var d0 = flujos.reduce(function (m, f) { return f[0] < m ? f[0] : m; }, flujos[0][0]);
    var t = flujos.map(function (f) { return diasEntre(d0, f[0]) / 365; }), v = flujos.map(function (f) { return f[1]; });
    function npv(r) { var s = 0; for (var i = 0; i < v.length; i++) s += v[i] / Math.pow(1 + r, t[i]); return s; }
    function dnpv(r) { var s = 0; for (var i = 0; i < v.length; i++) s += -t[i] * v[i] / Math.pow(1 + r, t[i] + 1); return s; }
    // Newton desde 10%; si no converge, bisección.
    var r = 0.1;
    for (var k = 0; k < 100; k++) {
      var f = npv(r), d = dnpv(r);
      if (d === 0 || !isFinite(f)) break;
      var sig = r - f / d;
      if (sig <= -0.999999 || !isFinite(sig)) break;
      if (Math.abs(sig - r) < 1e-10) return sig;
      r = sig;
    }
    var lo = -0.999999, hi = 1;
    while (npv(lo) * npv(hi) > 0 && hi < 1e7) hi *= 2;
    if (npv(lo) * npv(hi) > 0) return null;
    for (var j = 0; j < 300; j++) { var mid = (lo + hi) / 2; if (npv(lo) * npv(mid) <= 0) hi = mid; else lo = mid; }
    return (lo + hi) / 2;
  }

  /** Rendimiento real de la cartera: cada flujo se ajusta por IPC hasta la fecha de valuación y se busca la tasa anual. */
  function analizarCartera() {
    var fechaVal = data.portfolioValueDate || hoy(), valor = data.portfolioValue || 0;
    var flujos = (data.investments || []).filter(function (f) { return f.date <= fechaVal && f.currency !== "USD" && f.destino !== "DISPONIBLE"; }).sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
    var iVal = ipcIndice(mesDe(fechaVal)), faltan = 0;
    function conSigno(f) { return f.kind === "APORTE" ? -f.amount : f.amount; }
    var reales = flujos.map(function (f) {
      var i = ipcIndice(mesDe(f.date));
      if (!i || !iVal) { faltan++; return conSigno(f); }
      return conSigno(f) * iVal / i;
    });
    var nom = flujos.map(function (f) { return [f.date, conSigno(f)]; }).concat([[fechaVal, valor]]);
    var rea = flujos.map(function (f, i) { return [f.date, reales[i]]; }).concat([[fechaVal, valor]]);
    var infAnual = null;
    if (flujos.length) {
      var dd = diasEntre(flujos[0].date, fechaVal), de = ipcIndice(mesDe(flujos[0].date));
      if (dd > 0 && de && iVal) infAnual = Math.pow(iVal / de, 365 / dd) - 1;
    }
    var bench = -reales.reduce(function (s, v) { return s + v; }, 0);
    var aportado = 0, retirado = 0;
    flujos.forEach(function (f) { if (f.kind === "APORTE") aportado += f.amount; else retirado += f.amount; });
    return {
      cant: flujos.length, aportado: aportado, retirado: retirado,
      tirNominal: flujos.length ? xirr(nom) : null, tirReal: flujos.length ? xirr(rea) : null,
      infAnual: infAnual, referencia: bench, valor: valor, faltan: faltan,
      diferencia: valor - bench, difPct: bench !== 0 ? valor / bench - 1 : null
    };
  }

  /**
   * Composición de la cartera por tipo (pedido del usuario, 11/12/2026; reemplaza a "Cómo se calcula"): cuánto hay en
   * cada agregado, a valor de hoy en pesos. Por ahora Disponible, Divisas y la cartera (sin desglosar hasta que existan
   * los apartados de Acciones, CEDEARs y Bonos). Colores en orden fijo (--serie1..3), validados para daltonismo.
   */
  function tarjetaComposicion() {
    var dv = divisasInversion(), cartera = data.portfolioValue > 0 ? data.portfolioValue : 0;
    var partes = [["Disponible", Math.max(0, dv.pesos), "var(--serie1)"], ["Divisas", Math.max(0, dv.dolares) * data.usdRate, "var(--serie2)"], ["Cartera", cartera, "var(--serie3)"]];
    var total = partes.reduce(function (t, x) { return t + x[1]; }, 0);
    var h = '<h2>Composición de la cartera</h2><div class="tarjeta">';
    if (!(total > 0.005)) return h + '<div class="chico">Cuando tengas plata en Inversiones, acá vas a ver cómo se reparte entre Disponible, Divisas y lo demás.</div></div>';
    var con = partes.filter(function (x) { return x[1] > 0.005; });
    h += '<div class="entre"><span class="chico">Total a valor de hoy</span><b>' + plata(total) + "</b></div>" +
      '<div class="compoBarra" role="img" aria-label="' + esc(con.map(function (x) { return x[0] + " " + pct(x[1] / total * 100, 1); }).join(", ")) + '">' +
      con.map(function (x) { return '<span title="' + esc(x[0] + ": " + plata(x[1]) + " (" + pct(x[1] / total * 100, 1) + ")") + '" style="flex:' + x[1] + ";background:" + x[2] + '"></span>'; }).join("") + "</div>";
    h += con.map(function (x) {
      return '<div class="clave compoFila"><span><span class="punto" style="background:' + x[2] + '"></span>' + x[0] + "</span><span>" + plata(x[1]) + ' <span class="chico">· ' + pct(x[1] / total * 100, 1) + "</span></span></div>";
    }).join("");
    if (cartera > 0.005) h += '<div class="muy-chico" style="margin-top:6px">La cartera se va a separar en Acciones, CEDEARs y Bonos cuando estén sus apartados.</div>';
    return h + "</div>";
  }
  /** Apartado Divisas de Inversiones (pedido del usuario: cada tipo de inversión tiene su apartado con el detalle). */
  function vistaDivisasInv() {
    return '<div class="fila" style="margin-top:6px"><button class="btnAyuda" data-acc="tab" data-tab="inversiones" aria-label="Volver">‹</button><div><h1 style="margin:0">Divisas</h1><div class="chico">Tus dólares en Inversiones</div></div></div>' +
      '<div style="margin-top:14px">' + tarjetaDolaresInv() + "</div>";
  }
  var TIPOS_INV = [
    ["divisas", "Divisas", ICON.divisas],
    ["acciones", "Acciones", '<svg viewBox="0 0 24 24"><path d="M3.5 18.49l6-6.01 4 4L22 6.92l-1.41-1.41-7.09 7.97-4-4L2 16.99z"/></svg>'],
    ["cedears", "CEDEARs", '<svg viewBox="0 0 24 24"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 17.93c-3.95-.49-7-3.85-7-7.93 0-.62.08-1.21.21-1.79L9 15v1c0 1.1.9 2 2 2v1.93zm6.9-2.54c-.26-.81-1-1.39-1.9-1.39h-1v-3c0-.55-.45-1-1-1H8v-2h2c.55 0 1-.45 1-1V7h2c1.1 0 2-.9 2-2v-.41c2.93 1.19 5 4.06 5 7.41 0 2.08-.8 3.97-2.1 5.39z"/></svg>'],
    ["bonos", "Bonos", '<svg viewBox="0 0 24 24"><path d="M4 10v7h3v-7H4zm6 0v7h3v-7h-3zM2 22h19v-3H2v3zm14-12v7h3v-7h-3zm-4.5-9L2 6v2h19V6l-9.5-5z"/></svg>']
  ];
  function vistaInversiones() {
    // Los aportes y retiros en dólares se ven en Divisas (pedido del usuario), no en esta lista.
    var r = analizarCartera(), lista = (data.investments || []).filter(function (f) { return f.currency !== "USD"; });
    // Tipos de inversión, arriba del título (pedido del usuario, 11/12/2026). Cada uno abre su apartado con el detalle;
    // por ahora solo existe el de Divisas, los demás avisan que vienen próximamente.
    var h = '<div class="tiposInv">' + TIPOS_INV.map(function (t) {
      return '<button data-acc="invTipo" data-v="' + t[0] + '"' + (t[0] === "divisas" ? "" : ' class="pronto"') + '><span class="c">' + t[2] + "</span>" + t[1] + "</button>";
    }).join("") + "</div>";
    h += '<h1>Inversiones</h1><div class="chico" style="margin:-8px 0 14px">Tu plata invertida</div>';
    h += '<button class="hero" data-acc="invValor" style="display:block;width:100%;text-align:left;color:var(--on-hero)"><div class="entre"><span style="opacity:.85">Valor actual de la cartera</span><span style="opacity:.8">✎</span></div>' +
      '<div class="monto">' + plata(data.portfolioValue || 0) + '</div><div style="opacity:.7;font-size:12px">' +
      (data.portfolioValueDate ? "Valuada el " + fechaLarga(data.portfolioValueDate) + " · tocá para actualizar" : "Tocá para cargar cuánto vale hoy todo lo invertido") + "</div>" +
      '<div class="fila" style="gap:24px;margin-top:14px"><div><div style="opacity:.7;font-size:12px">Aportado</div><b style="color:var(--accent)">' + plata(r.aportado) + '</b></div><div><div style="opacity:.7;font-size:12px">Retirado</div><b style="color:var(--accent)">' + plata(r.retirado) + "</b></div></div></button>";
    // "¿Le ganaste a la inflación?" se sacó a pedido del usuario (11/12/2026); analizarCartera() sigue dando Aportado y Retirado.
    // Composición arriba y Aportes y retiros al final (pedido del usuario); Disponible ya se ve en la composición.
    h += tarjetaComposicion();
    h += '<div class="entre"><h2>Aportes y retiros</h2><span class="chico">' + nMovs(lista.length) + "</span></div>";
    h += '<div class="lista">' + (lista.length ? lista.map(function (f) {
      var col = COLOR_INVERSION[f.category] || "#8B95A1", aporte = f.kind === "APORTE";
      return '<button class="mov" data-acc="invDetalle" data-id="' + esc(f.id) + '"><span class="icono" style="background:' + col + "22;color:" + col + ';font-weight:800">' + esc(f.category.charAt(0)) + "</span>" +
        '<span class="txt"><div class="nom">' + esc(f.description || f.category) + '</div><div class="sub">' + (aporte ? "Aporte" : "Retiro") + " · " + esc(f.category) + (f.accountId && cuenta(f.accountId) ? (aporte ? " · desde " : " · a ") + esc(cuenta(f.accountId).name) : "") + "</div></span>" +
        '<span class="der"><div class="m">' + (aporte ? "+" : "−") + plata(f.amount, f.currency) + '</div><div class="muy-chico">' + fechaCorta(f.date) + "</div></span></button>";
    }).join("") : '<div class="vacio">Todavía no cargaste inversiones.<br>Registrá cada aporte (plata que pasás de una cuenta a tu cartera) y cada retiro con el botón <b>Nuevo aporte</b>.</div>') + "</div>";
    // Espacio al final para que el botón Nuevo aporte no tape lo último.
    h += '<div style="height:76px"></div>';
    h += '<button class="fab" data-acc="invNuevo">' + ICON.mas + "Nuevo aporte</button>";
    return h;
  }

  /** Dólares que se mandaron a Inversiones desde Divisas: cuánto hay, lo que costaron, lo que valen hoy y los pesos para invertir. */
  function tarjetaDolaresInv() {
    var dv = divisasInversion(), tiene = dv.dolares > 0.005;
    // Sección Divisas de Inversiones (más adelante, junto a Acciones, CEDEARs y demás instrumentos).
    var h = '<div class="tarjeta">';
    if (!dv.ops) h += '<div class="chico">Comprá dólares o aportá los que ya tenés: quedan con su cotización y ves si ganás o perdés.</div>';
    else {
      var valor = dv.dolares * data.usdRate, gan = valor - dv.costo;
      h += '<div class="entre" style="align-items:flex-start"><div class="kpi"><div class="chico">Tenés</div><div class="valor">' + plata(dv.dolares, "USD") + "</div></div>" +
        (tiene ? '<div class="kpi" style="text-align:right"><div class="chico">Hoy valen</div><div class="valor">' + plata(valor) + '</div><div class="muy-chico ' + (gan >= 0 ? "ingreso" : "gasto") + '">' + plata(gan, "ARS", true) + "</div></div>" : "") + "</div>" +
        '<div style="border-top:1px solid var(--line);margin-top:12px;padding-top:6px">' +
        (tiene ? '<div class="clave"><span>Te costaron</span><span>' + plata(dv.costo) + " · $" + montoTexto(dv.costo / dv.dolares) + " c/u</span></div>" +
          '<div class="clave"><span>Dólar de hoy</span><span>' + nombreDolar(data.usdAuto || "") + " $" + montoTexto(data.usdRate) + "</span></div>" : "") +
        (dv.ventas ? '<div class="clave"><span>Lo que dejaron tus ventas</span><span class="' + (dv.ganancia >= 0 ? "ingreso" : "gasto") + '">' + plata(dv.ganancia, "ARS", true) + "</span></div>" : "") + "</div>";
    }
    h += '<div class="dos" style="gap:8px;margin-top:12px"><button class="btn suave" data-acc="invComprar">Comprar</button>' +
      '<button class="btn suave" data-acc="invVender"' + (tiene ? "" : " disabled") + ">Vender</button></div></div>";
    // Compras y ventas con Inversiones, y los aportes y retiros en dólares (pedido del usuario: van directo a Divisas,
    // marcados como aporte o retiro para notar la diferencia con una compra), de lo más nuevo a lo más viejo.
    var ops = (data.exchanges || []).filter(function (x) { return x.fromId === INV || x.toId === INV; })
      .concat((data.investments || []).filter(function (f) { return f.currency === "USD"; }))
      .sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : momento(b.id) - momento(a.id); });
    if (ops.length) h += '<div class="lista" style="margin-top:12px">' + ops.map(function (x) { return x.kind ? filaAporteUsd(x) : filaCambio(x, true); }).join("") + "</div>";
    return h;
  }

  /** Fila de un aporte o retiro en dólares, en la lista de Divisas: como una compra, pero con su nombre y el ícono de aporte. */
  function filaAporteUsd(f) {
    var aporte = f.kind === "APORTE", c = f.accountId ? cuenta(f.accountId) : null, nom = c ? c.name : "Cuenta";
    // Mismo ícono que en "Aportes y retiros" (la inicial de la categoría), para notar que es un aporte y no una compra.
    var col = COLOR_INVERSION[f.category] || "#8B95A1";
    return '<button class="mov" data-acc="invDetalle" data-id="' + esc(f.id) + '"><span class="icono" style="background:' + col + "22;color:" + col + ';font-weight:800">' + esc(f.category.charAt(0)) + "</span>" +
      '<span class="txt"><div class="nom">' + (aporte ? "Aporte de dólares" : "Retiro de dólares") + '</div><div class="sub">' + esc(f.category) + " · " +
      (aporte ? esc(nom) + " → Inversiones" : "Inversiones → " + esc(nom)) + (f.rate ? " · $" + montoTexto(f.rate) : "") + "</div></span>" +
      '<span class="der"><div class="m">' + (aporte ? "+" : "−") + plata(f.amount, "USD") + '</div><div class="muy-chico">' + fechaCorta(f.date) + "</div></span></button>";
  }

  /**
   * Aporte y retiro (pedido del usuario, 10/12/2026): el aporte sale sí o sí de una cuenta en pesos y va a la cartera
   * (baja el saldo de la cuenta y sube el valor de la cartera); el retiro sale de la cartera y vuelve a una cuenta, y solo
   * se puede si la cartera tiene plata (como máximo, lo que vale). Se guarda accountId en el movimiento.
   */
  function aplicarInversion(f, signo) {
    var a = f.accountId ? cuenta(f.accountId) : null;
    if (!a) return;
    var aporte = f.kind === "APORTE";
    sumarSaldo(a, f.currency === "USD" ? "USD" : "ARS", signo * (aporte ? -f.amount : f.amount));
    // Los dólares y Disponible se calculan en divisasInversion; solo lo que va a la cartera cambia su valor.
    if (f.currency === "USD" || f.destino === "DISPONIBLE") return;
    data.portfolioValue = Math.max(0, r2((data.portfolioValue || 0) + signo * (aporte ? f.amount : -f.amount)));
    // El valor cambió hoy por el movimiento: la valuación pasa a ser de hoy.
    data.portfolioValueDate = data.portfolioValue > 0 ? hoy() : null;
  }
  function hojaInversion() {
    var pred = cuentaPred(), dv = divisasInversion(), cartera = data.portfolioValue > 0 ? data.portfolioValue : 0;
    var st = { kind: "APORTE", moneda: "ARS", monto: "", cat: CAT_INVERSION[0], desc: "", fecha: hoy(), cuenta: null, dest: "DISPONIBLE", tc: plano(data.usdRate) };
    /** En pesos, adónde va el aporte (o de dónde sale el retiro): Disponible (sin invertir) o la cartera. */
    function enPesos(d) { return d === "DISPONIBLE" ? dv.pesos : cartera; }
    function elegirDestino() { if (st.kind === "RETIRO" && !(enPesos(st.dest) > 0.005)) st.dest = st.dest === "DISPONIBLE" ? "CARTERA" : "DISPONIBLE"; }
    /** Cuentas que sirven: en pesos, las de pesos o mixtas; en dólares, las de dólares o mixtas. Para aportar, con saldo. */
    function cuentasOk(kind, moneda) {
      kind = kind || st.kind; moneda = moneda || st.moneda;
      return data.accounts.filter(function (a) {
        return (moneda === "USD" ? aceptaDolares(a) : aceptaPesos(a)) && (kind !== "APORTE" || saldo(a, moneda) > 0.005);
      });
    }
    /** Si hay con qué hacerlo en esa moneda (pedido del usuario: aportes y retiros en dólares según lo disponible). */
    function hay(kind, moneda) {
      if (kind === "APORTE") return cuentasOk(kind, moneda).length > 0;
      return (moneda === "USD" ? dv.dolares : dv.pesos + cartera) > 0.005 && cuentasOk(kind, moneda).length > 0;
    }
    /** Si la moneda elegida no tiene nada, pasa a la otra. */
    function monedaConPlata() { if (!hay(st.kind, st.moneda)) { var otra = st.moneda === "USD" ? "ARS" : "USD"; if (hay(st.kind, otra)) st.moneda = otra; } }
    function elegirCuenta() {
      var ok = cuentasOk();
      if (!ok.some(function (a) { return a.id === st.cuenta; })) st.cuenta = (pred && ok.indexOf(pred) >= 0 ? pred : ok[0] || {}).id;
    }
    /** Lo que hay para retirar: en pesos, lo de Disponible o la cartera; en dólares, los dólares de Inversiones. */
    function disponible() { return st.moneda === "USD" ? dv.dolares : enPesos(st.dest); }
    monedaConPlata(); elegirCuenta(); elegirDestino();
    function montar(hoja) {
      var aporte = st.kind === "APORTE", usd = st.moneda === "USD", ok = cuentasOk(), hayRetiro = hay("RETIRO", "ARS") || hay("RETIRO", "USD");
      var aCartera = !usd && st.dest === "CARTERA";
      var h = '<h3>Nuevo movimiento de inversión</h3><div class="segmento">' +
        '<button data-i="kind" data-v="APORTE" class="' + (aporte ? "sel" : "") + '">Aporte</button>' +
        '<button data-i="kind" data-v="RETIRO" class="' + (!aporte ? "sel" : "") + '"' + (hayRetiro ? "" : " disabled") + ">Retiro</button></div>" +
        '<div class="segmento chicoSeg" style="margin-top:8px"><button data-i="moneda" data-v="ARS" class="' + (!usd ? "sel" : "") + '"' + (hay(st.kind, "ARS") ? "" : " disabled") + ">$ Pesos</button>" +
        '<button data-i="moneda" data-v="USD" class="' + (usd ? "sel" : "") + '"' + (hay(st.kind, "USD") ? "" : " disabled") + ">US$ Dólares</button></div>" +
        '<div class="chico" style="margin-top:8px">' + (aporte
          ? (usd ? "Dólares que pasás de una cuenta a Inversiones. Quedan en Dólares (Divisas), con la cotización de abajo como costo." : "Plata que pasás de una cuenta a Inversiones.")
          : (usd ? "Dólares que sacás de Dólares (Divisas) a una cuenta. Disponible: " + plata(dv.dolares, "USD") + "." : "Plata que sacás de Inversiones a una cuenta.")) + "</div>" +
        (aporte && !hayRetiro ? '<div class="muy-chico" style="margin-top:4px">Los retiros se habilitan cuando hay plata en Inversiones.</div>' : "") +
        (usd ? "" : '<div class="chico" style="color:var(--fg);font-weight:700;margin-top:12px">' + (aporte ? "Queda en" : "Sale de") + "</div>" +
          '<div class="chips" style="margin-top:8px">' + [["DISPONIBLE", "Disponible"], ["CARTERA", "Cartera"]].map(function (d) {
            var sin = !aporte && !(enPesos(d[0]) > 0.005);
            return '<button class="chip' + (st.dest === d[0] ? " sel" : "") + '" data-i="dest" data-v="' + d[0] + '"' + (sin ? " disabled" : "") + ">" + d[1] + (aporte ? "" : " · " + plata(enPesos(d[0]))) + "</button>";
          }).join("") + "</div>" +
          '<div class="muy-chico" style="margin-top:4px">' + (st.dest === "DISPONIBLE" ? "Sin invertir: queda aparte, para ahorrar o invertir después." : "En instrumentos (acciones, CEDEARs, bonos, fondos, cripto): cuenta para el rendimiento de la cartera.") + "</div>") +
        '<div class="montoGrande"><div class="chico">Monto en ' + (usd ? "dólares" : "pesos") + '</div><input id="iMonto" inputmode="decimal" placeholder="' + (usd ? "US$ 0" : "$ 0") + '" value="' + esc(st.monto) + '" autocomplete="off"></div>' +
        // En dólares se guarda la cotización, igual que en una compra (pedido del usuario): campo común, editable.
        (usd ? '<label class="campo"><span>Pesos por dólar (cotización)</span><input id="iTc" inputmode="decimal" placeholder="$ 0" value="' + esc(st.tc) + '" autocomplete="off"></label>' : "") +
        '<div class="chico" style="color:var(--fg);font-weight:700;margin-top:' + (usd ? 12 : 4) + 'px">' + (aporte ? "Sale de" : "Va a") + "</div>" +
        (ok.length ? '<div class="chips" style="margin-top:8px">' + ok.map(function (a) {
          return '<button class="chip' + (st.cuenta === a.id ? " sel" : "") + '" data-i="cuenta" data-v="' + esc(a.id) + '">' + esc(a.name) + " · " + plata(saldo(a, st.moneda), st.moneda) + "</button>";
        }).join("") + "</div>" : '<div class="chico" style="margin-top:6px">' + (aporte ? "No tenés cuentas con " + (usd ? "dólares" : "pesos") + " para aportar." : "Necesitás una cuenta " + (usd ? "en dólares (o mixta)" : "en pesos (o mixta)") + " para recibirlo.") + "</div>") +
        (!aCartera ? "" : '<div class="chico" style="color:var(--fg);font-weight:700;margin-top:12px">Categoría</div>' +
        '<div class="chips" style="margin-top:8px">' + CAT_INVERSION.filter(function (c) { return c !== "Dólares"; }).map(function (c) {
          return '<button class="chip' + (st.cat === c ? " sel" : "") + '" data-i="cat" data-v="' + esc(c) + '"><span class="punto" style="background:' + COLOR_INVERSION[c] + '"></span>' + esc(c) + "</button>";
        }).join("") + "</div>") +
        '<label class="campo"><span>Descripción (opcional)</span><input id="iDesc" value="' + esc(st.desc) + '" placeholder="' + (usd ? "Ej: Ahorro en dólares" : aCartera ? "Ej: Compra de CEDEARs" : "Ej: Ahorro del mes") + '"></label>' +
        '<div class="entre" style="margin-top:12px"><b class="chico" style="color:var(--fg)">Fecha · ' + fechaLarga(st.fecha) + '</b></div><div class="chips" style="margin-top:8px">' +
        '<button class="chip' + (st.fecha === hoy() ? " sel" : "") + '" data-i="fecha" data-v="' + hoy() + '">Hoy</button>' +
        '<button class="chip' + (st.fecha === sumarDias(hoy(), -1) ? " sel" : "") + '" data-i="fecha" data-v="' + sumarDias(hoy(), -1) + '">Ayer</button>' +
        '<label class="chip" style="position:relative">Elegir…<input id="iFecha" type="date" value="' + st.fecha + '" max="' + hoy() + '" style="position:absolute;inset:0;opacity:0;width:100%"></label></div>' +
        '<div class="error" id="iError"></div><button class="btn" data-i="guardar">' + (aporte ? "Guardar aporte" : "Guardar retiro") + "</button>";
      hoja.innerHTML = '<div class="asa"></div>' + h;
      hoja.querySelector("#iMonto").oninput = function (e) { st.monto = e.target.value; };
      hoja.querySelector("#iDesc").oninput = function (e) { st.desc = e.target.value; };
      var tcEl = hoja.querySelector("#iTc"); if (tcEl) tcEl.oninput = function (e) { st.tc = e.target.value; };
      hoja.querySelector("#iFecha").onchange = function (e) { if (e.target.value) { st.fecha = e.target.value; montar(hoja); } };
      hoja.onclick = function (e) {
        var b = e.target.closest ? e.target.closest("[data-i]") : null;
        if (!b || b.disabled) return;
        var k = b.getAttribute("data-i"), v = b.getAttribute("data-v");
        if (k === "kind") {
          st.kind = v;
          // Se arranca por una moneda que tenga plata.
          monedaConPlata(); elegirCuenta(); elegirDestino(); montar(hoja);
        }
        else if (k === "dest") { st.dest = v; montar(hoja); }
        else if (k === "moneda") { st.moneda = v; elegirCuenta(); elegirDestino(); montar(hoja); }
        else if (k === "cat") { st.cat = v; montar(hoja); }
        else if (k === "cuenta") { st.cuenta = v; montar(hoja); }
        else if (k === "fecha") { st.fecha = v; montar(hoja); }
        else if (k === "guardar") {
          var a = leerMonto(st.monto), err = hoja.querySelector("#iError"), c = cuenta(st.cuenta), m = st.moneda;
          if (a == null || !(a > 0)) { err.textContent = "Ingresá un monto mayor a cero."; return; }
          if (!c || ok.indexOf(c) < 0) { err.textContent = aporte ? "Elegí de qué cuenta sale." : "Elegí a qué cuenta va."; return; }
          var tc = usd ? leerMonto(st.tc) : null;
          if (usd && !(tc > 0)) { err.textContent = "Ingresá la cotización (pesos por dólar)."; return; }
          if (aporte && saldo(c, m) + 0.005 < a) { err.textContent = "No alcanza: " + plata(saldo(c, m), m) + " en " + c.name + "."; return; }
          if (!aporte && disponible() + 0.005 < a) { err.textContent = "No alcanza: " + (usd ? "hay " + plata(dv.dolares, "USD") + " en Inversiones." : st.dest === "DISPONIBLE" ? "hay " + plata(dv.pesos) + " en Disponible." : "la cartera vale " + plata(cartera) + "."); return; }
          var f = { id: nuevoId("inv"), kind: st.kind, date: st.fecha, category: aCartera ? st.cat : "Ahorro", description: st.desc.trim(), amount: r2(a), accountId: c.id };
          if (usd) { f.currency = "USD"; f.rate = r2(tc); } else if (!aCartera) f.destino = "DISPONIBLE";
          aplicarInversion(f, 1);
          data.investments = (data.investments || []).concat([f]).sort(function (x, y) { return x.date < y.date ? 1 : x.date > y.date ? -1 : 0; });
          guardar(); cerrarHoja(); render();
          aviso((aporte ? "Aporte de " : "Retiro de ") + plata(a, m) + (aporte ? " desde " : " a ") + c.name + ".");
        }
      };
    }
    abrirHoja("", montar);
  }

  function hojaValorCartera() {
    abrirHoja("<h3>Valor actual de la cartera</h3><div class=\"chico\">Cuánto vale hoy lo que tenés invertido en acciones, bonos, fondos, cripto y otras inversiones. Lo de Disponible y Divisas no va acá: se suma solo.</div>" +
      '<label class="campo"><span>Valor de hoy</span><input id="vcMonto" inputmode="decimal" value="' + (data.portfolioValue > 0 ? esc(plano(data.portfolioValue)) : "") + '" placeholder="$ 0"></label>' +
      '<div class="muy-chico">Se guarda con fecha de hoy (' + fechaLarga(hoy()) + ").</div><div class=\"error\" id=\"vcError\"></div><button class=\"btn\" id=\"vcGuardar\">Guardar</button>", function (hoja) {
        hoja.querySelector("#vcGuardar").onclick = function () {
          var v = leerMonto(hoja.querySelector("#vcMonto").value);
          if (v == null || v < 0) { hoja.querySelector("#vcError").textContent = "Ingresá un valor válido."; return; }
          // Un valor de 0 equivale a "sin cartera": se borra también la fecha de valuación.
          data.portfolioValue = r2(v); data.portfolioValueDate = v > 0 ? hoy() : null;
          guardar(); cerrarHoja(); render(); aviso("Valor de la cartera actualizado.");
        };
      });
  }

  function hojaDetalleInversion(id) {
    var f = (data.investments || []).filter(function (x) { return x.id === id; })[0];
    if (!f) return;
    var aporte = f.kind === "APORTE";
    abrirHoja('<h3>' + (aporte ? "Aporte" : "Retiro") + "</h3>" +
      '<div class="clave"><span>Monto</span><span>' + plata(f.amount, f.currency) + "</span></div>" +
      (f.currency === "USD" && f.rate ? '<div class="clave"><span>Cotización</span><span>$' + montoTexto(f.rate) + '</span></div><div class="clave"><span>En pesos</span><span>' + plata(f.amount * f.rate) + "</span></div>" : "") +
      '<div class="clave"><span>Categoría</span><span>' + esc(f.category) + "</span></div>" +
      (f.description ? '<div class="clave"><span>Descripción</span><span>' + esc(f.description) + "</span></div>" : "") +
      (f.accountId ? '<div class="clave"><span>' + (aporte ? "Salió de" : "Fue a") + "</span><span>" + esc(cuenta(f.accountId) ? cuenta(f.accountId).name : "Cuenta borrada") + "</span></div>" : "") +
      '<div class="clave"><span>Fecha</span><span>' + fechaLarga(f.date) + '</span></div><button class="btn peligro" id="invBorrar">Eliminar</button>', function (hoja) {
        hoja.querySelector("#invBorrar").onclick = function () {
          // Si salió de una cuenta, se deshace solo este movimiento: vuelve la plata a la cuenta (o a la cartera).
          var c = f.accountId ? cuenta(f.accountId) : null, extra = "", m = f.currency === "USD" ? "USD" : "ARS", dispo = f.destino === "DISPONIBLE", donde = m === "USD" ? "Inversiones" : dispo ? "Disponible" : "la cartera";
          // Plata que ya se usó (dólares vendidos o retirados, pesos de Disponible gastados): borrar su aporte dejaría Inversiones en negativo.
          if ((m === "USD" || dispo) && aporte && divisasInversion(f.id).falta) { alert("No se puede borrar: " + (dispo ? "esos pesos ya se usaron o se retiraron de Disponible." : "esos dólares ya se vendieron o se retiraron de Inversiones.") + " Borrá primero esa operación."); return; }
          if (c) {
            extra = " Se deshace solo este movimiento: " + (aporte ? plata(f.amount, m) + " vuelven a " + c.name + " y salen de " + donde + "." : plata(f.amount, m) + " salen de " + c.name + " y vuelven a " + donde + ".");
            var queda = r2(saldo(c, m) + (aporte ? f.amount : -f.amount));
            if (queda < -0.005) extra += "\n\nAtención: el saldo de " + c.name + " quedará en " + plata(queda, m) + ".";
          }
          if (!confirm("¿Eliminar \"" + (f.description || f.category) + "\" de " + plata(f.amount, f.currency) + " del " + fechaLarga(f.date) + "?" + extra)) return;
          aplicarInversion(f, -1);
          data.investments = data.investments.filter(function (x) { return x.id !== id; });
          guardar(); cerrarHoja(); render(); aviso("Movimiento de inversión eliminado.");
        };
      });
  }

  // ---------- Movimientos agrupados por comercio y habituales (como Transactions.kt) ----------

  /** Clave para juntar movimientos repetidos: el mismo comercio o concepto, sin importar mayúsculas, tildes ni números. */
  function claveGrupo(t) { return claveComercio(t.name || "") || String(t.name || "").trim().toLowerCase(); }

  /** Los movimientos más repetidos por nombre, para cargarlos con un toque (el más reciente de cada uno). */
  function habituales(tipo) {
    var g = {};
    data.transactions.forEach(function (t) {
      if (t.type !== tipo || !String(t.name || "").trim()) return;
      var k = String(t.name).trim().toLowerCase();
      (g[k] = g[k] || []).push(t);
    });
    return Object.keys(g).map(function (k) { return g[k]; }).sort(function (a, b) {
      var ua = a.reduce(function (m, t) { return t.date > m ? t.date : m; }, ""), ub = b.reduce(function (m, t) { return t.date > m ? t.date : m; }, "");
      return b.length - a.length || (ub > ua ? 1 : ub < ua ? -1 : 0);
    }).map(function (l) { return l.reduce(function (m, t) { return t.date > m.date ? t : m; }, l[0]); }).slice(0, 6);
  }

  function listaAgrupada(txs) {
    var orden = [], g = {};
    txs.forEach(function (t) { var k = claveGrupo(t); if (!g[k]) { g[k] = []; orden.push(k); } g[k].push(t); });
    if (!orden.length) return "";
    return '<div class="lista">' + orden.slice(0, act.ver).map(function (k) {
      var l = g[k], u = l[0];
      if (l.length === 1) return filaMov(u, true);
      var gasto = u.type === "EXPENSE", suma = l.reduce(function (s, t) { return s + montoPesos(t); }, 0);
      return '<button class="mov" data-acc="grupo" data-k="' + esc(k) + '"><span style="position:relative;flex:none">' + iconoCat(u.category) +
        '<span class="insignia">' + l.length + "</span></span>" +
        '<span class="txt"><div class="nom">' + esc(u.name) + '</div><div class="sub">' + l.length + " movimientos · " + esc(u.category) + "</div></span>" +
        '<span class="der"><div class="m ' + (gasto ? "" : "ingreso") + '">' + plata(gasto ? -suma : suma, "ARS", !gasto) + '</div><div class="muy-chico">último ' + fechaCorta(u.date) + "</div></span></button>";
    }).join("") + "</div>" + (orden.length > act.ver ? '<button class="mas" data-acc="verMas">Ver más (' + (orden.length - act.ver) + ")</button>" : "");
  }

  /** Detalle de un grupo: total, promedio y todos los movimientos. Deslizar uno a la izquierda lo borra (con confirmación). */
  function hojaGrupo(clave) {
    var txs = movsActividad().filter(function (e) { return e.t && claveGrupo(e.t) === clave; }).map(function (e) { return e.t; });
    if (!txs.length) { cerrarHoja(); return; }
    var u = txs[0], gasto = u.type === "EXPENSE", total = txs.reduce(function (s, t) { return s + montoPesos(t); }, 0);
    var h = '<div style="text-align:center"><div style="display:flex;justify-content:center">' + iconoCat(u.category, 56) + '</div><div style="font-weight:600;margin-top:10px">' + esc(u.name) + "</div>" +
      '<div style="font-size:32px;font-weight:800;letter-spacing:-1px" class="' + (gasto ? "" : "ingreso") + '">' + plata(gasto ? -total : total, "ARS", !gasto) + '</div><div class="chico">' + (gasto ? "gastado" : "cobrado") + " en " + txs.length + " movimientos</div></div>" +
      '<div style="margin-top:14px"><div class="clave"><span>Promedio por movimiento</span><span>' + plata(total / txs.length) + '</span></div><div class="clave"><span>Categoría</span><span>' + esc(u.category) + "</span></div>" +
      '<div class="clave"><span>Primero</span><span>' + fechaLarga(txs[txs.length - 1].date) + '</span></div><div class="clave"><span>Último</span><span>' + fechaLarga(u.date) + "</span></div></div>" +
      '<div class="muy-chico" style="margin:14px 0 6px">Tocá un movimiento para verlo o editarlo; deslizalo a la izquierda para borrarlo.</div>' +
      txs.map(function (t) {
        return '<div class="filaD" data-tx="' + esc(t.id) + '"><div class="frente" data-acc="detalle" data-id="' + esc(t.id) + '" style="cursor:pointer"><span class="txt" style="flex:1;min-width:0"><div class="negrita" style="font-size:14px">' + fechaLarga(t.date) + '</div><div class="muy-chico">' + esc(t.category) + "</div></span>" +
          '<b class="' + (gasto ? "" : "ingreso") + '">' + plata(gasto ? -t.amount : t.amount, monedaTx(t), !gasto) + "</b></div></div>";
      }).join("");
    abrirHoja(h, function (hoja) {
      Array.prototype.forEach.call(hoja.querySelectorAll(".filaD"), function (fila) {
        var frente = fila.querySelector(".frente"), id = fila.getAttribute("data-tx");
        arrastrable(frente, function (dx) {
          dx = Math.min(0, dx);
          frente.style.transform = "translateX(" + dx + "px)";
          fila.classList.toggle("izq", dx < 0);
        }, function (dx) {
          frente.style.transform = ""; fila.classList.remove("izq");
          if (dx < -fila.offsetWidth * 0.3) {
            var t = data.transactions.filter(function (x) { return x.id === id; })[0];
            // No se borra solo: se pide confirmación y la fila vuelve a su lugar.
            if (t && confirm("¿Borrar \"" + t.name + "\" de " + plata(t.amount, monedaTx(t)) + " del " + fechaLarga(t.date) + "? El saldo de la cuenta se ajusta.")) {
              borrarMov(id); render(); aviso("Movimiento borrado."); hojaGrupo(clave);
            }
          }
        });
      });
    });
  }

  // ---------- Informe para compartir (como buildReport de ReportsScreen.kt) ----------

  function textoInforme(mes) {
    var real = act.real, ing = totalMes("INCOME", mes, real), gas = totalMes("EXPENSE", mes, real), cats = porCategoria("EXPENSE", mes, real);
    var ten = tenencias(), l = [];
    l.push("📊 Informe financiero — " + mesNombre(mes) + (real ? " (en pesos de hoy)" : ""));
    l.push("Generado el " + fechaLarga(hoy()));
    l.push("");
    l.push("Patrimonio total: " + plata(ten.pesos + ten.dolares * data.usdRate));
    l.push("Ingresos del mes: " + plata(ing));
    l.push("Gastos del mes: " + plata(gas));
    l.push("Saldo neto: " + plata(ing - gas, "ARS", true));
    if (ing > 0) l.push("Tasa de ahorro: " + pct((ing - gas) / ing * 100));
    if (cats.length) l.push("Mayor rubro: " + cats[0][0] + " (" + plata(cats[0][1]) + ")");
    l.push("");
    l.push("Gastos por categoría:");
    cats.forEach(function (c) { l.push("  • " + c[0] + ": " + plata(c[1])); });
    l.push("");
    l.push("Cuentas:");
    data.accounts.forEach(function (a) { l.push("  • " + a.name + ": " + textoSaldo(a) + (a.exclude ? " (no suma)" : "")); });
    return l.join("\n");
  }
  function compartirInforme() {
    var mes = act.mes, titulo = "Informe financiero " + mesNombre(mes), texto = textoInforme(mes);
    if (navigator.share) { navigator.share({ title: titulo, text: texto }).catch(function () {}); return; }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(texto).then(function () { aviso("Informe copiado: pegalo donde quieras."); }, function () { mostrarTexto(); });
    } else mostrarTexto();
    function mostrarTexto() {
      abrirHoja("<h3>" + esc(titulo) + '</h3><textarea readonly style="width:100%;min-height:300px;border:0;border-radius:14px;padding:12px;background:var(--variant);font-size:14px">' + esc(texto) + "</textarea>");
    }
  }

  // ---------- Lector de tickets (foto → compra con todos sus productos) ----------
  // La foto la lee Tesseract.js (OCR en el teléfono, se baja solo la primera vez que se usa) y los productos
  // los saca el mismo lector de tickets de Android (ReceiptParser, en lectores.js → leerTicket).
  var tesseractP = null;
  function cargarTesseract() {
    if (!tesseractP) tesseractP = cargarScript("https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js").then(function () {
      if (!window.Tesseract) throw new Error("ocr");
      return window.Tesseract;
    }).catch(function (e) { tesseractP = null; throw e; });
    return tesseractP;
  }
  /** Achica la foto (las del iPhone son enormes) y respeta la orientación: así el OCR es más rápido. */
  function fotoAchicada(archivo) {
    return new Promise(function (ok, mal) {
      var url = URL.createObjectURL(archivo), img = new Image();
      img.onload = function () {
        var max = 2000, k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
        var c = document.createElement("canvas");
        c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        ok(c);
      };
      img.onerror = function () { URL.revokeObjectURL(url); mal(new Error("No se pudo abrir la foto.")); };
      img.src = url;
    });
  }
  /** Devuelve {comercio, fecha, total, productos: [{name, amount, quantity}]} o falla con un mensaje para el usuario. */
  function leerTicketDeFoto(archivo, alAvanzar) {
    return Promise.all([cargarLectores(), cargarTesseract(), fotoAchicada(archivo)]).then(function (x) {
      return x[1].recognize(x[2], "spa", { logger: function (m) { if (alAvanzar && m.status === "recognizing text") alAvanzar(Math.round(m.progress * 100)); } }).then(function (r) {
        var palabras = (r.data.words || []).filter(function (w) { return w.text && w.text.trim(); }).map(function (w) {
          return { t: w.text, x0: w.bbox.x0, x1: w.bbox.x1, top: w.bbox.y0, bottom: w.bbox.y1 };
        });
        if (!palabras.length) throw new Error("No se encontró texto en la foto. Probá con más luz y el ticket derecho.");
        return JSON.parse(x[0].leerTicket(JSON.stringify(palabras)));
      });
    });
  }

  // ---------- Hoja: nuevo / editar movimiento ----------

  function hojaMovimiento(opc) {
    var ed = opc.editar || null;
    var st = {
      tipo: ed ? ed.type : (opc.tipo || "EXPENSE"),
      monto: ed ? plano(ed.amount) : (opc.monto || ""),
      nombre: ed ? ed.name : (opc.nombre || ""),
      cat: ed ? ed.category : (opc.cat || null),
      catTocada: !!(ed || opc.cat),
      cuenta: ed ? ed.accountId : (opc.cuenta || (cuentaParaCargar() || {}).id),
      fecha: ed ? ed.date : hoy(),
      comentario: ed ? (ed.comment || "") : "",
      // Moneda del movimiento y cotización del dólar de ese día (automática o a mano).
      moneda: ed ? monedaTx(ed) : (opc.moneda || monedasDe(cuenta(opc.cuenta || (cuentaParaCargar() || {}).id))[0]),
      casa: ed && ed.rateSource ? (ed.rateSource === "manual" ? "" : ed.rateSource) : (data.usdAuto || "oficial"),
      cotiz: ed && ed.rate ? ed.rate : null,
      cotizFecha: null,
      cotizManual: ed && ed.rateSource === "manual" && ed.rate ? plano(ed.rate) : "",
      cotizEstado: "",
      monedaTocada: !!(ed || opc.moneda),
      items: ed && ed.items ? ed.items.map(function (i) { return { name: i.name, amount: i.amount, quantity: i.quantity == null ? 1 : i.quantity }; }) : []
    };
    if (!st.cat) st.cat = sugerir(st.nombre, st.tipo);

    /** Hace falta cotización si el movimiento es en dólares o si la cuenta está en otra moneda. */
    function usaCotiz() { var a = cuenta(st.cuenta); return st.moneda === "USD" || (a && !esMixta(a) && a.currency !== st.moneda); }
    /** Siempre se puede cargar en pesos o en dólares: si la cuenta es de la otra moneda, se convierte sola
        con la cotización elegida (la de la cuenta va primero). */
    function monedasPosibles() { return monedasDe(cuenta(st.cuenta))[0] === "USD" ? ["USD", "ARS"] : ["ARS", "USD"]; }
    function cotizActual() { return st.casa ? st.cotiz : leerMonto(st.cotizManual); }
    function mostrarCotiz(hoja) {
      var c = hoja.querySelector("#hCotiz");
      if (c) c.textContent = st.cotizEstado === "buscando" ? "Buscando la cotización…" : st.cotizEstado === "error" ? "No se pudo traer la cotización (sin conexión). Elegí Manual y cargala a mano." :
        st.cotiz ? "Dólar " + nombreDolarMin(st.casa) + ": $" + montoTexto(st.cotiz) + (st.cotizFecha && st.cotizFecha !== st.fecha ? " (del " + fechaLarga(st.cotizFecha) + ", último día hábil)" : "") : "";
      var e = hoja.querySelector("#hEquiv"), v = leerMonto(st.monto), k = cotizActual(), a = cuenta(st.cuenta);
      if (!e) return;
      if (!(v > 0) || !(k > 0)) { e.textContent = ""; return; }
      var pesos = st.moneda === "USD" ? v * k : v, dolares = st.moneda === "USD" ? v : v / k;
      e.innerHTML = "= <b>" + plata(pesos) + "</b> · " + plata(dolares, "USD") +
        (a && !esMixta(a) && a.currency !== st.moneda ? '<br><span class="muy-chico">' + (st.tipo === "EXPENSE" ? "Se descuentan " : "Se suman ") + plata(a.currency === "USD" ? dolares : pesos, a.currency) + (st.tipo === "EXPENSE" ? " de " : " a ") + esc(a.name) + "</span>" : "");
    }
    function pedirCotiz(hoja) {
      if (!usaCotiz() || !st.casa) return;
      var casa = st.casa, fecha = st.fecha;
      st.cotizEstado = "buscando"; mostrarCotiz(hoja);
      cotizacionDe(fecha, casa).then(function (x) {
        if (st.casa !== casa || st.fecha !== fecha) return;
        st.cotiz = r2(x.valor); st.cotizFecha = x.fecha; st.cotizEstado = ""; mostrarCotiz(hoja);
      }).catch(function () { if (st.casa === casa && st.fecha === fecha) { st.cotizEstado = "error"; mostrarCotiz(hoja); } });
    }

    function html() {
      var gasto = st.tipo === "EXPENSE";
      var acento = gasto ? "var(--expense)" : "var(--income)";
      var h = (ed ? "<h3>Editar " + (gasto ? "gasto" : "ingreso") + "</h3>" :
        '<div class="segmento" style="margin-bottom:6px"><button data-h="tipo" data-v="EXPENSE" class="' + (gasto ? "sel" : "") + '">Gasto</button><button data-h="tipo" data-v="INCOME" class="' + (gasto ? "" : "sel") + '">Ingreso</button></div>');
      // Lectura de tickets: la foto se convierte en una compra con todos sus productos (como en Android).
      if (gasto && !ed) {
        h += '<div class="dos" style="gap:8px;margin-top:8px"><label class="btn suave btnFoto">' + ICON_T.camara + ' Foto del ticket<input type="file" accept="image/*" capture="environment" id="hFoto" class="oculto"></label>' +
          '<label class="btn suave btnFoto">' + ICON_T.imagen + ' Elegir foto<input type="file" accept="image/*" id="hGaleria" class="oculto"></label></div>' +
          '<div class="chico" id="hTicket" style="margin-top:6px">' + esc(st.ticketEstado || "") + "</div>";
      }
      h += '<div class="segmento chicoSeg" style="margin-top:8px"><button data-h="moneda" data-v="ARS" class="' + (st.moneda === "ARS" ? "sel" : "") + '">$ Pesos</button><button data-h="moneda" data-v="USD" class="' + (st.moneda === "USD" ? "sel" : "") + '">US$ Dólares</button></div>';
      h += '<div class="montoGrande"><div class="chico">Monto en ' + (st.moneda === "USD" ? "dólares" : "pesos") + '</div><input id="hMonto" inputmode="decimal" placeholder="' + (st.moneda === "USD" ? "US$ 0" : "$ 0") + '" value="' + esc(st.monto) + '" autocomplete="off"><div class="chico" id="hCalc"></div></div>';
      if (usaCotiz()) {
        var ac = cuenta(st.cuenta), convierte = ac && !esMixta(ac) && ac.currency !== st.moneda;
        h += '<div class="detalle" style="margin-top:4px"><div class="entre"><b style="font-size:14px">' + (convierte ? "Se pasa a " + (ac.currency === "USD" ? "dólares" : "pesos") + " con el dólar de ese día" : "Dólar de ese día") + "</b>" + '<span class="muy-chico">' + fechaLarga(st.fecha) + "</span></div>" +
          '<div class="chips" style="margin-top:8px">' + DOLARES.map(function (o) {
            return '<button class="chip' + (st.casa === o[0] ? " sel" : "") + '" data-h="casa" data-v="' + o[0] + '">' + o[1] + "</button>";
          }).join("") + "</div>" +
          (st.casa ? '<div class="chico" id="hCotiz" style="margin-top:8px"></div>'
            : '<label class="campo" style="background:var(--surface)"><span>Pesos por dólar</span><input id="hCotizManual" inputmode="decimal" value="' + esc(st.cotizManual) + '" placeholder="Ej: 1.650"></label>') +
          '<div class="chico" id="hEquiv" style="margin-top:6px"></div></div>';
      }
      h += '<label class="campo"><span>Comercio o concepto</span><input id="hNombre" value="' + esc(st.nombre) + '" autocomplete="off" autocapitalize="sentences" placeholder="Ej: Supermercado"></label>';
      h += '<div class="chico" style="margin:12px 0 8px;font-weight:600;color:var(--fg)">Categoría</div><div class="chips" style="--acento:' + acento + '">' +
        categorias(st.tipo).map(function (c) { return '<button class="chip' + (c === st.cat ? " sel" : "") + '" data-h="cat" data-v="' + esc(c) + '"><span class="punto" style="background:' + colorCat(c) + '"></span>' + esc(c) + "</button>"; }).join("") +
        '<button class="chip" data-h="nuevaCat">+ Crear</button></div>';
      h += '<label class="campo"><span>' + (gasto ? "Cuenta de débito" : "Cuenta de destino") + '</span><select id="hCuenta">' + data.accounts.map(function (a) {
        return '<option value="' + esc(a.id) + '"' + (a.id === st.cuenta ? " selected" : "") + ">" + esc(a.name) + " · " + textoSaldo(a) + "</option>";
      }).join("") + "</select></label>";
      h += '<div class="entre" style="margin-top:12px"><b class="chico" style="color:var(--fg)">Fecha · ' + fechaLarga(st.fecha) + '</b></div><div class="chips" style="margin-top:8px">' +
        '<button class="chip' + (st.fecha === hoy() ? " sel" : "") + '" data-h="fecha" data-v="' + hoy() + '">Hoy</button>' +
        '<button class="chip' + (st.fecha === sumarDias(hoy(), -1) ? " sel" : "") + '" data-h="fecha" data-v="' + sumarDias(hoy(), -1) + '">Ayer</button>' +
        '<label class="chip" style="position:relative">Elegir…<input id="hFecha" type="date" value="' + st.fecha + '" max="' + hoy() + '" style="position:absolute;inset:0;opacity:0;width:100%"></label></div>';
      h += '<label class="campo"><span>Comentario (opcional)</span><textarea id="hComentario" rows="2">' + esc(st.comentario) + "</textarea></label>";
      if (st.items.length) {
        var suma = 0; st.items.forEach(function (i) { suma += i.amount; });
        h += '<div class="detalle"><b style="font-size:14px">Productos del ticket</b>' + st.items.map(function (i, k) {
          return '<div class="fila-p"><button data-h="item" data-v="' + k + '" style="text-align:left;flex:1">' + esc(i.name) + (i.quantity !== 1 ? ' <span class="muy-chico">× ' + plano(i.quantity) + "</span>" : "") + "</button><b>" + plata(i.amount) + '</b><button data-h="quitarItem" data-v="' + k + '" class="gasto" style="padding:0 4px">✕</button></div>';
        }).join("") + '<button class="link" data-h="item" data-v="-1" style="margin-top:6px">+ Agregar producto</button>' +
          '<div class="muy-chico" style="margin-top:6px">Suman ' + plata(suma) + "</div></div>";
      }
      h += '<div class="error" id="hError"></div><button class="btn" id="hGuardar">' + (ed ? "Guardar cambios" : gasto ? "Guardar gasto" : "Guardar ingreso") + "</button>";
      return h;
    }

    function montar(hoja) {
      hoja.innerHTML = '<div class="asa"></div>' + html();
      var monto = hoja.querySelector("#hMonto"), nombre = hoja.querySelector("#hNombre");
      function calc() {
        var v = leerMonto(monto.value);
        hoja.querySelector("#hCalc").textContent = esExpresion(monto.value) && v != null ? "= " + plata(v) : "";
      }
      calc();
      monto.oninput = function () { st.monto = monto.value; calc(); mostrarCotiz(hoja); };
      var manual = hoja.querySelector("#hCotizManual");
      if (manual) manual.oninput = function () { st.cotizManual = manual.value; mostrarCotiz(hoja); };
      // Editando: se mantiene la cotización guardada salvo que se cambie la fecha o el tipo de dólar.
      if (usaCotiz() && st.casa && !(ed && st.cotiz && st.fecha === ed.date && st.casa === ed.rateSource)) pedirCotiz(hoja);
      else mostrarCotiz(hoja);
      nombre.oninput = function () {
        st.nombre = nombre.value;
        if (!st.catTocada) {
          var s = sugerir(st.nombre, st.tipo);
          if (s !== st.cat) {
            st.cat = s;
            var chips = hoja.querySelectorAll('[data-h="cat"]');
            for (var i = 0; i < chips.length; i++) chips[i].classList.toggle("sel", chips[i].getAttribute("data-v") === s);
          }
        }
      };
      hoja.querySelector("#hCuenta").onchange = function (e) {
        st.cuenta = e.target.value;
        // La moneda sigue a la cuenta elegida, salvo que se haya elegido a mano (si no coincide, se convierte).
        if (!st.monedaTocada) st.moneda = monedasDe(cuenta(st.cuenta))[0];
        montar(hoja);
      };
      hoja.querySelector("#hComentario").oninput = function (e) { st.comentario = e.target.value; };
      Array.prototype.forEach.call(hoja.querySelectorAll("#hFoto, #hGaleria"), function (inp) {
        inp.onchange = function () {
          var archivo = inp.files && inp.files[0];
          inp.value = "";
          if (!archivo) return;
          var estado = function (t) { st.ticketEstado = t; var el = hoja.querySelector("#hTicket"); if (el) el.textContent = t; };
          estado("Leyendo el ticket… Buscando productos y precios. Puede tardar unos segundos.");
          leerTicketDeFoto(archivo, function (p) { estado("Leyendo el ticket… " + p + "%"); }).then(function (r) {
            if (hojaAbierta !== hoja) return;
            st.ticketEstado = "";
            var prods = (r.productos || []).map(function (i) { return { name: i.name, amount: r2(i.amount), quantity: i.quantity == null ? 1 : i.quantity }; });
            var suma = prods.reduce(function (s, i) { return s + i.amount; }, 0);
            var total = r.total > 0 ? r.total : suma;
            if (!(total > 0) && !prods.length) { aviso("No se encontraron productos ni el total. Probá con otra foto."); montar(hoja); return; }
            st.items = prods;
            if (total > 0) st.monto = plano(r2(total));
            if (r.comercio) { st.nombre = r.comercio; if (!st.catTocada) st.cat = sugerir(st.nombre, st.tipo); }
            if (r.fecha && /^\d{4}-\d{2}-\d{2}$/.test(r.fecha) && r.fecha <= hoy()) { st.fecha = r.fecha; st.cotiz = null; }
            montar(hoja);
            aviso("Ticket leído: " + prods.length + " productos. Revisá y tocá Guardar gasto.");
          }).catch(function (e) {
            if (hojaAbierta !== hoja) return;
            estado("");
            aviso(e && /^No se/.test(e.message) ? e.message : "No se pudo leer el ticket (¿hay conexión?). Probá de nuevo o cargalo a mano.");
          });
        };
      });
      hoja.querySelector("#hFecha").onchange = function (e) { if (e.target.value) { st.fecha = e.target.value; st.cotiz = null; montar(hoja); } };
      hoja.onclick = function (e) {
        var b = e.target.closest ? e.target.closest("[data-h]") : null;
        if (!b) return;
        var h = b.getAttribute("data-h"), v = b.getAttribute("data-v");
        if (h === "tipo") { st.tipo = v; if (!st.catTocada) st.cat = sugerir(st.nombre, st.tipo); else if (categorias(v).indexOf(st.cat) < 0) { st.cat = sugerir(st.nombre, v); st.catTocada = false; } montar(hoja); }
        else if (h === "cat") { st.cat = v; st.catTocada = true; montar(hoja); }
        else if (h === "fecha") { st.fecha = v; st.cotiz = null; montar(hoja); }
        else if (h === "moneda") { st.moneda = v; st.monedaTocada = true; montar(hoja); }
        else if (h === "casa") { st.casa = v; st.cotiz = null; montar(hoja); }
        else if (h === "nuevaCat") {
          var n = prompt("Nombre de la nueva categoría");
          if (n && n.trim()) { var c = agregarCategoria(st.tipo, n); if (c) { st.cat = c; st.catTocada = true; } montar(hoja); }
        } else if (h === "quitarItem") { st.items.splice(+v, 1); montar(hoja); }
        else if (h === "item") {
          var k = +v, it = k >= 0 ? st.items[k] : null;
          var nom = prompt("Producto", it ? it.name : "");
          if (nom == null || !nom.trim()) return;
          var pr = leerMonto(prompt("Precio (negativo si es descuento)", it ? plano(it.amount) : ""));
          if (pr == null) { aviso("Precio inválido."); return; }
          var nuevo = { name: nom.trim(), amount: r2(pr), quantity: it ? it.quantity : 1 };
          if (it) st.items[k] = nuevo; else st.items.push(nuevo);
          montar(hoja);
        }
      };
      hoja.querySelector("#hGuardar").onclick = function () {
        var v = leerMonto(st.monto);
        var err = hoja.querySelector("#hError");
        if (v == null || !(v > 0)) { err.textContent = "Ingresá un monto mayor a cero."; monto.focus(); return; }
        if (!st.cuenta || !cuenta(st.cuenta)) { err.textContent = "Elegí una cuenta."; return; }
        var nombreFinal = st.nombre.trim() || st.cat;
        var k = cotizActual();
        if (usaCotiz() && !(k > 0)) { err.textContent = st.cotizEstado === "buscando" ? "Esperá un segundo: se está buscando la cotización." : "Falta la cotización del dólar."; return; }
        var t = {
          id: ed ? ed.id : nuevoId("tx"), type: st.tipo, name: nombreFinal, amount: r2(v), category: st.cat,
          accountId: st.cuenta, date: st.fecha, comment: st.comentario.trim(), currency: st.moneda
        };
        if (usaCotiz()) { t.rate = r2(k); t.rateSource = st.casa || "manual"; }
        if (ed && ed.externalId) t.externalId = ed.externalId;
        if (st.items.length) t.items = st.items;
        if (ed) { editarMov(t); aviso("Cambios guardados."); }
        else { agregarMov(t); aviso((st.tipo === "EXPENSE" ? "Gasto" : "Ingreso") + " de " + plata(t.amount, t.currency) + " guardado."); }
        cerrarHoja();
        render();
      };
    }
    abrirHoja("", montar);
  }

  /** Hoja para crear o editar un recurrente. */
  function hojaRecurrente(id) {
    var ed = id ? data.recurrentes.filter(function (r) { return r.id === id; })[0] : null;
    var c0 = ed ? ed.accountId : (cuentaParaCargar() || data.accounts[0] || {}).id;
    var st = {
      tipo: ed ? ed.type : "EXPENSE", monto: ed ? plano(ed.amount) : "", nombre: ed ? ed.name : "",
      cat: ed ? ed.category : null, catTocada: !!ed, cuenta: c0, moneda: ed ? ed.currency : monedasDe(cuenta(c0))[0],
      regla: ed ? ed.regla : "DIA", n: ed ? ed.n : +hoy().slice(8, 10), recordar: ed && ed.recordar ? ed.recordar.slice() : [], hora: ed ? horaRec(ed) : "09:00", horaAviso: ed ? horaAviso(ed) : "09:00"
    };
    if (!st.cat) st.cat = sugerir(st.nombre, st.tipo);
    function borrador() { return { hora: st.hora, regla: st.regla, n: st.n, desde: ed ? ed.desde : sumarDias(hoy(), 1), ultima: ed ? ed.ultima : null }; }

    function html() {
      var gasto = st.tipo === "EXPENSE", ms = monedasDe(cuenta(st.cuenta));
      if (ms.indexOf(st.moneda) < 0) st.moneda = ms[0];
      var h = "<h3>" + (ed ? "Editar recurrente" : "Nuevo recurrente") + "</h3>" +
        '<div class="segmento" style="margin-top:8px"><button data-h="tipo" data-v="EXPENSE" class="' + (gasto ? "sel" : "") + '">Gasto</button><button data-h="tipo" data-v="INCOME" class="' + (gasto ? "" : "sel") + '">Ingreso</button></div>';
      if (ms.length > 1) h += '<div class="segmento chicoSeg" style="margin-top:8px"><button data-h="moneda" data-v="ARS" class="' + (st.moneda === "ARS" ? "sel" : "") + '">$ Pesos</button><button data-h="moneda" data-v="USD" class="' + (st.moneda === "USD" ? "sel" : "") + '">US$ Dólares</button></div>';
      h += '<div class="montoGrande"><div class="chico">Monto en ' + (st.moneda === "USD" ? "dólares" : "pesos") + '</div><input id="rMonto" inputmode="decimal" placeholder="' + (st.moneda === "USD" ? "US$ 0" : "$ 0") + '" value="' + esc(st.monto) + '" autocomplete="off"></div>';
      h += '<label class="campo"><span>Concepto</span><input id="rNombre" value="' + esc(st.nombre) + '" autocomplete="off" autocapitalize="sentences" placeholder="' + (gasto ? "Ej: Alquiler" : "Ej: Sueldo") + '"></label>';
      h += '<div class="chico" style="margin:12px 0 8px;font-weight:600;color:var(--fg)">Categoría</div><div class="chips" style="--acento:' + (gasto ? "var(--expense)" : "var(--income)") + '">' +
        categorias(st.tipo).map(function (c) { return '<button class="chip' + (c === st.cat ? " sel" : "") + '" data-h="cat" data-v="' + esc(c) + '"><span class="punto" style="background:' + colorCat(c) + '"></span>' + esc(c) + "</button>"; }).join("") + "</div>";
      h += '<label class="campo"><span>' + (gasto ? "Cuenta de débito" : "Cuenta de destino") + '</span><select id="rCuenta">' + data.accounts.map(function (a) {
        return '<option value="' + esc(a.id) + '"' + (a.id === st.cuenta ? " selected" : "") + ">" + esc(a.name) + " · " + textoSaldo(a) + "</option>";
      }).join("") + "</select></label>";
      var opciones = st.regla === "HABIL" ? // Hasta 23: es lo máximo que puede tener un mes (31 días, empezando un lunes y sin feriados).
        Array.apply(null, Array(23)).map(function (x, k) { return [k + 1, ordinal(k + 1) + " día hábil" + (k + 1 > 18 ? " (o el último hábil del mes)" : "")]; })
        : Array.apply(null, Array(31)).map(function (x, k) { return [k + 1, "Día " + (k + 1) + (k + 1 > 28 ? " (o el último del mes)" : "")]; });
      h += '<div class="chico" style="margin:12px 0 8px;font-weight:600;color:var(--fg)">Todos los meses</div>' +
        '<div class="segmento chicoSeg"><button data-h="regla" data-v="DIA" class="' + (st.regla === "DIA" ? "sel" : "") + '">Día del mes</button><button data-h="regla" data-v="HABIL" class="' + (st.regla === "HABIL" ? "sel" : "") + '">Día hábil</button></div>' +
        '<label class="campo"><span>' + (st.regla === "HABIL" ? "Qué día hábil (sin fines de semana ni feriados)" : "Qué día") + '</span><select id="rN">' + opciones.map(function (o) {
          return '<option value="' + o[0] + '"' + (o[0] === st.n ? " selected" : "") + ">" + o[1] + "</option>";
        }).join("") + "</select></label>" +
        '<label class="campo"><span>Hora</span><input id="rHora" type="time" value="' + st.hora + '"></label>';
      h += '<div class="chico" style="margin:12px 0 8px;font-weight:600;color:var(--fg)">Recordatorio</div><div class="chips">' + RECORDAR.map(function (o) {
        return '<button class="chip' + (st.recordar.indexOf(o[0]) >= 0 ? " sel" : "") + '" data-h="recordar" data-v="' + o[0] + '">' + o[1] + "</button>";
      }).join("") + "</div>" +
        (st.recordar.length ? '<label class="campo"><span>Hora del recordatorio</span><input id="rHoraAviso" type="time" value="' + st.horaAviso + '"></label>' : "");
      var px = proximaRec(borrador());
      h += '<div class="chico" id="rProxima">' + (px ? "Próxima vez: " + fechaLarga(px) + " a las " + st.hora + (gasto ? ". Si ese día no hay saldo en la cuenta, no se carga y te avisa." : ". Se carga sola y te avisa.") : "") + "</div>";
      h += '<div class="error" id="rError"></div><button class="btn" id="rGuardar">' + (ed ? "Guardar cambios" : "Guardar") + "</button>";
      if (ed) h += '<button class="btn peligro" id="rBorrar" style="margin-top:10px">Eliminar recurrente</button><div class="muy-chico" style="margin-top:6px;text-align:center">Lo que ya se cargó queda en Actividad.</div>';
      return h;
    }

    function montar(hoja) {
      hoja.innerHTML = '<div class="asa"></div>' + html();
      hoja.querySelector("#rMonto").oninput = function (e) { st.monto = e.target.value; };
      hoja.querySelector("#rNombre").oninput = function (e) {
        st.nombre = e.target.value;
        if (!st.catTocada) { st.cat = sugerir(st.nombre, st.tipo); Array.prototype.forEach.call(hoja.querySelectorAll('[data-h="cat"]'), function (c) { c.classList.toggle("sel", c.getAttribute("data-v") === st.cat); }); }
      };
      hoja.querySelector("#rCuenta").onchange = function (e) { st.cuenta = e.target.value; montar(hoja); };
      hoja.querySelector("#rN").onchange = function (e) { st.n = +e.target.value; montar(hoja); };
      hoja.querySelector("#rHora").onchange = function (e) { if (/^\d{2}:\d{2}/.test(e.target.value)) { st.hora = e.target.value.slice(0, 5); montar(hoja); } };
      var ha = hoja.querySelector("#rHoraAviso");
      if (ha) ha.onchange = function (e) { if (/^\d{2}:\d{2}/.test(e.target.value)) st.horaAviso = e.target.value.slice(0, 5); };
      hoja.onclick = function (e) {
        var b = e.target.closest ? e.target.closest("[data-h]") : null;
        if (!b) return;
        var h = b.getAttribute("data-h"), v = b.getAttribute("data-v");
        if (h === "tipo") { st.tipo = v; if (!st.catTocada || categorias(v).indexOf(st.cat) < 0) { st.cat = sugerir(st.nombre, v); st.catTocada = false; } montar(hoja); }
        else if (h === "cat") { st.cat = v; st.catTocada = true; montar(hoja); }
        else if (h === "moneda") { st.moneda = v; montar(hoja); }
        else if (h === "recordar") { var k = +v, i = st.recordar.indexOf(k); if (i >= 0) st.recordar.splice(i, 1); else st.recordar.push(k); st.recordar.sort(function (a, b) { return a - b; }); montar(hoja); }
        else if (h === "regla") { st.regla = v; st.n = v === "HABIL" ? 1 : +hoy().slice(8, 10); montar(hoja); }
      };
      hoja.querySelector("#rGuardar").onclick = function () {
        var v = leerMonto(st.monto), err = hoja.querySelector("#rError");
        if (v == null || !(v > 0)) { err.textContent = "Ingresá un monto mayor a cero."; return; }
        if (!cuenta(st.cuenta)) { err.textContent = "Elegí una cuenta."; return; }
        var r = ed || { id: nuevoId("rec"), desde: sumarDias(hoy(), 1), ultima: null };   // empieza mañana: lo de hoy se carga a mano
        r.type = st.tipo; r.amount = r2(v); r.name = st.nombre.trim() || st.cat; r.category = st.cat;
        r.accountId = st.cuenta; r.currency = st.moneda; r.regla = st.regla; r.n = st.n; r.recordar = st.recordar.slice(); r.hora = st.hora; r.horaAviso = st.horaAviso;
        delete r.falta;
        if (!ed) data.recurrentes.push(r);
        guardar();
        cerrarHoja();
        render();
        aviso(ed ? "Cambios guardados." : "Recurrente guardado. Próxima vez: " + fechaLarga(proximaRec(r) || hoy()) + ".");
        // La primera vez se pide permiso para avisar con una notificación (el pedido tiene que salir de un toque).
        if ("Notification" in window && Notification.permission === "default") try { Notification.requestPermission(); } catch (e) {}
        procesarRecurrentes();
      };
      var borrar = hoja.querySelector("#rBorrar");
      if (borrar) borrar.onclick = function () {
        if (!confirm("¿Eliminar \"" + ed.name + "\"? Deja de cargarse todos los meses.")) return;
        data.recurrentes = data.recurrentes.filter(function (r) { return r.id !== ed.id; });
        guardar(); cerrarHoja(); render(); aviso("Recurrente eliminado.");
      };
    }
    abrirHoja("", montar);
  }

  function agregarCategoria(tipo, nombre) {
    var limpio = nombre.trim();
    if (!limpio) return null;
    var exist = categorias(tipo).filter(function (c) { return c.toLowerCase() === limpio.toLowerCase(); });
    if (exist.length) return exist[0];
    (tipo === "EXPENSE" ? data.customExpense : data.customIncome).push(limpio);
    guardar();
    return limpio;
  }

  // ---------- Hoja: detalle ----------

  function hojaDetalle(id) {
    var t = null;
    data.transactions.forEach(function (x) { if (x.id === id) t = x; });
    if (!t) return;
    var a = cuenta(t.accountId), gasto = t.type === "EXPENSE", mon = monedaTx(t);
    var h = '<div style="text-align:center"><div style="display:flex;justify-content:center">' + iconoCat(t.category, 56) + "</div>" +
      '<div style="font-weight:600;margin-top:10px">' + esc(t.name) + '</div><div style="font-size:34px;font-weight:800;letter-spacing:-1px" class="' + (gasto ? "" : "ingreso") + '">' + plata(gasto ? -t.amount : t.amount, mon, !gasto) + "</div></div>";
    h += '<div style="margin-top:14px"><div class="clave"><span>Tipo</span><span>' + (gasto ? "Gasto" : "Ingreso") + '</span></div><div class="clave"><span>Categoría</span><span>' + esc(t.category) + "</span></div>" +
      '<div class="clave"><span>Cuenta</span><span>' + esc(a ? a.name : "—") + '</span></div><div class="clave"><span>Fecha</span><span>' + fechaLarga(t.date) + "</span></div>" +
      (mon === "USD" || (a && !esMixta(a) && a.currency !== mon) ? '<div class="clave"><span>Cotización</span><span>' + (t.rateSource && t.rateSource !== "manual" ? "Dólar " + nombreDolarMin(t.rateSource) + " " : "") + "$" + montoTexto(cotizTx(t)) + "</span></div>" +
        '<div class="clave"><span>En pesos</span><span>' + plata(montoPesos(t)) + "</span></div>" : "") +
      (t.comment ? '<div class="clave"><span>Comentario</span><span>' + esc(t.comment) + "</span></div>" : "") + "</div>";
    if (t.items && t.items.length) {
      var suma = 0; t.items.forEach(function (i) { suma += i.amount; });
      var resto = r2(t.amount - suma);
      h += '<div class="detalle"><b style="font-size:14px">Detalle · ' + t.items.length + " productos</b>" + t.items.map(function (i) {
        return '<div class="fila-p"><span>' + esc(i.name) + (i.quantity !== 1 ? ' <span class="muy-chico">× ' + plano(i.quantity) + "</span>" : "") + '</span><b class="' + (i.amount < 0 ? "ingreso" : "") + '">' + plata(i.amount, mon, i.amount < 0) + "</b></div>";
      }).join("") + (Math.abs(resto) >= 0.01 ? '<div class="fila-p" style="color:var(--warning)"><i>' + (resto > 0 ? "Sin detallar" : "Productos de más") + "</i><b>" + plata(resto, mon, resto < 0) + "</b></div>" : "") + "</div>";
    }
    h += '<div class="botones"><button class="btn suave" data-d="editar">Editar</button><button class="btn suave" data-d="repetir">Repetir</button><button class="btn peligro" data-d="borrar">Borrar</button></div>';
    abrirHoja(h, function (hoja) {
      hoja.onclick = function (e) {
        var b = e.target.closest ? e.target.closest("[data-d]") : null;
        if (!b) return;
        var d = b.getAttribute("data-d");
        if (d === "editar") hojaMovimiento({ editar: t });
        else if (d === "repetir") hojaMovimiento({ tipo: t.type, monto: plano(t.amount), nombre: t.name, cat: t.category, cuenta: t.accountId, moneda: monedaTx(t) });
        else if (d === "borrar") {
          var ojo = avisoNegativo([t.accountId], function () { aplicar(t, -1); }, function () { aplicar(t, 1); });
          if (!confirm("¿Borrar " + (gasto ? "el gasto" : "el ingreso") + " \"" + t.name + "\" de " + plata(t.amount, mon) + "? Se deshace solo este movimiento; lo que hiciste después queda igual." + ojo)) return;
          borrarMov(t.id); cerrarHoja(); render(); aviso("Movimiento borrado.");
        }
      };
    });
  }

  // ---------- Hoja: transferir ----------

  function hojaTransferir() {
    var hayDos = data.accounts.length > 1 || data.accounts.some(esMixta);
    if (!hayDos) { aviso("Necesitás al menos dos cuentas (o una mixta) para transferir."); return; }
    var de = cuentaParaCargar() || data.accounts[0];
    var otra = data.accounts.filter(function (x) { return x.id !== de.id; })[0] || de;
    var st = { de: de.id, monDe: monedasDe(de)[0], a: otra.id, monA: null, casa: data.usdAuto || "oficial", cotiz: null, cotizManual: "", estado: "" };
    function hoja() { return hojaAbierta; }
    function opciones(sel) {
      return data.accounts.map(function (a) { return '<option value="' + esc(a.id) + '"' + (a.id === sel ? " selected" : "") + ">" + esc(a.name) + " · " + textoSaldo(a) + "</option>"; }).join("");
    }
    function segMoneda(id, posibles, actual) {
      if (posibles.length < 2) return "";
      return '<div class="segmento chicoSeg" style="margin-top:6px">' + posibles.map(function (m) {
        return '<button data-t="' + id + '" data-v="' + m + '" class="' + (m === actual ? "sel" : "") + '">' + (m === "USD" ? "US$ Dólares" : "$ Pesos") + "</button>";
      }).join("") + "</div>";
    }
    function calcular() {
      var dA = cuenta(st.a), posA = monedasDe(dA);
      st.monA = posA.indexOf(st.monDe) >= 0 ? (st.monA && posA.indexOf(st.monA) >= 0 && esMixta(dA) ? st.monA : st.monDe) : posA[0];
    }
    function pintar() {
      calcular();
      var convierte = st.monDe !== st.monA;
      var h = '<h3>Transferir</h3><label class="campo"><span>Desde</span><select id="tDe">' + opciones(st.de) + "</select></label>" + segMoneda("monDe", monedasDe(cuenta(st.de)), st.monDe) +
        '<label class="campo"><span>Hacia</span><select id="tA">' + opciones(st.a) + "</select></label>" + segMoneda("monA", monedasDe(cuenta(st.a)), st.monA) +
        '<label class="campo"><span>Monto en ' + (st.monDe === "USD" ? "dólares" : "pesos") + '</span><input id="tMonto" inputmode="decimal" placeholder="0" autocomplete="off"></label>';
      if (convierte) {
        h += '<div class="detalle"><b style="font-size:14px">' + (st.monDe === "ARS" ? "Compra de dólares" : "Venta de dólares") + '</b><div class="chips" style="margin-top:8px">' + DOLARES.map(function (o) {
          return '<button class="chip' + (st.casa === o[0] ? " sel" : "") + '" data-t="casa" data-v="' + o[0] + '">' + o[1] + "</button>";
        }).join("") + "</div>" + (st.casa ? '<div class="chico" id="tCotiz" style="margin-top:8px"></div>' : '<label class="campo" style="background:var(--surface)"><span>Pesos por dólar</span><input id="tManual" inputmode="decimal" value="' + esc(st.cotizManual) + '"></label>') + "</div>";
      }
      h += '<div class="chico" id="tConv" style="margin-top:8px"></div><div class="error" id="tError"></div><button class="btn" id="tOk">Transferir</button>';
      var monto = hoja().querySelector("#tMonto");
      var previo = monto ? monto.value : "";
      hoja().innerHTML = '<div class="asa"></div>' + h;
      hoja().querySelector("#tMonto").value = previo;
      enganchar();
      if (convierte && st.casa) pedir(); else mostrar();
    }
    function cotiz() { return st.casa ? st.cotiz : leerMonto(st.cotizManual); }
    function mostrar() {
      var c = hoja().querySelector("#tCotiz");
      if (c) c.textContent = st.estado === "buscando" ? "Buscando la cotización…" : st.estado === "error" ? "Sin conexión: elegí Manual." : st.cotiz ? "Dólar " + nombreDolarMin(st.casa) + " de hoy: $" + montoTexto(st.cotiz) : "";
      var v = leerMonto(hoja().querySelector("#tMonto").value), k = cotiz(), conv = hoja().querySelector("#tConv");
      if (!(v > 0)) { conv.textContent = ""; return; }
      if (st.monDe === st.monA) { conv.textContent = "Llegan " + plata(v, st.monA) + " a " + cuenta(st.a).name; return; }
      conv.textContent = k > 0 ? "Llegan " + plata(st.monDe === "ARS" ? v / k : v * k, st.monA) + " a " + cuenta(st.a).name : "";
    }
    function pedir() {
      var casa = st.casa;
      st.estado = "buscando"; mostrar();
      cotizacionDe(hoy(), casa).then(function (x) { if (st.casa === casa) { st.cotiz = r2(x.valor); st.estado = ""; mostrar(); } })
        .catch(function () { if (st.casa === casa) { st.estado = "error"; mostrar(); } });
    }
    function enganchar() {
      var h = hoja();
      h.querySelector("#tDe").onchange = function (e) { st.de = e.target.value; st.monDe = monedasDe(cuenta(st.de))[0]; pintar(); };
      h.querySelector("#tA").onchange = function (e) { st.a = e.target.value; st.monA = null; pintar(); };
      h.querySelector("#tMonto").oninput = mostrar;
      var man = h.querySelector("#tManual");
      if (man) man.oninput = function () { st.cotizManual = man.value; mostrar(); };
      h.querySelector("#tOk").onclick = function () {
        var err = transferir(st.de, st.monDe, st.a, st.monA, leerMonto(h.querySelector("#tMonto").value), cotiz());
        if (err) { h.querySelector("#tError").textContent = err; return; }
        cerrarHoja(); render(); aviso("Transferencia hecha.");
      };
      h.onclick = function (e) {
        var b = e.target.closest ? e.target.closest("[data-t]") : null;
        if (!b) return;
        var t = b.getAttribute("data-t"), v = b.getAttribute("data-v");
        if (t === "monDe") st.monDe = v; else if (t === "monA") st.monA = v; else if (t === "casa") { st.casa = v; st.cotiz = null; }
        pintar();
      };
    }
    abrirHoja("");
    pintar();
  }

  // ---------- Hoja: Divisas (comprar o vender dólares; no es gasto ni ingreso) ----------

  function aceptaPesos(a) { return esMixta(a) || a.currency !== "USD"; }
  function aceptaDolares(a) { return esMixta(a) || a.currency === "USD"; }
  function cambiar(x, signo) {
    var de = cuenta(x.fromId), a = cuenta(x.toId);
    var compra = x.type === "COMPRA";
    if (de) sumarSaldo(de, compra ? "ARS" : "USD", -signo * (compra ? x.pesos : x.usd));
    if (a) sumarSaldo(a, compra ? "USD" : "ARS", signo * (compra ? x.usd : x.pesos));
  }

  // Inversiones como origen o destino de una operación de divisas (fromId/toId = "INV"): ahí quedan los dólares
  // comprados, con la cotización de la compra, y los pesos de una venta, "disponibles para invertir".
  // No suman al saldo de las cuentas ni al patrimonio del inicio.
  var INV = "INV";
  function nombreLado(id) { if (id === INV) return "Inversiones"; var a = cuenta(id); return a ? a.name : "—"; }
  /** Dólares y pesos que hay en Inversiones, el costo de esos dólares (promedio) y lo que dejó cada venta
   *  contra ese costo. sin: id de una operación a dejar afuera (para saber si se puede borrar). */
  function divisasInversion(sin) {
    // Entran también los aportes y retiros en dólares (investments con currency "USD"): pasan dólares de una cuenta a
    // Inversiones (con el dólar del día como costo) o al revés (sale la parte proporcional del costo, sin ganancia).
    var ops = (data.exchanges || []).filter(function (x) { return x.id !== sin && (x.fromId === INV || x.toId === INV); })
      .concat((data.investments || []).filter(function (f) { return f.id !== sin && (f.currency === "USD" || f.destino === "DISPONIBLE"); }))
      .sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : momento(a.id) - momento(b.id); });
    // ops: operaciones con dólares (los movimientos de Disponible no cuentan para mostrar la tarjeta Divisas).
    var r = { dolares: 0, costo: 0, pesos: 0, ganancia: 0, ventas: 0, falta: false, resultado: {}, ops: ops.filter(function (x) { return x.destino !== "DISPONIBLE"; }).length };
    ops.forEach(function (x) {
      // Pesos a Disponible (pedido del usuario: el aporte puede quedar sin invertir, aparte de cualquier instrumento).
      if (x.destino === "DISPONIBLE") {
        if (x.kind === "RETIRO" && x.amount > r.pesos + 0.005) r.falta = true;
        r.pesos += x.kind === "APORTE" ? x.amount : -x.amount;
      } else if (x.kind === "APORTE") { r.dolares += x.amount; r.costo += x.amount * (x.rate || data.usdRate); }
      else if (x.kind === "RETIRO") {
        if (x.amount > r.dolares + 0.005) r.falta = true;
        var sacan = Math.min(x.amount, r.dolares);
        r.costo -= r.dolares > 0 ? r.costo / r.dolares * sacan : 0; r.dolares -= sacan;
      } else if (x.type === "COMPRA") {
        if (x.fromId === INV) { if (x.pesos > r.pesos + 0.005) r.falta = true; r.pesos -= x.pesos; }
        if (x.toId === INV) { r.dolares += x.usd; r.costo += x.pesos; }
      } else {
        if (x.fromId === INV) {
          if (x.usd > r.dolares + 0.005) r.falta = true;
          var sale = Math.min(x.usd, r.dolares), c = r.dolares > 0 ? r.costo / r.dolares * sale : 0;
          r.resultado[x.id] = x.pesos - c; r.ganancia += x.pesos - c; r.ventas++;
          r.costo -= c; r.dolares -= sale;
        }
        if (x.toId === INV) r.pesos += x.pesos;
      }
    });
    r.dolares = r2(r.dolares); r.pesos = r2(r.pesos); r.costo = r2(r.costo);
    return r;
  }

  /**
   * Comprar o vender dólares. Adónde va lo que recibís:
   * - Compra pagando desde una cuenta solo en pesos: a Inversiones, salvo que haya una cuenta en dólares (ahí pregunta).
   * - Compra pagando desde una mixta: pregunta, a la cuenta (su parte en dólares u otra con dólares) o a Inversiones.
   * - Venta desde una mixta: los pesos van a una cuenta (por defecto, la misma).
   * - Venta desde una cuenta en dólares: pregunta, a una cuenta con pesos o a Inversiones (pesos para invertir).
   * - Venta desde Inversiones (siempre se puede, si hay dólares): a una cuenta con pesos, nunca a una solo en dólares.
   * pre: {tipo, de} para abrirla ya elegida (por ejemplo, "Vender" desde Inversiones), o {editar: id} para abrir una
   * operación guardada con todos sus datos y poder cambiar cualquiera (tipo, dólares, TC, cuentas, destino y fecha).
   */
  function hojaDivisas(pre) {
    pre = pre || {};
    var viejo = pre.editar ? (data.exchanges || []).filter(function (y) { return y.id === pre.editar; })[0] : null;
    if (pre.editar && !viejo) return;
    // Al editar, lo disponible es como si esa operación no existiera (se deshace y se vuelve a hacer con los datos nuevos).
    var inv = divisasInversion(viejo ? viejo.id : undefined), INVC = { id: INV, name: "Inversiones" };
    /** Lo que la operación que se edita le sumó (o restó) a esa cuenta, en esa moneda. */
    function efecto(id, m) {
      if (!viejo) return 0;
      var c = viejo.type === "COMPRA", v = 0;
      if (viejo.fromId === id && m === (c ? "ARS" : "USD")) v -= c ? viejo.pesos : viejo.usd;
      if (viejo.toId === id && m === (c ? "USD" : "ARS")) v += c ? viejo.usd : viejo.pesos;
      return v;
    }
    var conPesos = data.accounts.filter(aceptaPesos), conDolares = data.accounts.filter(aceptaDolares);
    var soloDolares = data.accounts.filter(function (a) { return a.currency === "USD"; });
    function disp(id, m) { if (id === INV) return m === "USD" ? inv.dolares : inv.pesos; var a = cuenta(id); return a ? saldo(a, m) - efecto(id, m) : 0; }
    // Si no hay pesos para comprar pero sí dólares, arranca en "Vender dólares".
    var hayPesos = conPesos.some(function (a) { return disp(a.id, "ARS") > 0.005; }) || inv.pesos > 0.005;
    var hayDolares = conDolares.some(function (a) { return disp(a.id, "USD") > 0.005; }) || inv.dolares > 0.005;
    var st = { tipo: pre.tipo || (!hayPesos && hayDolares ? "VENTA" : "COMPRA"), de: pre.de || null, a: null, destino: null, usd: "", casa: data.usdAuto === "" ? "" : data.usdAuto || "oficial", cotiz: null, cotizFecha: null, tc: data.usdAuto === "" && data.usdRate > 0 ? plano(data.usdRate) : "", tocado: false, estado: "", fecha: hoy() };
    if (viejo) {
      st.tipo = viejo.type; st.de = viejo.fromId; st.destino = viejo.toId === INV ? "INV" : "CUENTA"; st.a = viejo.toId === INV ? null : viejo.toId;
      st.usd = plano(viejo.usd); st.tc = plano(viejo.rate); st.tocado = true; st.fecha = viejo.date;
      st.casa = viejo.rateSource && viejo.rateSource !== "manual" ? viejo.rateSource : "";
    }
    // tc: el TC que se usa (lo que dice el campo "Pesos por dólar"). Al elegir Oficial, Blue, etc. se completa solo con la
    // cotización de ese día; si el usuario lo cambia a mano (tocado), queda el suyo y la cotización buscada solo se muestra.
    /** De dónde sale la plata: las cuentas con esa moneda y, si tiene, Inversiones. */
    function cuentasDe() {
      var compra = st.tipo === "COMPRA", l = compra ? conPesos : conDolares;
      return disp(INV, compra ? "ARS" : "USD") > 0.005 ? l.concat([INVC]) : l;
    }
    /** Adónde puede ir lo que recibís: cuentas y si Inversiones es una opción. */
    function destinos() {
      var de = st.de, a = cuenta(de);
      if (st.tipo === "COMPRA") {
        if (de === INV) return { cuentas: [], inv: true };
        return { cuentas: esMixta(a) ? [a].concat(conDolares.filter(function (x) { return x.id !== de; })) : soloDolares, inv: true };
      }
      var p = (esMixta(a) ? [a] : []).concat(conPesos.filter(function (x) { return x.id !== de; }));
      return { cuentas: p, inv: de !== INV && !esMixta(a) };
    }
    function elegirCuentas() {
      var de = cuentasDe(), mon = st.tipo === "COMPRA" ? "ARS" : "USD";
      if (!de.some(function (x) { return x.id === st.de; })) {
        // Por defecto, la cuenta que tiene esa moneda (la predeterminada si tiene; si no, la que más tiene).
        var con = de.filter(function (x) { return disp(x.id, mon) > 0.005; }).sort(function (p, q) { return disp(q.id, mon) - disp(p.id, mon); });
        st.de = ((con.filter(function (x) { return x["default"]; })[0]) || con[0] || de[0] || {}).id;
        st.destino = null;
      }
      var d = destinos();
      if (!d.cuentas.some(function (x) { return x.id === st.a; })) st.a = (d.cuentas[0] || {}).id;
      // Con una sola posibilidad no pregunta; con las dos, pregunta y no hay ninguna marcada de entrada.
      if (!d.cuentas.length) st.destino = d.inv ? "INV" : null;
      else if (!d.inv) st.destino = "CUENTA";
      else if (st.destino !== "CUENTA" && st.destino !== "INV") st.destino = null;
    }
    function hacia() { return st.destino === "INV" ? INV : st.destino === "CUENTA" ? st.a : null; }
    function lado() { return st.tipo === "COMPRA" ? "venta" : "compra"; }
    function cotiz() { return leerMonto(st.tc); }
    function textoLado(a) {
      if (a.id !== INV) return textoSaldo(a);
      return st.tipo === "COMPRA" ? plata(inv.pesos) + " disponibles" : plata(inv.dolares, "USD");
    }
    function opciones(lista, sel) {
      return lista.map(function (a) { return '<option value="' + esc(a.id) + '"' + (a.id === sel ? " selected" : "") + ">" + esc(a.name) + " · " + textoLado(a) + "</option>"; }).join("");
    }
    function pintar() {
      elegirCuentas();
      var compra = st.tipo === "COMPRA", d = destinos();
      var h = "<h3>" + (viejo ? (viejo.type === "COMPRA" ? "Compra de dólares" : "Venta de dólares") : "Divisas") + '</h3><div class="segmento"><button data-z="tipo" data-v="COMPRA" class="' + (compra ? "sel" : "") + '">Comprar dólares</button><button data-z="tipo" data-v="VENTA" class="' + (compra ? "" : "sel") + '">Vender dólares</button></div>';
      var conSaldo = cuentasDe().filter(function (a) { return disp(a.id, compra ? "ARS" : "USD") > 0.005; });
      if (!conSaldo.length) {
        h += '<div class="chico" style="margin-top:14px">No tenés ' + (compra ? "pesos para comprar dólares" : "dólares para vender") + ". Así están tus cuentas:</div>" +
          '<div class="detalle">' + data.accounts.map(function (a) { return '<div class="clave"><span>' + esc(a.name) + " (" + tipoCuenta(a) + ")</span><span>" + textoSaldo(a) + "</span></div>"; }).join("") +
          (inv.ops ? '<div class="clave"><span>Inversiones</span><span>' + plata(inv.pesos) + " · " + plata(inv.dolares, "USD") + "</span></div>" : "") + "</div>" +
          '<div class="muy-chico" style="margin-top:8px">' + (compra ? "Cargá pesos en una cuenta" : "Para tener dólares en una cuenta mixta, al cargar el ingreso tocá <b>US$ Dólares</b> (si no, se guarda en pesos). Si los cargaste en pesos por error, abrí ese movimiento, tocá Editar y cambialo a US$.") + "</div>";
        hojaAbierta.innerHTML = '<div class="asa"></div>' + h; hojaAbierta.onclick = alTocar; return;
      }
      if (!d.cuentas.length && !d.inv) {
        h += '<div class="chico" style="margin-top:12px">Necesitás una cuenta en pesos o mixta para recibir los pesos.</div>';
        hojaAbierta.innerHTML = '<div class="asa"></div>' + h; hojaAbierta.onclick = alTocar; return;
      }
      h += '<div class="montoGrande"><div class="chico">Dólares que ' + (compra ? "comprás" : "vendés") + '</div><input id="zUsd" inputmode="decimal" placeholder="US$ 0" value="' + esc(st.usd) + '" autocomplete="off"></div>';
      h += '<label class="campo"><span>' + (compra ? "Pagás con (pesos de)" : "Salen los dólares de") + '</span><select id="zDe">' + opciones(cuentasDe(), st.de) + "</select></label>";
      // Adónde van: se pregunta cuando se puede elegir entre una cuenta e Inversiones.
      var queVa = compra ? "Los dólares" : "Los pesos";
      if (d.cuentas.length && d.inv) {
        h += '<div class="chico" style="margin:14px 4px 6px">¿Adónde van ' + queVa.toLowerCase() + '?</div><div class="segmento">' +
          '<button data-z="destino" data-v="CUENTA" class="' + (st.destino === "CUENTA" ? "sel" : "") + '">A una cuenta</button>' +
          '<button data-z="destino" data-v="INV" class="' + (st.destino === "INV" ? "sel" : "") + '">A Inversiones</button></div>';
      }
      if (st.destino === "CUENTA") h += '<label class="campo"><span>' + queVa + ' van a</span><select id="zA">' + opciones(d.cuentas, st.a) + "</select></label>";
      else if (st.destino === "INV") h += '<div class="muy-chico" style="margin:8px 4px 0">' + (d.cuentas.length ? "" : queVa + " van a <b>Inversiones</b>. ") +
        (compra ? "Se guardan con la cotización de esta compra y no suman al saldo de tus cuentas." : "Quedan como pesos disponibles para invertir.") + "</div>";
      h += '<div class="detalle"><div class="entre"><b style="font-size:14px">Dólar ' + (compra ? "(precio de venta)" : "(precio de compra)") + '</b><span class="muy-chico">' + fechaLarga(st.fecha) + "</span></div>" +
        '<div class="chips" style="margin-top:8px">' + DOLARES.filter(function (o) { return o[0]; }).map(function (o) { return '<button class="chip' + (st.casa === o[0] ? " sel" : "") + '" data-z="casa" data-v="' + o[0] + '">' + o[1] + "</button>"; }).join("") + "</div>" +
        '<label class="campo" style="background:var(--surface)"><span>Pesos por dólar (el precio al que ' + (compra ? "comprás" : "vendés") + ')</span><input id="zTc" inputmode="decimal" placeholder="$ 0" value="' + esc(st.tc) + '" autocomplete="off"></label>' +
        (st.casa ? '<div class="muy-chico" id="zCotiz" style="margin-top:6px"></div>' : "") + "</div>";
      h += '<div class="chips" style="margin-top:12px"><button class="chip' + (st.fecha === hoy() ? " sel" : "") + '" data-z="fecha" data-v="' + hoy() + '">Hoy</button><button class="chip' + (st.fecha === sumarDias(hoy(), -1) ? " sel" : "") + '" data-z="fecha" data-v="' + sumarDias(hoy(), -1) + '">Ayer</button>' +
        '<label class="chip" style="position:relative">Otro día…<input id="zFecha" type="date" value="' + st.fecha + '" max="' + hoy() + '" style="position:absolute;inset:0;opacity:0;width:100%"></label></div>';
      h += '<div class="detalle" id="zResumen" style="margin-top:12px"></div><div class="error" id="zError"></div><button class="btn" id="zOk">' + (viejo ? "Guardar cambios" : compra ? "Comprar dólares" : "Vender dólares") + "</button>";
      hojaAbierta.innerHTML = '<div class="asa"></div>' + h;
      enganchar();
      if (st.casa) pedir(); else mostrar();
    }
    function mostrar() {
      var hj = hojaAbierta, c = hj.querySelector("#zCotiz");
      if (c) c.textContent = st.estado === "buscando" ? "Buscando la cotización…" : st.estado === "error" ? "Sin conexión: escribí el TC a mano." :
        st.cotiz ? "Dólar " + nombreDolarMin(st.casa) + ": $" + montoTexto(st.cotiz) + (st.cotizFecha && st.cotizFecha !== st.fecha ? " (del " + fechaLarga(st.cotizFecha) + ")" : "") +
          (st.tocado && Math.abs((cotiz() || 0) - st.cotiz) > 0.004 ? " · usás el tuyo" : "") : "";
      // Si no lo cambió a mano, el campo muestra la cotización buscada.
      var campo = hj.querySelector("#zTc");
      if (campo && campo.value !== st.tc) campo.value = st.tc;
      var res = hj.querySelector("#zResumen"), v = leerMonto(st.usd), k = cotiz();
      if (!res) return;
      if (!(v > 0) || !(k > 0)) { res.innerHTML = '<span class="chico">Poné cuántos dólares y la cotización.</span>'; return; }
      var compra = st.tipo === "COMPRA", pesos = v * k, a = hacia();
      var disponible = disp(st.de, compra ? "ARS" : "USD"), falta = (compra ? pesos : v) > disponible + 0.005;
      res.innerHTML = '<div class="clave"><span>' + (compra ? "Pagás" : "Entregás") + '</span><span class="gasto">' + (compra ? plata(pesos) : plata(v, "USD")) + " de " + esc(nombreLado(st.de)) + "</span></div>" +
        '<div class="clave"><span>Recibís</span><span class="ingreso">' + (compra ? plata(v, "USD") : plata(pesos)) + (a ? " en " + esc(nombreLado(a)) : "") + "</span></div>" +
        // Una compra guardada: lo que valen hoy esos dólares contra lo que se pagó.
        (viejo && compra ? '<div class="clave"><span>Hoy valen</span><span>' + plata(v * data.usdRate) + " (" + plata(v * data.usdRate - pesos, "ARS", true) + ")</span></div>" : "") +
        // Al vender dólares de Inversiones, contra lo que costaron (costo promedio).
        (!compra && st.de === INV && inv.dolares > 0 ? (function () {
          var prom = inv.costo / inv.dolares, gan = pesos - Math.min(v, inv.dolares) * prom;
          return '<div class="clave"><span>Contra lo que pagaste ($' + montoTexto(prom) + ")</span><span class=\"" + (gan >= 0 ? "ingreso" : "gasto") + '">' + plata(gan, "ARS", true) + "</span></div>";
        })() : "") +
        '<div class="muy-chico" style="' + (falta ? "color:var(--expense);font-weight:700" : "") + '">' + (falta ? "No alcanza: " : "Disponible: ") + plata(Math.max(0, disponible), compra ? "ARS" : "USD") + " en " + esc(nombreLado(st.de)) + "</div>";
      var ok = hojaAbierta.querySelector("#zOk");
      if (ok) ok.disabled = falta;
    }
    function pedir() {
      var casa = st.casa, fecha = st.fecha, l = lado();
      st.estado = "buscando"; mostrar();
      cotizacionDe(fecha, casa, l).then(function (x) {
        if (st.casa === casa && st.fecha === fecha && lado() === l) { st.cotiz = r2(x.valor); st.cotizFecha = x.fecha; st.estado = ""; if (!st.tocado) st.tc = plano(st.cotiz); mostrar(); }
      }).catch(function () { if (st.casa === casa && st.fecha === fecha && lado() === l) { st.estado = "error"; mostrar(); } });
    }
    /** Botones de la hoja (Comprar/Vender, adónde van, tipo de dólar, fecha): andan también cuando se muestra solo un aviso. */
    function alTocar(e) {
      var b = e.target.closest ? e.target.closest("[data-z]") : null;
      if (!b) return;
      var z = b.getAttribute("data-z"), v = b.getAttribute("data-v");
      if (z === "tipo") { st.tipo = v; st.cotiz = null; if (st.casa) { st.tc = ""; st.tocado = false; } st.de = null; st.destino = null; pintar(); }
      else if (z === "destino") { st.destino = v; pintar(); }
      else if (z === "casa") { st.casa = v; st.cotiz = null; if (v) { st.tc = ""; st.tocado = false; } pintar(); }
      else if (z === "fecha") { st.fecha = v; st.cotiz = null; if (st.casa && !st.tocado) st.tc = ""; pintar(); }
    }
    function enganchar() {
      var hj = hojaAbierta;
      hj.querySelector("#zUsd").oninput = function (e) { st.usd = e.target.value; mostrar(); };
      hj.querySelector("#zDe").onchange = function (e) { st.de = e.target.value; st.destino = null; pintar(); };
      var sa = hj.querySelector("#zA");
      if (sa) sa.onchange = function (e) { st.a = e.target.value; mostrar(); };
      hj.querySelector("#zFecha").onchange = function (e) { if (e.target.value) { st.fecha = e.target.value; st.cotiz = null; if (st.casa && !st.tocado) st.tc = ""; pintar(); } };
      hj.querySelector("#zTc").oninput = function (e) { st.tc = e.target.value; st.tocado = true; mostrar(); };
      hj.onclick = alTocar;
      hj.querySelector("#zOk").onclick = function () {
        var v = leerMonto(st.usd), k = cotiz(), err = hj.querySelector("#zError"), a = hacia();
        if (!(v > 0)) { err.textContent = "Poné cuántos dólares."; return; }
        if (!a) { err.textContent = "Elegí adónde van " + (st.tipo === "COMPRA" ? "los dólares" : "los pesos") + "."; return; }
        if (!(k > 0)) { err.textContent = st.estado === "buscando" ? "Esperá: se está buscando la cotización." : "Falta la cotización."; return; }
        if (st.de === a && st.de !== INV && !esMixta(cuenta(st.de))) { err.textContent = "Elegí dos cuentas distintas."; return; }
        var compra = st.tipo === "COMPRA", pesos = r2(v * k);
        if (pesos > MAXIMO) { err.textContent = "Son más de un trillón de pesos: el máximo de la app."; return; }
        var disponible = disp(st.de, compra ? "ARS" : "USD"), necesita = compra ? pesos : v;
        if (disponible < necesita - 0.005) {
          err.textContent = "No alcanza: en " + nombreLado(st.de) + " hay " + plata(Math.max(0, disponible), compra ? "ARS" : "USD") + " y " + (compra ? "la compra necesita " : "querés vender ") + plata(necesita, compra ? "ARS" : "USD") + ".";
          return;
        }
        // Si el TC es el que trajo el dólar elegido (o no cambió al editar), se guarda de qué dólar es; si no, es el del usuario.
        var mismo = viejo && st.casa === viejo.rateSource && Math.abs(k - viejo.rate) < 0.005;
        var x = { id: viejo ? viejo.id : nuevoId("fx"), date: st.fecha, type: st.tipo, usd: r2(v), rate: r2(k), rateSource: st.casa && (!st.tocado || mismo) ? st.casa : "manual", pesos: pesos, fromId: st.de, toId: a };
        if (viejo) {
          var e = reemplazarCambio(viejo, x);
          if (e) { err.textContent = e; return; }
          guardar(); cerrarHoja(); render(); aviso("Operación guardada.");
          return;
        }
        data.exchanges = data.exchanges || [];
        data.exchanges.unshift(x);
        data.exchanges.sort(function (p, q) { return p.date < q.date ? 1 : p.date > q.date ? -1 : 0; });
        cambiar(x, 1);
        guardar(); cerrarHoja(); render();
        aviso((compra ? "Compraste " : "Vendiste ") + plata(x.usd, "USD") + " a $" + montoTexto(x.rate) + (a === INV ? (compra ? ": quedaron en Inversiones." : ": los pesos quedaron en Inversiones.") : "."));
      };
    }
    abrirHoja("");
    pintar();
  }

  function filaCambio(x, mostrarFecha) {
    var compra = x.type === "COMPRA";
    return '<button class="mov" data-acc="cambio" data-id="' + esc(x.id) + '"><span class="icono" style="background:var(--pcont);color:var(--primary)">' + ICON.divisas + "</span>" +
      '<span class="txt"><div class="nom">' + (compra ? "Compra de dólares" : "Venta de dólares") + '</div><div class="sub">' + (compra ? "Ahorro · " : "") + esc(nombreLado(x.fromId)) + " → " + esc(nombreLado(x.toId)) + " · $" + montoTexto(x.rate) + "</div></span>" +
      '<span class="der"><div class="m ' + (compra ? "ingreso" : "gasto") + '">' + plata(compra ? x.usd : -x.usd, "USD", compra) + '</div><div class="muy-chico">' + plata(compra ? -x.pesos : x.pesos, "ARS", !compra) + (mostrarFecha ? " · " + fechaCorta(x.date) : "") + "</div></span></button>";
  }

  /**
   * Cambia una operación guardada por otra (la editada): deshace la vieja y hace la nueva. Si alguna cuenta quedaría en
   * negativo por el cambio, o lo que había en Inversiones ya se usó en otra operación, no cambia nada y devuelve el motivo.
   */
  function reemplazarCambio(viejo, nuevo) {
    var antes = {};
    [viejo.fromId, viejo.toId, nuevo.fromId, nuevo.toId].forEach(function (id) {
      var a = cuenta(id); if (a) antes[id] = { ARS: saldo(a, "ARS"), USD: saldo(a, "USD") };
    });
    var i = data.exchanges.indexOf(viejo);
    cambiar(viejo, -1); data.exchanges[i] = nuevo; cambiar(nuevo, 1);
    var err = null;
    Object.keys(antes).forEach(function (id) {
      var a = cuenta(id);
      monedasDe(a).forEach(function (m) {
        if (!err && saldo(a, m) < -0.005 && saldo(a, m) < antes[id][m] - 0.005) err = "No alcanza: " + a.name + " quedaría en " + plata(saldo(a, m), m) + ".";
      });
    });
    if (!err && divisasInversion().falta) err = "No se puede: lo que había en Inversiones con esta operación ya se usó en otra. Cambiá o borrá esa primero.";
    if (err) { cambiar(nuevo, -1); data.exchanges[i] = viejo; cambiar(viejo, 1); return err; }
    data.exchanges.sort(function (p, q) { return p.date < q.date ? 1 : p.date > q.date ? -1 : 0; });
    return null;
  }

  /** Borrar deshace solo lo que hizo esta operación, sobre los saldos de hoy: lo que pasó después queda como está
   *  (igual que borrar un gasto o un ingreso). Si eso deja una cuenta en negativo, se ve en negativo. */
  /** Detalle de una compra o venta guardada (como el de un gasto): sus datos y los botones Editar y Borrar. */
  function hojaCambio(id) {
    var x = (data.exchanges || []).filter(function (y) { return y.id === id; })[0];
    if (!x) return;
    var compra = x.type === "COMPRA", gan = divisasInversion().resultado[x.id];
    var h = "<h3>" + (compra ? "Compra de dólares" : "Venta de dólares") + '</h3><div class="detalle">' +
      '<div class="clave"><span>Dólares</span><span>' + plata(x.usd, "USD") + "</span></div>" +
      '<div class="clave"><span>TC</span><span>' + (x.rateSource && x.rateSource !== "manual" ? "Dólar " + nombreDolarMin(x.rateSource) + " " : "") + "$" + montoTexto(x.rate) + "</span></div>" +
      '<div class="clave"><span>Pesos</span><span>' + plata(x.pesos) + "</span></div>" +
      '<div class="clave"><span>' + (compra ? "Pagaste con" : "Salieron de") + "</span><span>" + esc(nombreLado(x.fromId)) + "</span></div>" +
      '<div class="clave"><span>' + (compra ? "Los dólares fueron a" : "Los pesos fueron a") + "</span><span>" + esc(nombreLado(x.toId)) + "</span></div>" +
      '<div class="clave"><span>Fecha</span><span>' + fechaLarga(x.date) + "</span></div>" +
      (compra ? '<div class="clave"><span>Hoy valen</span><span>' + plata(x.usd * data.usdRate) + " (" + plata(x.usd * data.usdRate - x.pesos, "ARS", true) + ")</span></div>" :
        gan != null ? '<div class="clave"><span>Contra lo que pagaste</span><span class="' + (gan >= 0 ? "ingreso" : "gasto") + '">' + plata(gan, "ARS", true) + "</span></div>" : "") + "</div>" +
      '<div class="botones" style="grid-template-columns:1fr 1fr"><button class="btn suave" data-z="editar">Editar</button><button class="btn peligro" data-z="borrar">Borrar</button></div>';
    abrirHoja(h, function (hoja) {
      hoja.onclick = function (e) {
        var b = e.target.closest ? e.target.closest("[data-z]") : null;
        if (!b) return;
        if (b.getAttribute("data-z") === "editar") hojaDivisas({ editar: x.id });
        else borrarCambio(x);
      };
    });
  }

  function borrarCambio(x) {
    var compra = x.type === "COMPRA";
    // Si lo que entró a Inversiones ya se usó en otra operación, primero hay que borrar esa.
    if ((x.toId === INV || x.fromId === INV) && divisasInversion(x.id).falta) { aviso("No se puede borrar: lo que entró a Inversiones con esta operación ya se usó en otra. Borrá esa primero."); return; }
    var ojo = avisoNegativo([x.fromId, x.toId], function () { cambiar(x, -1); }, function () { cambiar(x, 1); });
    if (!confirm("¿Borrar esta " + (compra ? "compra" : "venta") + "? Se deshace solo esta operación; lo que hiciste después queda igual." + ojo)) return;
    cambiar(x, -1);
    data.exchanges = data.exchanges.filter(function (y) { return y.id !== x.id; });
    guardar(); cerrarHoja(); render(); aviso("Operación borrada.");
  }




  // ---------- Hoja: cuenta ----------

  /** Cambia el tipo de cuenta (pesos, dólares o mixta). Devuelve un mensaje si no se puede sin perder plata. */
  function cambiarTipo(a, nuevo) {
    if (nuevo === a.currency) return null;
    var viejo = a.currency;
    if (viejo === "MIXTA" && nuevo === "ARS" && (a.balanceUsd || 0) > 0.005) return "Tiene " + plata(a.balanceUsd, "USD") + ": vendelos con Divisas o pasalos a otra cuenta antes.";
    if (viejo === "MIXTA" && nuevo === "USD" && a.balance > 0.005) return "Tiene " + plata(a.balance) + " en pesos: pasalos a otra cuenta o compra dólares antes.";
    if (viejo !== "MIXTA" && nuevo !== "MIXTA" && Math.abs(a.balance) > 0.005) return "Para pasarla de " + (viejo === "USD" ? "dólares a pesos" : "pesos a dólares") + " el saldo tiene que estar en 0 (o elegí Mixta).";
    // Los movimientos viejos guardan su moneda, así no cambian de significado.
    data.transactions.forEach(function (t) { if (t.accountId === a.id && !t.currency) t.currency = viejo === "MIXTA" ? "ARS" : viejo; });
    if (nuevo === "MIXTA") { if (viejo === "USD") { a.balanceUsd = a.balance; a.balance = 0; } else a.balanceUsd = 0; }
    else if (viejo === "MIXTA") { if (nuevo === "USD") a.balance = a.balanceUsd || 0; delete a.balanceUsd; }
    a.currency = nuevo;
    return null;
  }

  function hojaCuenta(id) {
    var a = id ? cuenta(id) : null;
    if (!a) {
      var h = '<h3>Nueva cuenta</h3><label class="campo"><span>Nombre</span><input id="cNombre" placeholder="Ej: Banco, Mercado Pago" autocapitalize="words"></label>' +
        '<div class="chico" style="margin:12px 4px 6px;font-weight:600;color:var(--fg)">Moneda de la cuenta</div>' +
        '<div class="segmento"><button data-c="ARS" class="sel">Pesos</button><button data-c="USD">Dólares</button><button data-c="MIXTA">Mixta</button></div>' +
        '<div class="muy-chico" id="cAyuda" style="margin:6px 4px 0">Solo se cargan pesos.</div>' +
        '<label class="campo"><span id="cSaldoTit">Saldo actual en pesos</span><input id="cSaldo" inputmode="decimal" placeholder="0"></label>' +
        '<label class="campo" id="cSaldoUsdCampo" style="display:none"><span>Saldo actual en dólares</span><input id="cSaldoUsd" inputmode="decimal" placeholder="0"></label>' +
        '<div style="padding:0 4px"><label class="interruptor"><span>Dejar fuera del patrimonio total</span><input type="checkbox" id="cExcluir"></label>' +
        '<label class="interruptor"><span>Usar como predeterminada</span><input type="checkbox" id="cPred"></label></div><div class="error" id="cError"></div><button class="btn" id="cOk">Crear cuenta</button>';
      var moneda = "ARS";
      abrirHoja(h, function (hoja) {
        hoja.onclick = function (e) {
          var b = e.target.closest ? e.target.closest("[data-c]") : null;
          if (!b) return;
          moneda = b.getAttribute("data-c");
          var bs = hoja.querySelectorAll("[data-c]");
          for (var i = 0; i < bs.length; i++) bs[i].classList.toggle("sel", bs[i] === b);
          hoja.querySelector("#cAyuda").textContent = moneda === "MIXTA" ? "Se cargan pesos y dólares, cada uno con su saldo." : moneda === "USD" ? "Solo se cargan dólares." : "Solo se cargan pesos.";
          hoja.querySelector("#cSaldoTit").textContent = moneda === "USD" ? "Saldo actual en dólares" : "Saldo actual en pesos";
          hoja.querySelector("#cSaldoUsdCampo").style.display = moneda === "MIXTA" ? "" : "none";
        };
        hoja.querySelector("#cOk").onclick = function () {
          var nombre = hoja.querySelector("#cNombre").value.trim();
          if (!nombre) { hoja.querySelector("#cError").textContent = "Poné un nombre."; return; }
          var saldo = leerMonto(hoja.querySelector("#cSaldo").value) || 0;
          var pred = hoja.querySelector("#cPred").checked || !data.accounts.length;
          if (pred) data.accounts.forEach(function (x) { x["default"] = false; });
          var nueva = { id: nuevoId("acc"), name: nombre, balance: r2(saldo), currency: moneda, exclude: hoja.querySelector("#cExcluir").checked, "default": pred };
          if (moneda === "MIXTA") nueva.balanceUsd = r2(leerMonto(hoja.querySelector("#cSaldoUsd").value) || 0);
          data.accounts.push(nueva);
          guardar(); cerrarHoja(); render(); aviso("Cuenta creada.");
        };
      });
      return;
    }
    var n = data.transactions.filter(function (t) { return t.accountId === a.id; }).length;
    var h2 = '<h3>' + esc(a.name) + '</h3><div style="font-size:' + (esMixta(a) ? 24 : 30) + 'px;font-weight:800">' + textoSaldo(a) + '</div><div class="chico">' + nMovs(n) + " · " + tipoCuenta(a) + "</div>" +
      '<label class="campo" style="margin-top:14px"><span>Nombre</span><input id="cNombre" value="' + esc(a.name) + '"></label>' +
      '<div class="chico" style="margin:12px 4px 6px;font-weight:600;color:var(--fg)">Tipo de cuenta</div><div class="segmento" id="cTipo">' +
      [["ARS", "Pesos"], ["USD", "Dólares"], ["MIXTA", "Mixta"]].map(function (o) { return '<button data-tc="' + o[0] + '" class="' + (a.currency === o[0] ? "sel" : "") + '">' + o[1] + "</button>"; }).join("") + "</div>" +
      '<label class="campo"><span>Ajustar saldo en ' + (a.currency === "USD" ? "dólares" : "pesos") + ' (si no coincide con el real)</span><input id="cSaldo" inputmode="decimal" value="' + esc(plano(a.balance)) + '"></label>' +
      (esMixta(a) ? '<label class="campo"><span>Ajustar saldo en dólares</span><input id="cSaldoUsd" inputmode="decimal" value="' + esc(plano(a.balanceUsd || 0)) + '"></label>' : "") +
      '<div style="padding:0 4px"><label class="interruptor"><span>Dejar fuera del patrimonio total</span><input type="checkbox" id="cExcluir"' + (a.exclude ? " checked" : "") + "></label>" +
      '<label class="interruptor"><span>Cuenta predeterminada</span><input type="checkbox" id="cPred"' + (a["default"] ? " checked disabled" : "") + "></label></div>" +
      '<div class="error" id="cError"></div><button class="btn" id="cOk">Guardar</button><button class="btn peligro" id="cBorrar">Borrar cuenta</button>';
    var tipoNuevo = a.currency;
    abrirHoja(h2, function (hoja) {
      hoja.querySelector("#cTipo").onclick = function (e) {
        var b = e.target.closest ? e.target.closest("[data-tc]") : null;
        if (!b) return;
        tipoNuevo = b.getAttribute("data-tc");
        var bs = hoja.querySelectorAll("[data-tc]");
        for (var i = 0; i < bs.length; i++) bs[i].classList.toggle("sel", bs[i] === b);
      };
      hoja.querySelector("#cOk").onclick = function () {
        var nombre = hoja.querySelector("#cNombre").value.trim();
        if (nombre) a.name = nombre;
        var s = leerMonto(hoja.querySelector("#cSaldo").value);
        if (s != null) a.balance = r2(s);
        var su = hoja.querySelector("#cSaldoUsd");
        if (su) { var vu = leerMonto(su.value); if (vu != null) a.balanceUsd = r2(vu); }
        a.exclude = hoja.querySelector("#cExcluir").checked;
        if (hoja.querySelector("#cPred").checked) data.accounts.forEach(function (x) { x["default"] = x.id === a.id; });
        var errTipo = cambiarTipo(a, tipoNuevo);
        if (errTipo) { guardar(); hoja.querySelector("#cError").textContent = errTipo; return; }
        guardar(); cerrarHoja(); render(); aviso("Cuenta guardada.");
      };
      hoja.querySelector("#cBorrar").onclick = function () {
        if (data.accounts.length <= 1) { aviso("Tiene que quedar al menos una cuenta."); return; }
        if (!confirm("¿Borrar la cuenta \"" + a.name + "\" y sus " + n + " movimientos? No se puede deshacer.")) return;
        data.accounts = data.accounts.filter(function (x) { return x.id !== a.id; });
        data.transactions = data.transactions.filter(function (t) { return t.accountId !== a.id; });
        data.exchanges = (data.exchanges || []).filter(function (x) { return x.fromId !== a.id && x.toId !== a.id; });
        if (!data.accounts.some(function (x) { return x["default"]; })) data.accounts[0]["default"] = true;
        guardar(); cerrarHoja(); render(); aviso("Cuenta borrada.");
      };
    });
  }

  // ---------- Copia de seguridad ----------

  function exportar() {
    var texto = JSON.stringify(data);
    var nombre = "finanzas-" + hoy() + ".json";
    try {
      var archivo = new File([texto], nombre, { type: "application/json" });
      if (navigator.canShare && navigator.canShare({ files: [archivo] })) {
        navigator.share({ files: [archivo], title: "Copia de mis finanzas" }).catch(function () {});
        return;
      }
    } catch (e) {}
    var url = URL.createObjectURL(new Blob([texto], { type: "application/json" }));
    var link = document.createElement("a");
    link.href = url; link.download = nombre;
    document.body.appendChild(link); link.click(); link.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  }
  function importar(archivo) {
    var lector = new FileReader();
    lector.onload = function () {
      var d = null;
      try { d = JSON.parse(lector.result); } catch (e) {}
      if (!d || !d.accounts || !d.transactions) { aviso("Ese archivo no es una copia de la app."); return; }
      if (!confirm("¿Reemplazar los datos de este iPhone por la copia (" + d.transactions.length + " movimientos)? Lo actual se pierde.")) return;
      data = d; data = cargarDesde(d); guardar(); render(); aviso("Copia cargada.");
    };
    lector.readAsText(archivo);
  }
  function cargarDesde(d) { completarCampos(d); return d; }

  // ---------- Hoja: cuentas (botón arriba a la derecha) ----------

  /**
   * Hoja del botón de arriba a la derecha: tocar una cuenta la elige (sin editarla); el lápiz de cada una abre su edición.
   */
  function hojaCuentas() {
    var ten = tenencias();
    var hayExcluidas = data.accounts.some(function (a) { return a.exclude; });
    function fila(v, icono, nombre, sub, saldo, editable) {
      var sel = act.cuenta === v;
      return '<div class="filaCuenta' + (sel ? " sel" : "") + '"><button class="mov" data-k="elegir" data-v="' + esc(v) + '"' + (sel ? ' aria-current="true"' : "") + ">" +
        '<span class="icono" style="background:var(--pcont);color:var(--primary)">' + icono + "</span>" +
        '<span class="txt"><div class="nom">' + esc(nombre) + '</div><div class="sub">' + sub + '</div></span><span class="der">' + saldo + "</span>" +
        (sel ? '<span class="tilde">' + ICON_D.ok + "</span>" : "") + "</button>" +
        (editable ? '<button class="editarCuenta" data-k="editar" data-v="' + esc(v) + '" aria-label="Editar ' + esc(nombre) + '">' + ICON_D.lapiz + "</button>" : "") + "</div>";
    }
    var h = '<h3>Elegí la cuenta</h3><div class="chico">Lo que elijas se ve en el inicio y en Actividad, y lo nuevo se carga ahí. Para editar una cuenta, tocá el lápiz.</div>' +
      '<div class="lista" style="margin-top:12px;box-shadow:none;background:var(--variant)">' +
      fila("TODO", ICON.billetera, "Todas las cuentas", "Patrimonio total" + (sumaInversiones() && (ten.inv.pesos > 0.005 || ten.inv.dolares > 0.005) ? ", con Inversiones" : ""), '<div class="m">' + plata(ten.pesos) + "</div>" + (ten.dolares ? '<div class="m">' + plata(ten.dolares, "USD") + "</div>" : ""), false) +
      (hayExcluidas ? fila("SIN_EXCL", ICON.billetera, "Sin excluidas", "Todas menos las que están fuera del total", "", false) : "") +
      data.accounts.map(function (a) {
        return fila(a.id, ICON.billetera, a.name, tipoCuenta(a) + (a["default"] ? " · Predeterminada" : "") + (a.exclude ? " · Fuera del total" : ""),
          '<div class="m">' + (esMixta(a) ? plata(a.balance) + '</div><div class="m">' + plata(a.balanceUsd || 0, "USD") : plata(a.balance, a.currency)) + "</div>", true);
      }).join("") + "</div>" +
      '<button class="btn" data-k="nueva">+ Nueva cuenta</button>';
    abrirHoja(h, function (hoja) {
      hoja.onclick = function (e) {
        var b = e.target.closest ? e.target.closest("[data-k]") : null;
        if (!b) return;
        var k = b.getAttribute("data-k");
        if (k === "nueva") hojaCuenta(null);
        else if (k === "editar") hojaCuenta(b.getAttribute("data-v"));
        else if (k === "elegir") {
          elegirCuenta(b.getAttribute("data-v"));
          cerrarHoja(); render();
          aviso(cuentaActual() ? "Estás en " + cuentaActual().name + "." : "Estás viendo " + (act.cuenta === "SIN_EXCL" ? "todas menos las excluidas." : "todas las cuentas."));
        }
      };
    });
  }

  // ---------- Dólar automático (DolarApi) ----------

  var dolarPedido = null;
  /** Trae la cotización elegida (si es automática). Sin forzar, a lo sumo una vez cada 30 minutos. */
  function actualizarDolar(forzar) {
    if (!data.usdAuto || dolarPedido) return;
    var ultima = data.usdUpdated ? Date.parse(data.usdUpdated) : 0;
    if (!forzar && Date.now() - ultima < 30 * 60 * 1000) return;
    dolarPedido = fetch("https://dolarapi.com/v1/dolares/" + encodeURIComponent(data.usdAuto), { cache: "no-store" })
      .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
      .then(function (j) {
        var v = Number(j.venta);
        if (!(v > 0)) throw new Error("sin precio");
        data.usdRate = r2(v);
        data.usdUpdated = new Date().toISOString();
        guardar();
        if (!hojaAbierta) render();
        if (forzar) aviso("Dólar " + nombreDolarMin(data.usdAuto) + " actualizado: $" + montoTexto(v));
      })
      .catch(function () { if (forzar) aviso("No se pudo actualizar el dólar. Revisá la conexión."); })
      .then(function () { dolarPedido = null; });
  }

  // ---------- Importar extracto (PDF del banco) ----------
  // El PDF lo lee pdf.js (texto y posición de cada palabra) y los movimientos los sacan los mismos lectores de
  // bancos que la app de Android, compilados a JavaScript (lectores.js, carpeta webimport/).

  function cargarScript(src) {
    return new Promise(function (ok, mal) {
      var s = document.createElement("script");
      s.src = src; s.onload = ok;
      s.onerror = function () { s.remove(); mal(new Error("Sin conexión")); };
      document.head.appendChild(s);
    });
  }
  var lectoresP = null, pdfP = null;
  function cargarLectores() {
    if (!lectoresP) lectoresP = cargarScript("lectores.js?v=" + encodeURIComponent(VERSION)).then(function () {
      if (!window.LectoresWeb || !window.LectoresWeb.leerExtracto) throw new Error("lectores");
      return window.LectoresWeb;
    }).catch(function (e) { lectoresP = null; throw e; });
    return lectoresP;
  }
  function cargarPdfJs() {
    var base = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/";
    if (!pdfP) pdfP = cargarScript(base + "pdf.min.js").then(function () {
      window.pdfjsLib.GlobalWorkerOptions.workerSrc = base + "pdf.worker.min.js";
      return window.pdfjsLib;
    }).catch(function (e) { pdfP = null; throw e; });
    return pdfP;
  }
  /** Igual que la lectura de la versión anterior: [{text, width, words: [{t, x0, x1, top}]}], origen arriba a la izquierda. */
  function leerPdf(archivo) {
    return Promise.all([cargarPdfJs(), archivo.arrayBuffer ? archivo.arrayBuffer() : new Promise(function (ok, mal) {
      var r = new FileReader(); r.onload = function () { ok(r.result); }; r.onerror = mal; r.readAsArrayBuffer(archivo);
    })]).then(function (x) {
      var pdfjs = x[0];
      return pdfjs.getDocument({ data: new Uint8Array(x[1]) }).promise.then(function (doc) {
        var paginas = [], n = 1;
        function siguiente() {
          if (n > doc.numPages) return paginas;
          return doc.getPage(n++).then(function (page) {
            var vp = page.getViewport({ scale: 1 });
            return page.getTextContent().then(function (content) {
              var words = [], pieces = [];
              content.items.forEach(function (item) {
                if (!item.str || !item.str.trim()) return;
                var m = pdfjs.Util.transform(vp.transform, item.transform);
                var alto = item.height || Math.hypot(m[2], m[3]);
                var xx = m[4], top = m[5] - alto;
                var ancho = item.str.length ? item.width / item.str.length : 0;
                pieces.push({ x: xx, top: top, str: item.str });
                var ini = -1;
                for (var i = 0; i <= item.str.length; i++) {
                  var esp = i === item.str.length || /\s/.test(item.str[i]);
                  if (!esp && ini < 0) ini = i;
                  if (esp && ini >= 0) { words.push({ t: item.str.slice(ini, i), x0: xx + ini * ancho, x1: xx + i * ancho, top: top }); ini = -1; }
                }
              });
              pieces.sort(function (a, b) { return a.top - b.top || a.x - b.x; });
              var lineas = [];
              pieces.forEach(function (p) {
                var l = lineas[lineas.length - 1];
                if (l && Math.abs(l.top - p.top) <= 3) l.items.push(p); else lineas.push({ top: p.top, items: [p] });
              });
              var texto = lineas.map(function (l) { return l.items.sort(function (a, b) { return a.x - b.x; }).map(function (p) { return p.str.trim(); }).join(" "); }).join("\n");
              paginas.push({ text: texto, width: vp.width, words: words });
              return siguiente();
            });
          });
        }
        return siguiente();
      });
    });
  }

  function hojaImportar() {
    var st = {
      paso: "banco", bancos: null, banco: null, error: "", resultados: null, res: null, items: [], cuenta: null, igualar: false, filtro: "todos", pares: [], par: 0,
      // Modo deslizar: tarjetas por comercio (grupos), la que se está mirando (g), lo decidido para poder deshacer
      // (hist), y la vista de los movimientos de una tarjeta uno por uno (verItems, itemHist).
      grupos: [], g: 0, hist: [], verItems: false, itemHist: [], animando: false
    };
    var hoja = abrirHoja('<div class="chico">Cargando…</div>');
    var viejo = document.getElementById("pdfExtracto");
    if (viejo) viejo.remove();
    var input = document.createElement("input");
    input.id = "pdfExtracto";
    input.type = "file"; input.accept = "application/pdf,.pdf"; input.style.display = "none";
    document.body.appendChild(input);

    function pintar() {
      var h = "";
      if (st.paso === "banco") {
        h = '<h3>Importar extracto</h3><div class="chico" style="margin-bottom:12px">Elegí el banco o la billetera y después el PDF del extracto (el que se descarga del home banking o de la app del banco).</div>';
        if (st.error) h += '<div class="error" style="margin-bottom:10px">' + esc(st.error) + "</div>";
        h += st.bancos ? '<div class="lista" style="box-shadow:none;background:var(--variant)">' + st.bancos.map(function (b) {
          return '<button class="mov" data-b="' + esc(b.id) + '"><span class="txt"><div class="nom">' + esc(b.nombre) + '</div></span><span class="der chico">PDF ›</span></button>';
        }).join("") + "</div>" : '<div class="chico">Cargando bancos…</div>';
      } else if (st.paso === "leyendo") {
        h = '<h3>Leyendo el extracto…</h3><div class="chico">' + esc(st.banco.nombre) + ". Puede tardar unos segundos.</div>";
      } else if (st.paso === "hoja") {
        h = '<h3>¿Qué cuenta importás?</h3><div class="chico" style="margin-bottom:10px">El extracto trae varias cuentas o monedas.</div>' + st.resultados.map(function (r, i) {
          return '<button class="btn suave" data-r="' + i + '" style="text-align:left">' + esc(r.cuenta || "Cuenta " + (i + 1)) + " · " + r.movimientos.length + " movimientos</button>";
        }).join("");
      } else if (st.paso === "revisar") {
        var sel = st.items.filter(function (it) { return it.sel; });
        var tg = 0, ti = 0;
        sel.forEach(function (it) { if (it.tipo === "EXPENSE") tg += it.monto; else ti += it.monto; });
        var vis = st.items.filter(function (it) { return st.filtro === "todos" || (st.filtro === "gastos") === (it.tipo === "EXPENSE"); });
        h = '<h3>Revisar movimientos</h3><div class="chico">' + esc(st.banco.nombre) + (st.res.cuenta ? " · " + esc(st.res.cuenta) : "") + " · " + st.items.length + " movimientos. Destildá los que no quieras cargar y corregí las categorías.</div>";
        h += '<label class="campo"><span>Cargar en la cuenta</span><select id="iCuenta">' + data.accounts.map(function (a) {
          return '<option value="' + esc(a.id) + '"' + (a.id === st.cuenta ? " selected" : "") + ">" + esc(a.name) + "</option>";
        }).join("") + '<option value="__nueva"' + (st.cuenta === "__nueva" ? " selected" : "") + ">+ Crear cuenta “" + esc(st.banco.nombre) + "”</option></select></label>";
        if (st.res.saldoFinal != null) h += '<label class="interruptor" style="padding:4px 4px 8px"><span class="chico" style="color:var(--fg)">Dejar el saldo de la cuenta igual al del extracto (' + plata(st.res.saldoFinal) + ")</span><input type=\"checkbox\" id=\"iIgualar\"" + (st.igualar ? " checked" : "") + "></label>";
        var nDup = st.items.filter(function (it) { return it.dup; }).length;
        var nInt = st.items.filter(function (it) { return it.m.interno && !it.dup; }).length;
        var nRev = st.grupos.reduce(function (s, gr) { return s + gr.items.length; }, 0);
        if (st.grupos.length) {
          h += '<div class="detalle" style="margin-top:4px"><b>Para revisar</b><div class="chico" style="margin-top:4px">• ' + nMovs(nRev) + " en " + st.grupos.length + (st.grupos.length === 1 ? " tarjeta" : " tarjetas") + " (agrupados por comercio)" +
            (nInt ? "<br>• " + (nInt === 1 ? "1 es un movimiento interno: se omite" : nInt + " son movimientos internos: se omiten") : "") +
            (nDup ? "<br>• " + (nDup === 1 ? "1 ya estaba cargado: se omite" : nDup + " ya estaban cargados: se omiten") : "") + "</div></div>";
          h += '<button class="btn" data-desl="1">' + ICON_D.cartas + " Clasificar deslizando (" + st.grupos.length + " tarjetas)</button>";
          h += '<div class="chico" style="margin:16px 0 8px">O revisá la lista completa:</div>';
        }
        h += '<div class="entre"><div class="chips">' + [["todos", "Todos"], ["gastos", "Gastos"], ["ingresos", "Ingresos"]].map(function (f) {
          return '<button class="chip' + (st.filtro === f[0] ? " sel" : "") + '" data-f="' + f[0] + '">' + f[1] + "</button>";
        }).join("") + '</div><button class="link" data-todos="1">' + (vis.length && vis.every(function (it) { return it.sel; }) ? "Ninguno" : "Todos") + "</button></div>";
        h += '<div class="lista" style="margin-top:10px;box-shadow:none;background:var(--variant)">' + vis.map(function (it) {
          var cats = categorias(it.tipo);
          return '<div class="mov" style="align-items:flex-start"><input type="checkbox" data-i="' + it.i + '"' + (it.sel ? " checked" : "") + ' style="width:22px;height:22px;margin-top:2px;flex:none;accent-color:var(--primary)">' +
            '<span class="txt"><div class="nom" style="white-space:normal">' + nombreTocable(it, 'data-ren="' + it.i + '"') + '</div><div class="sub">' + fechaCorta(it.m.fecha) +
            (it.dup ? ' · <b style="color:var(--warning)">Ya cargado</b>' : "") + (it.m.interno ? ' · <b style="color:var(--muted)">Movimiento interno</b>' : "") + (it.mismo ? ' · <b style="color:var(--info)">Unificado</b>' : "") + "</div>" +
            '<select data-c="' + it.i + '" class="selCat">' + cats.map(function (c) { return '<option' + (c === it.cat ? " selected" : "") + ">" + esc(c) + "</option>"; }).join("") + "</select></span>" +
            '<span class="der"><div class="m ' + (it.tipo === "EXPENSE" ? "" : "ingreso") + '">' + plata(it.tipo === "EXPENSE" ? -it.monto : it.monto, "ARS", it.tipo !== "EXPENSE") + "</div></span></div>";
        }).join("") + "</div>";
        h += '<div class="entre" style="margin-top:12px"><span>Gastos <b class="gasto">' + plata(-tg) + '</b></span><span>Ingresos <b class="ingreso">' + plata(ti, "ARS", true) + "</b></span></div>";
        h += '<button class="btn" data-sig="1"' + (sel.length ? "" : " disabled") + ">Siguiente · " + sel.length + " movimientos</button>";
      } else if (st.paso === "deslizar") {
        h = pintarDeslizar();
      } else if (st.paso === "comparar") {
        var p = st.pares[st.par];
        h = '<h3>¿Es el mismo movimiento?</h3><div class="chico">' + (st.par + 1) + " de " + st.pares.length + ". Ya cargaste a mano uno con el mismo monto. Si es el mismo, no se duplica: se unifican.</div>" +
          cajaMov("Del extracto", p.item.nombre, p.item.m.fecha, p.item.monto, p.item.cat, p.item.tipo) +
          cajaMov("Cargado a mano", p.manual.name, p.manual.date, p.manual.amount, p.manual.category, p.manual.type) +
          '<div class="dos"><button class="btn suave" data-mismo="0">No, son distintos</button><button class="btn" data-mismo="1">Sí, es el mismo</button></div>';
      } else if (st.paso === "final") {
        var s2 = st.items.filter(function (it) { return it.sel; });
        var uni = st.items.filter(function (it) { return !it.sel && it.mismo; });
        var g2 = 0, i2 = 0;
        s2.forEach(function (it) { if (it.tipo === "EXPENSE") g2 += it.monto; else i2 += it.monto; });
        var nomCuenta = st.cuenta === "__nueva" ? st.banco.nombre + " (nueva)" : (cuenta(st.cuenta) || {}).name;
        h = '<h3>Listo para importar</h3><div class="clave"><span>Cuenta</span><span>' + esc(nomCuenta) + '</span></div><div class="clave"><span>Movimientos nuevos</span><span>' + s2.length + "</span></div>" +
          '<div class="clave"><span>Gastos</span><span class="gasto">' + plata(-g2) + '</span></div><div class="clave"><span>Ingresos</span><span class="ingreso">' + plata(i2, "ARS", true) + "</span></div>" +
          (uni.length ? '<div class="clave"><span>Unificados con los cargados a mano</span><span>' + uni.length + "</span></div>" : "") +
          (st.igualar ? '<div class="clave"><span>Saldo final de la cuenta</span><span>' + plata(st.res.saldoFinal) + "</span></div>" : "") +
          '<button class="btn" data-ok="1">Importar ' + s2.length + ' movimientos</button>' +
          (st.grupos.length ? '<button class="btn suave" data-desl="1">Volver a deslizar</button>' : "") +
          '<button class="btn suave" data-volver="1">Volver a revisar</button>';
      }
      hoja.innerHTML = '<div class="asa"></div>' + h;
      if (st.paso === "deslizar") montarDeslizar();
    }

    // ---------- Modo deslizar (como en Android): una tarjeta por comercio; a la derecha carga, a la izquierda descarta ----------

    function monVista() { return extractoEnDolares() ? "USD" : "ARS"; }
    function activos(gr) { var a = gr.items.filter(function (it) { return !it.excluido; }); return a.length ? a : gr.items; }

    function pintarDeslizar() {
      var gr = st.grupos[st.g], n = st.grupos.length;
      var gasto = gr.tipo === "EXPENSE", clase = gasto ? "gasto" : "ingreso";
      var h = '<div class="entre"><b>Tarjeta ' + (st.g + 1) + " de " + n + '</b><button class="link" data-dterm="1">Terminar</button></div>' +
        '<div class="barra prog"><div style="width:' + Math.round(st.g / n * 100) + '%"></div></div>';
      if (st.verItems) {
        var act = gr.items.filter(function (it) { return !it.excluido; });
        h += '<div class="nomD" style="font-size:17px;margin:4px 0 2px">' + nombreTocable(gr.items[0], 'data-gren="1"') + "</div>" +
          '<div class="chico">' + gr.items.length + " movimientos · " + act.length + " quedan · total " + plata(act.reduce(function (s, it) { return s + it.monto; }, 0), monVista()) + "</div>" +
          '<div class="muy-chico" style="margin:6px 0 4px">Deslizá a la izquierda para borrarlo · a la derecha para confirmarlo. Lo que no toques sigue a la tarjeta.</div>';
        h += gr.items.map(function (it) {
          var estado = it.excluido ? '<span class="pill gasto">Borrado</span>' : it.confirmado ? '<span class="pill ingreso">Confirmado</span>' : '<span class="muy-chico">Sin decidir: sigue a la tarjeta</span>';
          return '<div class="filaD' + (it.excluido ? " fuera" : "") + '" data-fila="' + it.i + '"><div class="frente">' +
            '<span class="txt" style="flex:1;min-width:0"><div class="negrita" style="font-size:14px">' + fechaLarga(it.m.fecha) + "</div>" + estado + "</span>" +
            '<b class="' + clase + '">' + plata(gasto ? -it.monto : it.monto, monVista(), !gasto) + "</b>" +
            '<button class="mini fondo-gasto" data-idec="0" data-it="' + it.i + '" aria-label="Borrar">' + ICON_D.cerrar + "</button>" +
            '<button class="mini fondo-ingreso" data-idec="1" data-it="' + it.i + '" aria-label="Confirmar">' + ICON_D.ok + "</button></div></div>";
        }).join("");
        h += '<div class="accionesD"><span class="et"><button class="redondo" data-vert="0" aria-label="Volver a la tarjeta" style="color:var(--primary)">' + ICON_D.volver + "</button>Volver a la tarjeta</span>" +
          '<span class="et"><button class="redondo chico" data-ideshacer="1" aria-label="Deshacer"' + (st.itemHist.length ? "" : " disabled") + ">" + ICON_D.deshacer + "</button>Deshacer</span></div>";
        return h;
      }
      var act2 = activos(gr), cant = act2.length;
      var montos = act2.map(function (it) { return it.monto; });
      var total = montos.reduce(function (s, v) { return s + v; }, 0);
      var fechas = act2.map(function (it) { return it.m.fecha; }).sort();
      var det = fechas[0] === fechas[fechas.length - 1] ? fechaLarga(fechas[0]) : fechaCorta(fechas[0]) + " al " + fechaCorta(fechas[fechas.length - 1]);
      if (cant > 1) det += " · " + (montos.every(function (v) { return Math.abs(v - montos[0]) < 0.005; }) ? cant + " × " + plata(montos[0], monVista()) : "total de " + cant);
      var revisados = gr.items.filter(function (it) { return it.excluido || it.confirmado; }).length;
      h += '<div class="tarjetaD" id="tarjetaD">' +
        '<div class="fila"><span class="pill ' + clase + '">' + (gasto ? "Gasto" : "Ingreso") + "</span>" + (cant > 1 ? '<span class="pill">× ' + cant + " movimientos</span>" : "") +
        '<span style="flex:1"></span><span class="pill ingreso sello" data-sello="1">CARGAR</span><span class="pill gasto sello" data-sello="0">DESCARTAR</span></div>' +
        '<div class="nomD">' + nombreTocable(gr.items[0], 'data-gren="1"') + "</div>" +
        '<div class="montoD ' + clase + '">' + plata(gasto ? -total : total, monVista(), !gasto) + '</div><div class="chico">' + det + "</div>" +
        (gr.items.length > 1 ? '<button class="verMovs ' + (gasto ? "fondo-gasto" : "fondo-ingreso") + '" data-vert="1">' + ICON_D.lista + '<span style="flex:1;text-align:left">Ver los ' + gr.items.length + " movimientos</span>" +
          (revisados ? '<span class="muy-chico">' + revisados + " revisados</span>" : "") + "<span>›</span></button>" : "") +
        '<div class="muy-chico negrita" style="margin:16px 0 8px">Categoría</div><div class="chips">' +
        categorias(gr.tipo).map(function (c) { return '<button class="chip' + (c === gr.cat ? " sel" : "") + '" data-gcat="' + esc(c) + '"><span class="punto" style="background:' + colorCat(c) + '"></span>' + esc(c) + "</button>"; }).join("") +
        '<button class="chip" data-gnueva="1">+ Crear</button></div>' +
        '<div class="muy-chico" style="text-align:center;margin-top:16px">Deslizá a la derecha para cargar · a la izquierda para descartar</div></div>';
      h += '<div class="accionesD"><span class="et"><button class="redondo gasto" data-dec="0" aria-label="Descartar">' + ICON_D.cerrar + "</button>Descartar</span>" +
        '<span class="et"><button class="redondo chico" data-deshacer="1" aria-label="Deshacer"' + (st.hist.length ? "" : " disabled") + ">" + ICON_D.deshacer + "</button>Deshacer</span>" +
        '<span class="et"><button class="redondo ingreso" data-dec="1" aria-label="Cargar">' + ICON_D.ok + "</button>Cargar</span></div>";
      return h;
    }

    /** Mueve con el dedo (o el mouse) la tarjeta o las filas de sus movimientos. */
    function montarDeslizar() {
      var tarjeta = hoja.querySelector("#tarjetaD");
      if (tarjeta) {
        var umbral = function () { return tarjeta.offsetWidth * 0.28; };
        arrastrable(tarjeta, function (dx) {
          var p = Math.max(-1, Math.min(1, dx / umbral()));
          tarjeta.style.transform = "translateX(" + dx + "px) rotate(" + dx / 22 + "deg)";
          tarjeta.style.borderColor = p > 0.15 ? "var(--income)" : p < -0.15 ? "var(--expense)" : "";
          hoja.querySelector('[data-sello="1"]').style.opacity = p > 0.15 ? p : 0;
          hoja.querySelector('[data-sello="0"]').style.opacity = p < -0.15 ? -p : 0;
        }, function (dx) {
          if (Math.abs(dx) > umbral()) salir(dx > 0);
          else { tarjeta.style.transform = ""; tarjeta.style.borderColor = ""; Array.prototype.forEach.call(hoja.querySelectorAll(".sello"), function (s) { s.style.opacity = 0; }); }
        });
      }
      Array.prototype.forEach.call(hoja.querySelectorAll(".filaD"), function (fila) {
        var frente = fila.querySelector(".frente");
        var it = st.items[+fila.getAttribute("data-fila")];
        arrastrable(frente, function (dx) {
          frente.style.transform = "translateX(" + dx + "px)";
          fila.classList.toggle("der", dx > 0); fila.classList.toggle("izq", dx < 0);
        }, function (dx) {
          if (Math.abs(dx) > fila.offsetWidth * 0.3) decidirItem(it, dx < 0);
          else { frente.style.transform = ""; fila.classList.remove("der", "izq"); }
        });
      });
    }

    /** La tarjeta sale volando hacia un costado y después se decide (como en Android). */
    function salir(acepta) {
      if (st.animando) return;
      var tarjeta = hoja.querySelector("#tarjetaD");
      if (!tarjeta) { decidirGrupo(acepta); return; }
      st.animando = true;
      var lejos = (acepta ? 1 : -1) * tarjeta.offsetWidth * 1.6;
      tarjeta.style.transition = "transform .22s ease-in";
      tarjeta.style.transform = "translateX(" + lejos + "px) rotate(" + lejos / 22 + "deg)";
      setTimeout(function () { st.animando = false; decidirGrupo(acepta); }, 220);
    }

    function decidirGrupo(acepta) {
      var gr = st.grupos[st.g];
      st.hist.push({ g: st.g, antes: gr.items.map(function (it) { return { sel: it.sel, cat: it.cat, catMano: it.catMano, mismo: it.mismo }; }) });
      gr.items.forEach(function (it) {
        // Lo borrado o confirmado adentro de la tarjeta manda sobre la decisión de la tarjeta.
        it.sel = it.excluido ? false : it.confirmado ? true : acepta;
        if (it.sel) it.mismo = null;
        it.cat = gr.cat;
      });
      st.g++; st.verItems = false; st.itemHist = [];
      if (st.g >= st.grupos.length) terminarDeslizar(); else pintar();
    }

    function deshacerGrupo() {
      var ult = st.hist.pop();
      if (!ult) return;
      var gr = st.grupos[ult.g];
      gr.items.forEach(function (it, k) { var a = ult.antes[k]; it.sel = a.sel; it.cat = a.cat; it.catMano = a.catMano; it.mismo = a.mismo; });
      st.g = ult.g; st.verItems = false; st.itemHist = [];
      pintar();
    }

    function decidirItem(it, borrar) {
      st.itemHist.push({ it: it, excluido: it.excluido, confirmado: it.confirmado, sel: it.sel, mismo: it.mismo });
      it.excluido = borrar; it.confirmado = !borrar;
      // Se aplica enseguida: vale aunque después se toque "Terminar" sin decidir la tarjeta.
      it.sel = !borrar;
      if (it.sel) it.mismo = null;
      pintar();
    }

    function deshacerItem() {
      var u = st.itemHist.pop();
      if (!u) return;
      u.it.excluido = u.excluido; u.it.confirmado = u.confirmado; u.it.sel = u.sel; u.it.mismo = u.mismo;
      pintar();
    }

    /** La categoría elegida en la tarjeta se aplica enseguida, aunque no se termine de deslizar. */
    function elegirCatGrupo(c) {
      var gr = st.grupos[st.g];
      gr.cat = c;
      gr.items.forEach(function (it) { it.cat = c; it.catMano = true; });
      pintar();
    }

    /**
     * Cambia el nombre de esos movimientos ("TRANSFERENCIA A JUAN PEREZ" → "Kiosco esquina") y lo guarda en
     * data.nameMemory, así la próxima vez que aparezca el mismo concepto se cambia solo. Vacío = vuelve al del banco.
     */
    function renombrar(items) {
      var base = items[0];
      var nuevo = prompt("Nombre para «" + base.m.concepto + "»\nSe va a usar solo cada vez que aparezca en un extracto. Dejalo vacío para volver al nombre del banco.", base.nombre);
      if (nuevo == null) return;
      nuevo = nuevo.replace(/\s+/g, " ").trim();
      var volver = !nuevo;
      var claves = {};
      items.forEach(function (it) { claves[claveNombre(it.tipo, it.m.concepto)] = it.m.concepto; });
      Object.keys(claves).forEach(function (k) {
        if (volver || nuevo === claves[k]) delete data.nameMemory[k]; else data.nameMemory[k] = nuevo;
      });
      // Se aplica a todos los de este extracto con el mismo concepto, aunque estén en otra tarjeta.
      st.items.forEach(function (x) {
        if (!claves[claveNombre(x.tipo, x.m.concepto)]) return;
        x.nombre = volver ? x.m.concepto : nuevo; x.auto = false;
        if (!x.catMano) x.cat = sugerir(x.nombre, x.tipo);
      });
      st.grupos.forEach(function (gr) { if (!gr.items.some(function (x) { return x.catMano; })) gr.cat = gr.items[0].cat; });
      // Y a los que ya estaban cargados con ese concepto, si quiere.
      var previos = data.transactions.filter(function (t) {
        return claves[claveNombre(t.type, conceptoBanco(t))] && t.name !== (volver ? conceptoBanco(t) : nuevo);
      });
      if (previos.length && confirm("Ya tenés " + nMovs(previos.length) + " cargados con ese concepto. ¿" + (volver ? "Les vuelvo a poner el nombre del banco" : "Les cambio el nombre a «" + nuevo + "»") + " también?")) {
        previos.forEach(function (t) {
          var orig = conceptoBanco(t);
          t.name = volver ? orig : nuevo;
          if (t.name !== orig) t.bankName = orig; else delete t.bankName;
        });
      }
      guardar(); pintar();
      aviso(volver ? "Vuelve a usarse el nombre del banco." : "Listo: la próxima vez se va a llamar «" + nuevo + "» solo.");
    }

    function empezarDeslizar() {
      if (!cuentaCompatible()) return;
      st.g = 0; st.hist = []; st.verItems = false; st.itemHist = [];
      st.paso = "deslizar"; pintar();
      hoja.scrollTop = 0;
    }

    /** Después de deslizar (o de "Terminar") sigue igual que la lista: comparar con lo cargado a mano y el resumen. */
    function terminarDeslizar() { seguir(); hoja.scrollTop = 0; }

    /** La cuenta elegida tiene que aceptar la moneda del extracto. */
    function cuentaCompatible() {
      var dest = st.cuenta === "__nueva" ? null : cuenta(st.cuenta);
      if (dest && !esMixta(dest) && (dest.currency === "USD") !== extractoEnDolares()) {
        aviso("Esa cuenta es en " + (dest.currency === "USD" ? "dólares" : "pesos") + " y el extracto es en " + (extractoEnDolares() ? "dólares" : "pesos") + ". Elegí otra o creá una nueva.");
        return false;
      }
      return true;
    }

    function seguir() {
      if (!cuentaCompatible()) { st.paso = "revisar"; pintar(); return; }
      st.pares = buscarPares(); st.par = 0;
      st.paso = st.pares.length ? "comparar" : "final"; pintar();
    }
    function cajaMov(titulo, nombre, fecha, monto, cat, tipo) {
      return '<div class="detalle"><div class="muy-chico">' + titulo + '</div><div class="entre" style="margin-top:4px"><b>' + esc(nombre) + '</b><b class="' + (tipo === "EXPENSE" ? "gasto" : "ingreso") + '">' +
        plata(tipo === "EXPENSE" ? -monto : monto, "ARS", tipo !== "EXPENSE") + '</b></div><div class="chico">' + fechaLarga(fecha) + " · " + esc(cat) + "</div></div>";
    }

    function preparar(res) {
      st.res = res;
      var existentes = data.transactions;
      st.items = res.movimientos.filter(function (m) { return m.monto !== 0; }).map(function (m, i) {
        var tipo = m.monto < 0 ? "EXPENSE" : "INCOME", monto = Math.abs(m.monto);
        var ext = m.operacion ? "mp:" + m.operacion : null;
        var dup = existentes.some(function (t) {
          return (ext && t.externalId === ext) || (t.date === m.fecha && t.type === tipo && Math.abs(t.amount - monto) < 0.01 && conceptoBanco(t).toLowerCase() === String(m.concepto).toLowerCase());
        });
        // Si antes le cambió el nombre a este concepto, se usa el nombre suyo (y la categoría que eligió para ese nombre).
        var guardado = nombreGuardado(tipo, m.concepto);
        var nombre = guardado || m.concepto;
        return { i: i, m: m, tipo: tipo, monto: monto, nombre: nombre, auto: !!guardado, cat: sugerir(nombre, tipo), catMano: false, sel: !dup && !m.interno, dup: dup, mismo: null, clave: claveComercio(nombre), excluido: false, confirmado: false };
      });
      // Tarjetas del modo deslizar: los que hay que revisar, agrupados por comercio y tipo; las más grandes primero.
      var porClave = {}, orden = [];
      st.items.forEach(function (it) {
        if (it.dup || it.m.interno) return;
        var k = it.tipo + "|" + it.clave;
        if (!porClave[k]) { porClave[k] = { tipo: it.tipo, cat: it.cat, items: [], pos: orden.length }; orden.push(porClave[k]); }
        porClave[k].items.push(it);
      });
      st.grupos = orden.sort(function (a, b) { return b.items.length - a.items.length || a.pos - b.pos; });
      var clave = normalizar(st.banco.clave || "");
      var c = data.accounts.filter(function (a) { return clave && normalizar(a.name).indexOf(clave) >= 0; })[0];
      st.cuenta = c ? c.id : (cuentaParaCargar() || {}).id;
      st.paso = "revisar";
      pintar();
    }

    /** El extracto es en dólares si su hoja lo dice ("U$S", "USD", "dólares"); si no, en pesos. */
    function extractoEnDolares() { return /u\$s|usd|d[oó]lar/i.test(st.res.cuenta || ""); }
    function monedaExtracto(a) { return esMixta(a) ? (extractoEnDolares() ? "USD" : "ARS") : (a.currency === "USD" ? "USD" : "ARS"); }

    /** Busca, para cada movimiento a importar, uno cargado a mano en esa cuenta con el mismo monto y tipo (el de fecha más cercana). */
    function buscarPares() {
      if (!st.cuenta || st.cuenta === "__nueva") return [];
      var sel = st.items.filter(function (it) { return it.sel; });
      if (!sel.length) return [];
      var fechas = sel.map(function (it) { return it.m.fecha; }).sort();
      var desde = sumarDias(fechas[0], -7), hasta = sumarDias(fechas[fechas.length - 1], 7);
      var manuales = data.transactions.filter(function (t) { return t.accountId === st.cuenta && !t.externalId && t.date >= desde && t.date <= hasta; });
      var pares = [];
      sel.slice().sort(function (a, b) { return a.m.fecha < b.m.fecha ? -1 : 1; }).forEach(function (it) {
        var mejor = null, dist = 1e9;
        manuales.forEach(function (t) {
          if (t.type !== it.tipo || Math.abs(t.amount - it.monto) >= 0.01) return;
          var d = Math.abs((Date.parse(t.date) - Date.parse(it.m.fecha)) / 86400000);
          if (d < dist) { dist = d; mejor = t; }
        });
        if (mejor) { manuales.splice(manuales.indexOf(mejor), 1); pares.push({ item: it, manual: mejor }); }
      });
      return pares;
    }

    function importarAhora() {
      var cuentaId = st.cuenta;
      if (cuentaId === "__nueva") {
        var usd = /u\$s|usd|d[oó]lar/i.test(st.res.cuenta || "");
        cuentaId = nuevoId("acc");
        data.accounts.push({ id: cuentaId, name: st.banco.nombre, balance: 0, currency: usd ? "USD" : "ARS", exclude: false, "default": false });
      }
      var a = cuenta(cuentaId);
      var monImp = monedaExtracto(a);
      var nuevos = st.items.filter(function (it) { return it.sel; }).map(function (it) {
        var t = { id: nuevoId("tx"), type: it.tipo, name: it.nombre, amount: r2(it.monto), category: it.cat, accountId: cuentaId, date: it.m.fecha, comment: "Importado de extracto " + st.banco.nombre, currency: monImp };
        if (monImp === "USD") { t.rate = data.usdRate; t.rateSource = data.usdAuto || "manual"; }
        if (it.m.operacion) t.externalId = "mp:" + it.m.operacion;
        // El concepto original del banco queda guardado: sirve para no duplicar al importar de nuevo el mismo extracto.
        if (it.nombre !== it.m.concepto) t.bankName = it.m.concepto;
        return t;
      });
      st.items.forEach(function (it) { if (!it.sel && it.mismo && it.m.operacion) it.mismo.externalId = "mp:" + it.m.operacion; });
      nuevos.forEach(function (t) { recordar(t); });
      data.transactions = nuevos.concat(data.transactions);
      ordenar();
      if (st.igualar && st.res.saldoFinal != null) ponerSaldo(a, monImp, st.res.saldoFinal);
      else nuevos.forEach(function (t) { aplicar(t, 1); });
      guardar();
      var uni = st.items.filter(function (it) { return !it.sel && it.mismo; }).length;
      cerrarHoja(); render();
      aviso("Se importaron " + nuevos.length + " movimientos en " + a.name + (uni ? " y se unificaron " + uni + " que ya estaban." : "."));
    }

    input.onchange = function () {
      var archivo = input.files && input.files[0];
      input.value = "";
      if (!archivo) return;
      st.paso = "leyendo"; st.error = ""; pintar();
      Promise.all([cargarLectores(), leerPdf(archivo)]).then(function (x) {
        var r = JSON.parse(x[0].leerExtracto(st.banco.id, JSON.stringify(x[1])));
        if (!r.ok) throw new Error(r.error);
        st.resultados = r.resultados;
        if (r.resultados.length > 1) { st.paso = "hoja"; pintar(); } else preparar(r.resultados[0]);
      }).catch(function (e) {
        st.paso = "banco";
        st.error = /PDF|password|Invalid/i.test(e.message) && !/extracto|movimientos/.test(e.message) ? "No se pudo abrir el PDF (¿tiene contraseña o no es un PDF?)." : e.message;
        pintar();
      });
    };

    hoja.onclick = function (e) {
      var d = e.target.closest ? e.target.closest("[data-desl],[data-dec],[data-deshacer],[data-dterm],[data-vert],[data-gcat],[data-gnueva],[data-idec],[data-ideshacer],[data-ren],[data-gren]") : null;
      if (d) {
        if (d.hasAttribute("data-desl")) empezarDeslizar();
        else if (d.hasAttribute("data-dec")) salir(d.getAttribute("data-dec") === "1");
        else if (d.hasAttribute("data-deshacer")) deshacerGrupo();
        else if (d.hasAttribute("data-dterm")) terminarDeslizar();
        else if (d.hasAttribute("data-vert")) { st.verItems = d.getAttribute("data-vert") === "1"; pintar(); hoja.scrollTop = 0; }
        else if (d.hasAttribute("data-gcat")) elegirCatGrupo(d.getAttribute("data-gcat"));
        else if (d.hasAttribute("data-gnueva")) {
          var nueva = prompt("Nombre de la nueva categoría");
          if (nueva && nueva.trim()) { var c = agregarCategoria(st.grupos[st.g].tipo, nueva); if (c) elegirCatGrupo(c); }
        } else if (d.hasAttribute("data-idec")) decidirItem(st.items[+d.getAttribute("data-it")], d.getAttribute("data-idec") === "0");
        else if (d.hasAttribute("data-ideshacer")) deshacerItem();
        else if (d.hasAttribute("data-ren")) renombrar([st.items[+d.getAttribute("data-ren")]]);
        else if (d.hasAttribute("data-gren")) renombrar(st.grupos[st.g].items);
        return;
      }
      var b = e.target.closest ? e.target.closest("[data-b],[data-r],[data-f],[data-todos],[data-sig],[data-mismo],[data-ok],[data-volver]") : null;
      if (!b) return;
      if (b.hasAttribute("data-b")) {
        var id = b.getAttribute("data-b");
        st.banco = st.bancos.filter(function (x) { return x.id === id; })[0];
        input.click(); // en el mismo toque: Safari solo abre el selector de archivos así
      } else if (b.hasAttribute("data-r")) preparar(st.resultados[+b.getAttribute("data-r")]);
      else if (b.hasAttribute("data-f")) { st.filtro = b.getAttribute("data-f"); pintar(); }
      else if (b.hasAttribute("data-todos")) {
        var vis = st.items.filter(function (it) { return st.filtro === "todos" || (st.filtro === "gastos") === (it.tipo === "EXPENSE"); });
        var todos = vis.every(function (it) { return it.sel; });
        vis.forEach(function (it) { it.sel = !todos; if (it.sel) it.mismo = null; });
        pintar();
      } else if (b.hasAttribute("data-sig")) {
        if (cuentaCompatible()) seguir();
      } else if (b.hasAttribute("data-mismo")) {
        var p = st.pares[st.par];
        if (b.getAttribute("data-mismo") === "1") { p.item.sel = false; p.item.mismo = p.manual; }
        st.par++;
        if (st.par >= st.pares.length) st.paso = "final";
        pintar();
      } else if (b.hasAttribute("data-ok")) importarAhora();
      else if (b.hasAttribute("data-volver")) { st.paso = "revisar"; pintar(); }
    };
    hoja.onchange = function (e) {
      var t = e.target;
      if (t.id === "iCuenta") { st.cuenta = t.value; return; }
      if (t.id === "iIgualar") { st.igualar = t.checked; return; }
      if (t.hasAttribute("data-i")) {
        var it = st.items[+t.getAttribute("data-i")];
        it.sel = t.checked; if (it.sel) it.mismo = null;
        pintar();
      } else if (t.hasAttribute("data-c")) {
        var it2 = st.items[+t.getAttribute("data-c")];
        it2.cat = t.value; it2.catMano = true;
        // La misma categoría para los otros movimientos de ese comercio que no se cambiaron a mano.
        st.items.forEach(function (o) { if (o !== it2 && !o.catMano && o.tipo === it2.tipo && o.clave === it2.clave) o.cat = t.value; });
        pintar();
      }
    };

    pintar();
    cargarLectores().then(function (l) { st.bancos = JSON.parse(l.bancos()); if (st.paso === "banco") pintar(); })
      .catch(function () { st.error = "No se pudieron cargar los lectores de bancos. Revisá la conexión."; pintar(); });
  }

  // ---------- Ayuda («?») ----------

  function hojaAyuda() {
    var temas = [
      ["Anotar un gasto", "En el inicio tocá <b>Gasto</b>. Escribí cuánto gastaste, en qué (por ejemplo «supermercado») y tocá <b>Guardar gasto</b>."],
      ["Anotar plata que te entró", "Tocá <b>Ingreso</b>. Sirve para el sueldo, una venta o un regalo."],
      ["Ver en qué gastaste", "Abajo tocá <b>Actividad</b>. Ahí están tus gastos del mes y un gráfico por categoría. En <b>Informes</b> ves cuánto ahorraste y tus dólares."],
      ["Corregir o borrar algo", "Tocá el movimiento en la lista. Se abre el detalle con <b>Editar</b> y <b>Borrar</b>."],
      ["Tus cuentas", "Arriba a la derecha, <b>Cuentas</b>: ves cuánto hay en cada una y podés crear otra (banco, billetera, en pesos, dólares o mixta)."],
      ["Dólares", "El botón <b>Divisas</b> sirve si compraste o vendiste dólares. La cotización se busca sola."],
      ["Pasar plata entre cuentas", "Si sacaste plata del banco o la pasaste a otra cuenta, tocá <b>Transferir</b>. No cuenta como gasto."],
      ["Cargar el resumen del banco", "Tocá <b>Cargar el resumen del banco (PDF)</b>, elegí tu banco y el PDF: la app lee los movimientos y te deja revisarlos antes de guardarlos."],
      ["Clasificar el resumen deslizando", "Después de leer el PDF tocá <b>Clasificar deslizando</b>: cada tarjeta junta los movimientos de un mismo comercio. Deslizá a la derecha para cargarla y a la izquierda para descartarla."],
      ["Cargar un ticket con una foto", "Al anotar un gasto tocá <b>Foto del ticket</b> (o <b>Elegir foto</b>): la app lee el comercio, la fecha, el total y cada producto. Revisalo y tocá <b>Guardar gasto</b>."],
      ["Repetir un gasto de siempre", "En <b>Actividad</b>, en <b>Habituales</b>, tocá uno y se abre listo para guardar."],
      ["Inversiones", "Abajo tocá <b>Inversiones</b>. Anotá cada aporte y cada retiro, y cuánto vale hoy tu cartera: la app calcula si le ganaste a la inflación."],
      ["Inflación", "En <b>Actividad → Informes</b> o en <b>Ajustes</b> tocá <b>Inflación</b>: ves el IPC, un simulador para actualizar montos y el plazo fijo contra la inflación."],
      ["Ocultar los montos", "Tocá el ojo 👁 en la tarjeta de arriba y los números se tapan."]
    ];
    abrirHoja("<h3>¿Cómo se usa?</h3>" + temas.map(function (t) {
      return '<details class="ayuda"><summary>' + t[0] + "</summary><p>" + t[1] + "</p></details>";
    }).join(""));
  }

  // ---------- Toques ----------

  document.body.addEventListener("click", function (e) {
    var b = e.target.closest ? e.target.closest("[data-acc], #nav button") : null;
    if (!b) return;
    if (b.parentNode && b.parentNode.id === "nav") { tab = b.getAttribute("data-tab"); window.scrollTo(0, 0); render(); return; }
    var acc = b.getAttribute("data-acc");
    if (acc === "nuevo") hojaMovimiento({ tipo: b.getAttribute("data-tipo") });
    else if (acc === "transferir") hojaTransferir();
    else if (acc === "ayuda") hojaAyuda();
    else if (acc === "divisas") hojaDivisas();
    else if (acc === "cambio") hojaCambio(b.getAttribute("data-id"));
    else if (acc === "cuentas") hojaCuentas();
    else if (acc === "importarExtracto") hojaImportar();
    else if (acc === "moneda") { data.heroCurrency = b.getAttribute("data-m"); guardar(); render(); }
    else if (acc === "actVista") { act.vista = b.getAttribute("data-v"); render(); }
    else if (acc === "color") { data.colorTheme = b.getAttribute("data-color"); guardar(); render(); }
    else if (acc === "dolarTipo") { data.usdAuto = b.getAttribute("data-casa"); data.usdUpdated = null; guardar(); render(); actualizarDolar(true); }
    else if (acc === "dolarAhora") actualizarDolar(true);
    else if (acc === "detalle") hojaDetalle(b.getAttribute("data-id"));
    else if (acc === "recurrente") hojaRecurrente(b.getAttribute("data-id"));
    else if (acc === "cuenta") hojaCuenta(b.getAttribute("data-id"));
    else if (acc === "tab") { tab = b.getAttribute("data-tab"); window.scrollTo(0, 0); render(); }
    else if (acc === "privacidad") { if (b.tagName !== "INPUT") e.preventDefault(); data.privacy = !data.privacy; guardar(); render(); }
    else if (acc === "actTipo") { act.tipo = b.getAttribute("data-tipo"); act.ver = 10; render(); }
    else if (acc === "irTipo") { tab = "actividad"; act.vista = "movs"; act.tipo = b.getAttribute("data-tipo"); act.mes = act.mesInicio || mesActual(); act.ver = 10; window.scrollTo(0, 0); render(); }
    else if (acc === "inicioMes") { act.mesInicio = mesMover(act.mesInicio || mesActual(), +b.getAttribute("data-n")); render(); }
    else if (acc === "actCuenta") { elegirCuenta(b.getAttribute("data-v")); render(); }
    else if (acc === "actMes") { act.mes = mesMover(act.mes, +b.getAttribute("data-n")); act.ver = 10; render(); }
    else if (acc === "verMas") { act.ver += 50; document.getElementById("listaAct").innerHTML = listaActividad(); }
    else if (acc === "actReal") { act.real = b.getAttribute("data-v") === "1"; render(); }
    else if (acc === "actMesIr") { act.mes = b.getAttribute("data-m"); act.ver = 10; render(); }
    else if (acc === "baseIng") { act.baseIng = b.getAttribute("data-m"); render(); }
    else if (acc === "actAgrupar") { act.agrupar = b.getAttribute("data-v") === "1"; act.ver = 10; render(); }
    else if (acc === "grupo") hojaGrupo(b.getAttribute("data-k"));
    else if (acc === "habitual") {
      var th = data.transactions.filter(function (x) { return x.id === b.getAttribute("data-id"); })[0];
      if (th) hojaMovimiento({ tipo: th.type, monto: plano(th.amount), nombre: th.name, cat: th.category, cuenta: th.accountId, moneda: monedaTx(th) });
    }
    else if (acc === "compartir") compartirInforme();
    else if (acc === "inflacion") { if (tab !== "inflacion") tabVolver = tab; tab = "inflacion"; window.scrollTo(0, 0); render(); }
    else if (acc === "volverTab") { tab = tabVolver; window.scrollTo(0, 0); render(); }
    else if (acc === "infModo") { inf.modo = b.getAttribute("data-v"); render(); }
    else if (acc === "infGran") { inf.gran = b.getAttribute("data-v"); render(); }
    else if (acc === "pfDias") { inf.pfDias = +b.getAttribute("data-v"); render(); }
    else if (acc === "infGuardarDato") {
      var tasa = leerMonto(inf.dato);
      if (tasa == null || !(tasa > -50 && tasa < 100)) { aviso("Ingresá la inflación del mes en %, por ejemplo 2,1."); return; }
      data.ipcOverrides = data.ipcOverrides || {};
      data.ipcOverrides[b.getAttribute("data-m")] = tasa / 100;
      inf.dato = ""; guardar(); render(); aviso("Inflación de " + mesLargo(b.getAttribute("data-m")) + " guardada.");
    } else if (acc === "infBorrarDato") {
      delete data.ipcOverrides[b.getAttribute("data-m")]; guardar(); render();
    }
    else if (acc === "invNuevo") hojaInversion();
    else if (acc === "conInv") { data.conInversiones = !!b.checked; guardar(); render(); }
    else if (acc === "invComprar") hojaDivisas({ tipo: "COMPRA" });
    else if (acc === "invTipo") {
      if (b.getAttribute("data-v") === "divisas") { tab = "divisasInv"; window.scrollTo(0, 0); render(); }
      else aviso(b.textContent + " estará disponible próximamente.");
    }
    else if (acc === "invVender") hojaDivisas({ tipo: "VENTA", de: INV });
    else if (acc === "invValor") hojaValorCartera();
    else if (acc === "invDetalle") hojaDetalleInversion(b.getAttribute("data-id"));
    else if (acc === "tema") { data.themeMode = b.getAttribute("data-modo"); guardar(); render(); }
    else if (acc === "guardarUsd") {
      var v = leerMonto(document.getElementById("usd").value);
      if (!(v > 0)) { aviso("Cotización inválida."); return; }
      data.usdRate = r2(v); guardar(); render(); aviso("Cotización guardada.");
    } else if (acc === "nuevaCat") {
      var n = prompt("Nombre de la nueva categoría");
      if (n && n.trim()) { agregarCategoria(b.getAttribute("data-tipo"), n); render(); }
    } else if (acc === "borrarNombre") {
      // Solo deja de cambiarse en los próximos extractos; lo ya cargado conserva el nombre que tiene.
      delete data.nameMemory[b.getAttribute("data-k")]; guardar(); render();
      aviso("Listo. Lo que ya estaba cargado conserva su nombre.");
    } else if (acc === "exportar") exportar();
    else if (acc === "cargarCopia") {
      var inp = document.getElementById("archivo");
      inp.onchange = function () { if (inp.files && inp.files[0]) importar(inp.files[0]); inp.value = ""; };
      inp.click();
    } else if (acc === "borrarTodo") {
      if (!confirm("¿Borrar TODOS los datos de este iPhone? No se puede deshacer.")) return;
      if (!confirm("Última confirmación: se borran cuentas y movimientos.")) return;
      var tema = data.themeMode;
      data = inicial(); data.themeMode = tema; guardar(); tab = "inicio"; render(); aviso("Datos borrados.");
    }
  });

  // Si otra pestaña cambió los datos, se recargan.
  window.addEventListener("storage", function (e) { if (e.key === CLAVE) { data = cargar(); render(); } });
  // Al volver a la app después de un rato, se actualiza la fecha ("Hoy", saludo).
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState !== "visible") return;
    if (!hojaAbierta) render();
    actualizarDolar(false);
    procesarRecurrentes();
  });

  document.addEventListener("click", explicarAbreviado, true);
  document.addEventListener("keydown", explicarAbreviado, true);
  if (window.MutationObserver) {
    new MutationObserver(function (cambios) {
      cambios.forEach(function (c) {
        if (c.type === "characterData") marcarAbreviados(c.target.parentNode);
        else for (var i = 0; i < c.addedNodes.length; i++) {
          var n = c.addedNodes[i];
          if (n.nodeType === 1 && !n.classList.contains("abrev")) {
            marcarAbreviados(n);
            // Los montos que ya vienen cargados (al editar) también con puntos.
            var campos = n.querySelectorAll ? n.querySelectorAll('input[inputmode="decimal"]') : [];
            for (var k = 0; k < campos.length; k++) if (campos[k].value) formatearCampo(campos[k], true);
          }
          else if (n.nodeType === 3 && n.parentNode) marcarAbreviados(n.parentNode);
        }
      });
      // Lo anotado ya se usó; lo que quedó (textos que no van a pantalla) se descarta.
      abreviados = {};
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
  }

  data = cargar();
  if (migrado) guardar();
  act.cuenta = data.cuentaActual || "TODO";
  if (act.cuenta !== "TODO" && act.cuenta !== "SIN_EXCL" && !cuenta(act.cuenta)) act.cuenta = "TODO";
  render();
  actualizarDolar(false);
  procesarRecurrentes();
  // Con la app abierta, cada minuto se fija si llegó la hora de algún recurrente o recordatorio.
  setInterval(function () { if (document.visibilityState === "visible") procesarRecurrentes(); }, 60000);

  if ("serviceWorker" in navigator && location.protocol === "https:") {
    navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).then(function (r) { r.update(); }).catch(function () {});
  }
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {});
})();
